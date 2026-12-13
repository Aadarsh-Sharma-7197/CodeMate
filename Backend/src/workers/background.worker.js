import fs from "fs/promises";
import os from "os";
import path from "path";
import { createWriteStream } from "fs";
import { Worker } from "bullmq";
import { ZipArchive } from "archiver";
import { logger } from "../config/logger.js";
import { connectDatabase, disconnectDatabase } from "../database/connection.js";
import { WorkspaceFile } from "../database/models/index.js";
import { createRedisConnection, disconnectAllRedis, getRedisClient } from "../infrastructure/redis/client.js";
import { REDIS_KEYS, REDIS_TTLS } from "../infrastructure/redis/keys.js";
import { COMPACTION_QUEUE_NAME } from "../queues/compaction.queue.js";
import { EXPORT_QUEUE_NAME } from "../queues/export.queue.js";
import { closeAllQueues } from "../queues/queueFactory.js";
import { getDocManager } from "../modules/collaboration/docManager.js";
import { reconstructFileText } from "../modules/files/files.service.js";

const EXPORT_DIR = path.join(os.tmpdir(), "codemate-exports");

export function startBackgroundWorkers() {
  const compactionConn = createRedisConnection("worker-compaction", {
    maxRetriesPerRequest: null,
  });
  const exportConn = createRedisConnection("worker-export", {
    maxRetriesPerRequest: null,
  });

  const compactionWorker = new Worker(
    COMPACTION_QUEUE_NAME,
    async (job) => {
      const { fileId } = job.data;
      const compacted = await getDocManager().compactDocumentSafe(fileId);
      logger.info({ fileId, compacted }, "Background compaction job finished");
      return { compacted };
    },
    { connection: compactionConn, concurrency: 2 }
  );

  const exportWorker = new Worker(
    EXPORT_QUEUE_NAME,
    async (job) => {
      const { exportId, workspaceId, workspaceName } = job.data;
      await fs.mkdir(EXPORT_DIR, { recursive: true });
      const outPath = path.join(EXPORT_DIR, `${exportId}.zip`);

      const files = await WorkspaceFile.find({ workspaceId, isDeleted: false }).lean();
      const archive = new ZipArchive({ zlib: { level: 6 } });
      const output = createWriteStream(outPath);

      await new Promise((resolve, reject) => {
        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);

        (async () => {
          for (const f of files) {
            if (f.type === "FILE") {
              const text = await reconstructFileText(f._id);
              archive.append(text, { name: f.name });
            }
          }
          await archive.finalize();
        })().catch(reject);
      });

      await getRedisClient().set(
        REDIS_KEYS.exportArtifact(exportId),
        JSON.stringify({ path: outPath, workspaceId, workspaceName, ready: true }),
        "EX",
        REDIS_TTLS.EXPORT_ARTIFACT_SECONDS
      );

      return { outPath };
    },
    { connection: exportConn, concurrency: 2 }
  );

  // Periodic cleanup of expired temporary ZIP artifacts (> 15 min old)
  const cleanupTimer = setInterval(async () => {
    try {
      const entries = await fs.readdir(EXPORT_DIR).catch(() => []);
      const cutoff = Date.now() - 15 * 60 * 1000;
      for (const file of entries) {
        const full = path.join(EXPORT_DIR, file);
        const stat = await fs.stat(full).catch(() => null);
        if (stat && stat.mtimeMs < cutoff) {
          await fs.unlink(full).catch(() => {});
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  }, 60_000);
  cleanupTimer.unref();

  return {
    compactionWorker,
    exportWorker,
    async close() {
      clearInterval(cleanupTimer);
      await Promise.allSettled([compactionWorker.close(), exportWorker.close()]);
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("background.worker.js")) {
  (async () => {
    await connectDatabase();
    const { close } = startBackgroundWorkers();
    logger.info("Background workers (compaction, export) started");

    const shutdown = async () => {
      logger.info("Shutting down background workers...");
      await close();
      await closeAllQueues();
      await disconnectAllRedis();
      await disconnectDatabase();
      process.exit(0);
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  })().catch((err) => {
    logger.fatal({ err }, "Background workers failed to start");
    process.exit(1);
  });
}
