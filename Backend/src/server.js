import { createServer } from "http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectDatabase, disconnectDatabase } from "./database/connection.js";
import { disconnectAllRedis, getRedisClient } from "./infrastructure/redis/client.js";
import { closeAllQueues } from "./queues/queueFactory.js";
import { createApp } from "./app.js";
import { getDocManager } from "./modules/collaboration/docManager.js";
import { initSocketServer } from "./sockets/socketServer.js";

async function startServer() {
  await connectDatabase();
  getRedisClient();

  const app = createApp();
  const httpServer = createServer(app);
  const io = initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, instanceId: env.INSTANCE_ID, env: env.NODE_ENV },
      "CodeMate backend listening"
    );
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    app.locals.isShuttingDown = true;
    logger.info({ signal, instanceId: env.INSTANCE_ID }, "Graceful shutdown initiated");

    const forceTimer = setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, env.SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    try {
      io.close();
      await new Promise((resolve) => httpServer.close(resolve));
      await getDocManager().flushAllAndShutdown();
      await closeAllQueues();
      await disconnectAllRedis();
      await disconnectDatabase();
      logger.info({ instanceId: env.INSTANCE_ID }, "Shutdown complete");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error during shutdown");
      process.exit(1);
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});
