import { getOrCreateQueue } from "./queueFactory.js";

export const COMPACTION_QUEUE_NAME = "codemate-compaction";

export function getCompactionQueue() {
  return getOrCreateQueue(COMPACTION_QUEUE_NAME);
}

export async function enqueueCompactionJob(fileId) {
  const queue = getCompactionQueue();
  return queue.add(
    "compact-doc",
    { fileId: String(fileId) },
    {
      jobId: `compact-${fileId}`,
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
    }
  );
}
