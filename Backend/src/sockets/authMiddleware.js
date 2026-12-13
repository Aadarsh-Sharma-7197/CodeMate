import { env } from "../config/env.js";
import { authenticateToken } from "../middleware/auth.js";

function parseCookies(cookieHeader = "") {
  return cookieHeader.split(";").reduce((acc, part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) acc[key] = decodeURIComponent(val);
    return acc;
  }, {});
}

export async function socketAuthMiddleware(socket, next) {
  try {
    const origin = socket.handshake.headers.origin;
    if (origin && !env.corsOrigins.includes(origin)) {
      return next(new Error("Origin not allowed"));
    }

    const cookies = parseCookies(socket.handshake.headers.cookie || "");
    const token = cookies[env.COOKIE_NAME];
    const { user, sessionId } = await authenticateToken(token);

    socket.data.user = user;
    socket.data.sessionId = sessionId;
    next();
  } catch (err) {
    next(new Error(err.message || "Unauthorized"));
  }
}
