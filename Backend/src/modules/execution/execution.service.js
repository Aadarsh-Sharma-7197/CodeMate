import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { ExecutionJob } from "../../database/models/index.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
} from "../../errors/AppError.js";
import { getRedisClient } from "../../infrastructure/redis/client.js";
import {
  cancelQueuedExecutionJob,
  enqueueExecutionJob,
} from "../../queues/execution.queue.js";
import { emitToWorkspace } from "../../sockets/socketServer.js";
import { createExecutionAdapter } from "./adapters.js";

export const WORKER_WS_EVENTS_CHANNEL = "cm:worker:ws-events";

export function formatExecutionJob(job) {
  return {
    id: job._id.toString(),
    workspaceId: job.workspaceId.toString(),
    fileId: job.fileId ? job.fileId.toString() : null,
    userId: job.userId ? job.userId.toString() : null,
    language: job.language,
    stdin: job.stdin || "",
    status: job.status,
    stdout: job.stdout || "",
    stderr: job.stderr || "",
    compileOutput: job.compileOutput || "",
    exitCode: job.exitCode,
    executionTimeMs: job.executionTimeMs,
    memoryKb: job.memoryKb,
    provider: job.provider,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  };
}

let customAdapterOverride = null;
export function setExecutionAdapterForTests(adapter) {
  customAdapterOverride = adapter;
}

export async function processExecutionJobById(executionJobId, { publishViaRedis = false } = {}) {
  const job = await ExecutionJob.findById(executionJobId);
  if (!job) return null;

  // Idempotency guard: never re-run already finalized or cancelled jobs
  if (["COMPLETED", "COMPILATION_ERROR", "RUNTIME_ERROR", "TIME_LIMIT_EXCEEDED", "MEMORY_LIMIT_EXCEEDED", "CANCELLED"].includes(job.status)) {
    return formatExecutionJob(job);
  }

  job.status = "RUNNING";
  await job.save();

  const adapter = customAdapterOverride || createExecutionAdapter();
  const result = await adapter.execute({
    language: job.language,
    sourceCode: job.sourceCode,
    stdin: job.stdin,
  });

  // Re-check if cancelled while running
  const fresh = await ExecutionJob.findById(executionJobId).select("status").lean();
  if (fresh?.status === "CANCELLED") {
    return formatExecutionJob(await ExecutionJob.findById(executionJobId));
  }

  job.status = result.status;
  job.stdout = result.stdout;
  job.stderr = result.stderr;
  job.compileOutput = result.compileOutput;
  job.exitCode = result.exitCode;
  job.executionTimeMs = result.executionTimeMs;
  job.memoryKb = result.memoryKb;
  job.externalId = result.externalId;
  job.completedAt = new Date();
  await job.save();

  const formatted = formatExecutionJob(job);
  const eventName =
    formatted.status === "INTERNAL_ERROR" ? "execution:failed" : "execution:completed";

  if (publishViaRedis) {
    try {
      await getRedisClient().publish(
        WORKER_WS_EVENTS_CHANNEL,
        JSON.stringify({ workspaceId: formatted.workspaceId, event: eventName, payload: { job: formatted } })
      );
    } catch (err) {
      logger.warn({ err: err.message }, "Failed to publish execution result to Redis");
    }
  } else {
    emitToWorkspace(formatted.workspaceId, eventName, { job: formatted });
  }

  return formatted;
}

export async function submitExecution(
  workspaceId,
  userId,
  { fileId, language, sourceCode, stdin },
  { requestId = null } = {}
) {
  if (fileId && !mongoose.Types.ObjectId.isValid(fileId)) {
    throw new BadRequestError("Invalid file ID");
  }

  // Per-user and per-workspace active execution limits
  const [userActiveCount, wsActiveCount] = await Promise.all([
    ExecutionJob.countDocuments({ userId, status: { $in: ["QUEUED", "RUNNING"] } }),
    ExecutionJob.countDocuments({ workspaceId, status: { $in: ["QUEUED", "RUNNING"] } }),
  ]);

  if (userActiveCount >= 3) {
    throw new TooManyRequestsError("You already have 3 executions in progress.");
  }
  if (wsActiveCount >= 10) {
    throw new TooManyRequestsError("Workspace execution queue is busy. Please wait.");
  }

  const job = await ExecutionJob.create({
    workspaceId,
    fileId: fileId || null,
    userId,
    language,
    sourceCode,
    stdin: stdin || "",
    status: "QUEUED",
    provider: env.EXECUTION_PROVIDER,
    outboxPublished: false,
    requestId,
  });

  const formatted = formatExecutionJob(job);
  emitToWorkspace(workspaceId, "execution:queued", { job: formatted });

  // Attempt BullMQ enqueue; if Redis fails, outboxPublished stays false for reconciler
  try {
    await enqueueExecutionJob(job._id.toString(), { workspaceId, userId });
    await ExecutionJob.findByIdAndUpdate(job._id, { outboxPublished: true });
  } catch (err) {
    if (err.code === "EXECUTION_QUEUE_FULL") {
      await ExecutionJob.findByIdAndDelete(job._id);
      throw err;
    }
    logger.warn({ err: err.message, jobId: job._id.toString() }, "Outbox enqueue deferred to reconciler");
  }

  return formatted;
}

export async function cancelExecution(workspaceId, executionId, userId, role) {
  if (!mongoose.Types.ObjectId.isValid(executionId)) {
    throw new BadRequestError("Invalid execution ID");
  }

  const job = await ExecutionJob.findOne({ _id: executionId, workspaceId });
  if (!job) {
    throw new NotFoundError("Execution job not found");
  }

  if (role !== "OWNER" && job.userId?.toString() !== userId) {
    throw new ForbiddenError("You can only cancel your own execution jobs");
  }

  if (!["SUBMITTED", "QUEUED", "RUNNING"].includes(job.status)) {
    return formatExecutionJob(job);
  }

  await cancelQueuedExecutionJob(executionId).catch(() => false);
  job.status = "CANCELLED";
  job.completedAt = new Date();
  await job.save();

  const formatted = formatExecutionJob(job);
  emitToWorkspace(workspaceId, "execution:completed", { job: formatted });
  return formatted;
}

export async function listExecutions(workspaceId) {
  const jobs = await ExecutionJob.find({ workspaceId })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();
  return jobs.map(formatExecutionJob);
}

export async function getExecution(workspaceId, executionId) {
  if (!mongoose.Types.ObjectId.isValid(executionId)) {
    throw new BadRequestError("Invalid execution ID");
  }
  const job = await ExecutionJob.findOne({ _id: executionId, workspaceId }).lean();
  if (!job) {
    throw new NotFoundError("Execution job not found");
  }
  return formatExecutionJob(job);
}
