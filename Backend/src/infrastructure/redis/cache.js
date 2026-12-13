import { getRedisClient } from "./client.js";

export async function cacheGetJson(key) {
  try {
    const raw = await getRedisClient().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function cacheSetJson(key, value, ttlSeconds = 60) {
  try {
    await getRedisClient().set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Cache write failures are non-fatal
  }
}

export async function cacheDel(...keys) {
  if (keys.length === 0) return;
  try {
    await getRedisClient().del(...keys);
  } catch {
    // Non-fatal
  }
}
