import { getOrCreateQueue } from "./queueFactory.js";

export const EXPORT_QUEUE_NAME = "codemate-export";

export function getExportQueue() {
  return getOrCreateQueue(EXPORT_QUEUE_NAME);
}

export async function enqueueExportJob(exportId, { workspaceId, workspaceName, userId }) {
  const queue = getExportQueue();
  return queue.add(
    "export-zip",
    { exportId, workspaceId, workspaceName, userId },
    {
      jobId: `export-${exportId}`,
      attempts: 2,
      backoff: { type: "exponential", delay: 1000 },
    }
  );
}
