import { env } from "../../config/env.js";
import { getRedisClient } from "../../infrastructure/redis/client.js";
import { REDIS_KEYS, REDIS_TTLS } from "../../infrastructure/redis/keys.js";

const STALE_MS = REDIS_TTLS.PRESENCE_SECONDS * 1000;

export async function setPresence(workspaceId, socketId, data) {
  const redis = getRedisClient();
  const key = REDIS_KEYS.presenceWorkspace(workspaceId);
  const payload = JSON.stringify({
    ...data,
    socketId,
    instanceId: env.INSTANCE_ID,
    updatedAt: Date.now(),
  });
  await redis.hset(key, socketId, payload);
  await redis.expire(key, REDIS_TTLS.PRESENCE_SECONDS * 2);
}

export async function updatePresenceFile(workspaceId, socketId, activeFileId) {
  const redis = getRedisClient();
  const key = REDIS_KEYS.presenceWorkspace(workspaceId);
  const raw = await redis.hget(key, socketId);
  if (!raw) return;
  const parsed = JSON.parse(raw);
  parsed.activeFileId = activeFileId;
  parsed.updatedAt = Date.now();
  await redis.hset(key, socketId, JSON.stringify(parsed));
  await redis.expire(key, REDIS_TTLS.PRESENCE_SECONDS * 2);
}

export async function removePresence(workspaceId, socketId) {
  const redis = getRedisClient();
  const key = REDIS_KEYS.presenceWorkspace(workspaceId);
  await redis.hdel(key, socketId);
}

export async function getWorkspacePresence(workspaceId) {
  const redis = getRedisClient();
  const key = REDIS_KEYS.presenceWorkspace(workspaceId);
  const all = await redis.hgetall(key);
  const now = Date.now();
  const active = [];
  const staleIds = [];

  for (const [socketId, raw] of Object.entries(all)) {
    try {
      const entry = JSON.parse(raw);
      if (now - (entry.updatedAt || 0) > STALE_MS) {
        staleIds.push(socketId);
      } else {
        active.push(entry);
      }
    } catch {
      staleIds.push(socketId);
    }
  }

  if (staleIds.length > 0) {
    await redis.hdel(key, ...staleIds);
  }

  return active;
}
