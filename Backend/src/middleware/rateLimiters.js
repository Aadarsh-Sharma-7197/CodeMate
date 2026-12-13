import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { getRedisClient } from "../infrastructure/redis/client.js";
import { REDIS_KEYS } from "../infrastructure/redis/keys.js";

class DistributedRedisStore {
  constructor({ prefix, windowMs, failClosed = false }) {
    this.prefix = prefix;
    this.windowMs = windowMs;
    this.failClosed = failClosed;
    this.localFallback = new Map();
  }

  async increment(key) {
    const redisKey = REDIS_KEYS.rateLimit(this.prefix, key);
    try {
      const redis = getRedisClient();
      const results = await redis
        .multi()
        .incr(redisKey)
        .pttl(redisKey)
        .exec();

      const totalHits = results[0][1];
      let ttlMs = results[1][1];
      if (ttlMs < 0) {
        await redis.pexpire(redisKey, this.windowMs);
        ttlMs = this.windowMs;
      }

      return {
        totalHits,
        resetTime: new Date(Date.now() + ttlMs),
      };
    } catch {
      // Fallback to tight local window if Redis is unreachable
      const now = Date.now();
      const entry = this.localFallback.get(key);
      if (!entry || entry.expiresAt <= now) {
        const next = { hits: this.failClosed ? 2 : 1, expiresAt: now + this.windowMs };
        this.localFallback.set(key, next);
        return { totalHits: next.hits, resetTime: new Date(next.expiresAt) };
      }
      entry.hits += 1;
      return { totalHits: entry.hits, resetTime: new Date(entry.expiresAt) };
    }
  }

  async decrement(key) {
    try {
      await getRedisClient().decr(REDIS_KEYS.rateLimit(this.prefix, key));
    } catch {
      // Ignore
    }
  }

  async resetKey(key) {
    this.localFallback.delete(key);
    try {
      await getRedisClient().del(REDIS_KEYS.rateLimit(this.prefix, key));
    } catch {
      // Ignore
    }
  }
}

function createLimiter({ prefix, windowMs, max, message, failClosed = false }) {
  return rateLimit({
    windowMs,
    max: env.isTest ? 1000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req.user?.id ? `u:${req.user.id}` : `ip:${ipKeyGenerator(req.ip)}`),
    store: new DistributedRedisStore({ prefix, windowMs, failClosed }),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message,
        },
      });
    },
  });
}

export const authLimiter = createLimiter({
  prefix: "auth",
  windowMs: 15 * 60 * 1000,
  max: 25,
  failClosed: true,
  message: "Too many authentication attempts, please try again later.",
});

export const inviteLimiter = createLimiter({
  prefix: "invite",
  windowMs: 15 * 60 * 1000,
  max: 30,
  failClosed: true,
  message: "Too many invitation requests, please try again later.",
});

export const executionLimiter = createLimiter({
  prefix: "exec",
  windowMs: 60 * 1000,
  max: 15,
  failClosed: true,
  message: "Execution rate limit exceeded. Please wait a moment before running again.",
});

export const chatLimiter = createLimiter({
  prefix: "chat",
  windowMs: 60 * 1000,
  max: 40,
  failClosed: false,
  message: "You are sending messages too quickly.",
});

export const aiLimiter = createLimiter({
  prefix: "ai",
  windowMs: 60 * 1000,
  max: 20,
  failClosed: true,
  message: "AI Mate rate limit exceeded. Please wait a moment before sending another request.",
});
