import { env } from "../config/env.js";
import { TooManyRequestsError } from "../errors/AppError.js";
import { getOrCreateQueue } from "./queueFactory.js";

export const EXECUTION_QUEUE_NAME = "codemate-execution";

export function getExecutionQueue() {
  return getOrCreateQueue(EXECUTION_QUEUE_NAME);
}

export async function enqueueExecutionJob(executionJobId, { workspaceId, userId }) {
  const queue = getExecutionQueue();
  const counts = await queue.getJobCounts("waiting", "active", "delayed");
  const totalQueued = (counts.waiting || 0) + (counts.active || 0) + (counts.delayed || 0);

  if (totalQueued >= env.EXECUTION_QUEUE_MAX_SIZE) {
    throw new TooManyRequestsError(
      "Execution queue is currently full. Please try again shortly.",
      "EXECUTION_QUEUE_FULL"
    );
  }

  return queue.add(
    "run-code",
    { executionJobId, workspaceId, userId },
    {
      jobId: `exec-${executionJobId}`,
      attempts: 2,
      backoff: { type: "exponential", delay: 1500 },
    }
  );
}

export async function cancelQueuedExecutionJob(executionJobId) {
  const queue = getExecutionQueue();
  const job = await queue.getJob(`exec-${executionJobId}`);
  if (!job) return false;
  const state = await job.getState();
  if (state === "waiting" || state === "delayed") {
    await job.remove();
    return true;
  }
  return false;
}
