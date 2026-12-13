import { getRedisClient } from "./client.js";

export async function checkRedisHealth(timeoutMs = 1500) {
  try {
    const client = getRedisClient();
    const result = await Promise.race([
      client.ping(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Redis ping timeout")), timeoutMs)
      ),
    ]);
    return { ok: result === "PONG", status: result === "PONG" ? "connected" : "degraded" };
  } catch (err) {
    return { ok: false, status: "disconnected", error: err.message };
  }
}
