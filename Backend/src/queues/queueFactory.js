import { Queue } from "bullmq";
import { createRedisConnection } from "../infrastructure/redis/client.js";

const activeQueues = new Map();

export function getOrCreateQueue(name) {
  if (activeQueues.has(name)) {
    return activeQueues.get(name);
  }

  const connection = createRedisConnection(`queue-${name}`, {
    maxRetriesPerRequest: null,
  });

  const queue = new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
      removeOnComplete: { age: 3600, count: 500 },
      removeOnFail: { age: 86400, count: 500 },
    },
  });

  activeQueues.set(name, queue);
  return queue;
}

export async function closeAllQueues() {
  const queues = Array.from(activeQueues.values());
  activeQueues.clear();
  await Promise.allSettled(queues.map((q) => q.close()));
}
