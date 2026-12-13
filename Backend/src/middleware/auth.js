import { env } from "../config/env.js";
import { Session, User } from "../database/models/index.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";
import { sha256, verifySessionJwt } from "../utils/crypto.js";

export function setSessionCookie(res, token) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE || env.isProduction,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE || env.isProduction,
    path: "/",
  });
}

export async function authenticateToken(token) {
  if (!token) {
    throw new UnauthorizedError("Authentication required");
  }

  let decoded;
  try {
    decoded = verifySessionJwt(token);
  } catch {
    throw new UnauthorizedError("Invalid or expired session");
  }

  const tokenHash = sha256(token);
  const session = await Session.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!session) {
    throw new UnauthorizedError("Session expired or revoked");
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  return {
    sessionId: session._id.toString(),
    user: {
      id: user._id.toString(),
      username: user.username,
      displayName: user.displayName,
      email: user.email || null,
      avatarUrl: user.avatarUrl || null,
      isGuest: Boolean(user.isGuest),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  };
}

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];
    const { user, sessionId } = await authenticateToken(token);
    req.user = user;
    req.sessionId = sessionId;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRegisteredUser(req, _res, next) {
  if (!req.user) {
    return next(new UnauthorizedError("Authentication required"));
  }
  if (req.user.isGuest) {
    return next(new ForbiddenError("Registered account required for this action"));
  }
  next();
}

export function requireCsrfProtection(req, _res, next) {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (origin && !env.corsOrigins.includes(origin)) {
    return next(new ForbiddenError("Invalid request origin", "CSRF_ORIGIN_MISMATCH"));
  }

  const requestedWith = req.headers["x-requested-with"];
  if (!env.isTest && requestedWith !== "XMLHttpRequest") {
    return next(new ForbiddenError("Missing CSRF protection header", "CSRF_HEADER_MISSING"));
  }

  next();
}
