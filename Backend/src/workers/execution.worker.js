import { Worker } from "bullmq";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { connectDatabase, disconnectDatabase } from "../database/connection.js";
import { ExecutionJob } from "../database/models/index.js";
import { createRedisConnection, disconnectAllRedis } from "../infrastructure/redis/client.js";
import {
  EXECUTION_QUEUE_NAME,
  enqueueExecutionJob,
} from "../queues/execution.queue.js";
import { closeAllQueues } from "../queues/queueFactory.js";
import { processExecutionJobById } from "../modules/execution/execution.service.js";

export function startExecutionWorker({ publishViaRedis = true } = {}) {
  const connection = createRedisConnection("worker-execution", {
    maxRetriesPerRequest: null,
  });

  const worker = new Worker(
    EXECUTION_QUEUE_NAME,
    async (job) => {
      const { executionJobId } = job.data;
      logger.info({ jobId: job.id, executionJobId }, "Processing execution job");
      return processExecutionJobById(executionJobId, { publishViaRedis });
    },
    {
      connection,
      concurrency: env.EXECUTION_WORKER_CONCURRENCY,
    }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "Execution worker job failed");
  });

  // Reliable Outbox Reconciler: re-enqueues QUEUED jobs whose initial BullMQ publish failed
  const reconcilerTimer = setInterval(async () => {
    try {
      const orphaned = await ExecutionJob.find({
        status: "QUEUED",
        outboxPublished: false,
        createdAt: { $lt: new Date(Date.now() - 3000) },
      })
        .limit(20)
        .lean();

      for (const job of orphaned) {
        await enqueueExecutionJob(job._id.toString(), {
          workspaceId: job.workspaceId.toString(),
          userId: job.userId?.toString(),
        });
        await ExecutionJob.findByIdAndUpdate(job._id, { outboxPublished: true });
        logger.info({ executionJobId: job._id.toString() }, "Reconciled orphaned execution job");
      }
    } catch (err) {
      logger.warn({ err: err.message }, "Outbox reconciler sweep failed");
    }
  }, 10000);
  reconcilerTimer.unref();

  return {
    worker,
    async close() {
      clearInterval(reconcilerTimer);
      await worker.close();
    },
  };
}

// Standalone worker process entrypoint
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("execution.worker.js")) {
  (async () => {
    await connectDatabase();
    const { close } = startExecutionWorker({ publishViaRedis: true });
    logger.info({ concurrency: env.EXECUTION_WORKER_CONCURRENCY }, "Execution worker started");

    const shutdown = async () => {
      logger.info("Shutting down execution worker...");
      await close();
      await closeAllQueues();
      await disconnectAllRedis();
      await disconnectDatabase();
      process.exit(0);
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  })().catch((err) => {
    logger.fatal({ err }, "Execution worker failed to start");
    process.exit(1);
  });
}
