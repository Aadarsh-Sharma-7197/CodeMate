import Redis from "ioredis";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

const managedClients = new Set();
let sharedClient = null;

export function createRedisConnection(name = "redis", extraOptions = {}) {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: extraOptions.maxRetriesPerRequest ?? 3,
    enableReadyCheck: true,
    connectTimeout: 5000,
    lazyConnect: extraOptions.lazyConnect ?? false,
    retryStrategy(times) {
      if (times > 20) return null;
      return Math.min(times * 200, 3000);
    },
    ...extraOptions,
  });

  client.on("error", (err) => {
    logger.warn({ err: err.message, redisClient: name, instanceId: env.INSTANCE_ID }, "Redis error");
  });

  client.on("connect", () => {
    logger.debug({ redisClient: name, instanceId: env.INSTANCE_ID }, "Redis connected");
  });

  managedClients.add(client);
  return client;
}

export function getRedisClient() {
  if (!sharedClient) {
    sharedClient = createRedisConnection("shared");
  }
  return sharedClient;
}

export function isRedisReady() {
  return sharedClient?.status === "ready";
}

export async function disconnectAllRedis() {
  const clients = Array.from(managedClients);
  managedClients.clear();
  sharedClient = null;

  await Promise.allSettled(
    clients.map(async (c) => {
      try {
        if (c.status !== "end") {
          await c.quit();
        }
      } catch {
        c.disconnect();
      }
    })
  );
}
