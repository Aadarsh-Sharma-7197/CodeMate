import { createRedisConnection } from "./client.js";
import { logger } from "../../config/logger.js";

export class RedisPubSub {
  constructor(name = "pubsub") {
    this.pub = createRedisConnection(`${name}-pub`, { maxRetriesPerRequest: null });
    this.sub = createRedisConnection(`${name}-sub`, { maxRetriesPerRequest: null });
    this.handlers = new Map();

    this.sub.on("messageBuffer", (channelBuf, messageBuf) => {
      const channel = channelBuf.toString("utf8");
      const set = this.handlers.get(channel);
      if (!set) return;
      for (const fn of set) {
        try {
          fn(messageBuf, channel);
        } catch (err) {
          logger.error({ err, channel }, "Error in Redis PubSub handler");
        }
      }
    });
  }

  async subscribe(channel, handler) {
    if (!this.handlers.has(channel)) {
      this.handlers.set(channel, new Set());
      await this.sub.subscribe(channel);
    }
    this.handlers.get(channel).add(handler);
  }

  async unsubscribe(channel, handler) {
    const set = this.handlers.get(channel);
    if (!set) return;
    if (handler) {
      set.delete(handler);
    } else {
      set.clear();
    }
    if (set.size === 0) {
      this.handlers.delete(channel);
      await this.sub.unsubscribe(channel);
    }
  }

  async publish(channel, payload) {
    return this.pub.publish(channel, payload);
  }

  async close() {
    this.handlers.clear();
    await Promise.allSettled([this.sub.quit(), this.pub.quit()]);
  }
}
