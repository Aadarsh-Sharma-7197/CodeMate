import { Session, User, UserPreference } from "../../database/models/index.js";
import { ConflictError, UnauthorizedError } from "../../errors/AppError.js";
import {
  generateRandomToken,
  hashPassword,
  sha256,
  signSessionJwt,
  verifyPassword,
} from "../../utils/crypto.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export function formatUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    email: user.email || null,
    avatarUrl: user.avatarUrl || null,
    isGuest: Boolean(user.isGuest),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function createSessionForUser(user, meta = {}) {
  const token = signSessionJwt({
    sub: user._id.toString(),
    isGuest: Boolean(user.isGuest),
    jti: generateRandomToken(16),
  });

  await Session.create({
    userId: user._id,
    tokenHash: sha256(token),
    userAgent: meta.userAgent?.slice(0, 512) || null,
    ipAddress: meta.ipAddress?.slice(0, 64) || null,
    expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
  });

  return token;
}

export async function registerUser({ username, displayName, email, password }, meta = {}) {
  const normalizedEmail = email.toLowerCase();
  const existing = await User.findOne({
    $or: [{ username }, { email: normalizedEmail }],
  }).lean();

  if (existing) {
    if (existing.email === normalizedEmail) {
      throw new ConflictError("Email is already registered");
    }
    throw new ConflictError("Username is already taken");
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    username,
    displayName,
    email: normalizedEmail,
    passwordHash,
    isGuest: false,
  });

  await UserPreference.create({ userId: user._id });

  const token = await createSessionForUser(user, meta);
  return { user: formatUser(user), token };
}

export async function loginUser({ identifier, password }, meta = {}) {
  const normalized = identifier.trim();
  const user = await User.findOne({
    isGuest: false,
    $or: [{ email: normalized.toLowerCase() }, { username: normalized }],
  }).select("+passwordHash");

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new UnauthorizedError("Invalid credentials", "INVALID_CREDENTIALS");
  }

  const token = await createSessionForUser(user, meta);
  return { user: formatUser(user), token };
}

export async function logoutSession(sessionId) {
  if (!sessionId) return;
  await Session.findByIdAndUpdate(sessionId, { revokedAt: new Date() });
}
