import { env } from "../../config/env.js";
import { AiUsage } from "../../database/models/index.js";
import { TooManyRequestsError } from "../../errors/AppError.js";
import { getRedisClient } from "../../infrastructure/redis/client.js";
import { REDIS_KEYS, REDIS_TTLS } from "../../infrastructure/redis/keys.js";

const localFallback = new Map();

export async function acquireAiSlot(userId) {
  const maxConcurrent = env.AI_MAX_CONCURRENT_REQUESTS || 2;
  const redisKey = REDIS_KEYS.aiConcurrencyUser(userId);
  let usedRedis = false;

  try {
    const redis = getRedisClient();
    const count = await redis.incr(redisKey);
    await redis.expire(redisKey, REDIS_TTLS.AI_CONCURRENCY_SECONDS);
    if (count > maxConcurrent) {
      await redis.decr(redisKey);
      throw new TooManyRequestsError(
        "Too many concurrent AI requests. Please wait for the current response."
      );
    }
    usedRedis = true;
  } catch (err) {
    if (err instanceof TooManyRequestsError) throw err;
    // Fallback to process-local counter if Redis is unavailable
    const current = localFallback.get(userId) || 0;
    if (current >= maxConcurrent) {
      throw new TooManyRequestsError(
        "Too many concurrent AI requests. Please wait for the current response."
      );
    }
    localFallback.set(userId, current + 1);
  }

  let released = false;
  return async () => {
    if (released) return;
    released = true;
    if (usedRedis) {
      try {
        const redis = getRedisClient();
        const remaining = await redis.decr(redisKey);
        if (remaining <= 0) await redis.del(redisKey);
      } catch {
        // Safety TTL expires automatically
      }
    } else {
      const count = localFallback.get(userId) || 1;
      if (count <= 1) localFallback.delete(userId);
      else localFallback.set(userId, count - 1);
    }
  };
}

export async function recordAiUsage({
  userId,
  workspaceId,
  provider,
  model,
  action,
  status,
  inputTokens = 0,
  outputTokens = 0,
}) {
  try {
    await AiUsage.create({
      userId,
      workspaceId,
      provider,
      model,
      action,
      status,
      inputTokens,
      outputTokens,
    });
  } catch {
    // Non-fatal usage logging error
  }
}

export async function getUserAiUsage(userId, workspaceId = null) {
  const query = { userId };
  if (workspaceId) query.workspaceId = workspaceId;
  const logs = await AiUsage.find(query).sort({ createdAt: -1 }).limit(30).lean();
  return logs.map((l) => ({
    id: l._id.toString(),
    action: l.action,
    model: l.model,
    status: l.status,
    inputTokens: l.inputTokens,
    outputTokens: l.outputTokens,
    createdAt: l.createdAt,
  }));
}
