import { clearSessionCookie, setSessionCookie } from "../../middleware/auth.js";
import * as authService from "./auth.service.js";

function extractMeta(req) {
  return {
    userAgent: req.headers["user-agent"] || null,
    ipAddress: req.ip || null,
  };
}

export async function register(req, res, next) {
  try {
    const { user, token } = await authService.registerUser(req.body, extractMeta(req));
    setSessionCookie(res, token);
    res.status(201).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { user, token } = await authService.loginUser(req.body, extractMeta(req));
    setSessionCookie(res, token);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logoutSession(req.sessionId);
    clearSessionCookie(res);
    res.status(200).json({ success: true, message: "Logged out" });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}
