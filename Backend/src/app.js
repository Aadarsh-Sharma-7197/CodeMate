import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { isDatabaseReady } from "./database/connection.js";
import { activeDocumentsGauge, register } from "./infrastructure/metrics/metrics.js";
import { checkRedisHealth } from "./infrastructure/redis/health.js";
import { requireAuth, requireCsrfProtection } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestContextMiddleware } from "./middleware/requestContext.js";
import { getDocManager } from "./modules/collaboration/docManager.js";
import { requireWorkspaceMember } from "./middleware/workspaceAuth.js";
import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import workspacesRoutes from "./modules/workspaces/workspaces.routes.js";
import membersRoutes from "./modules/members/members.routes.js";
import {
  publicInvitationsRouter,
  workspaceInvitationsRouter,
} from "./modules/invitations/invitations.routes.js";
import filesRoutes from "./modules/files/files.routes.js";
import { exportZip } from "./modules/files/files.controller.js";
import checkpointsRoutes from "./modules/checkpoints/checkpoints.routes.js";
import executionRoutes from "./modules/execution/execution.routes.js";
import chatRoutes from "./modules/chat/chat.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(requestContextMiddleware);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));

  if (!env.isTest) {
    app.use(pinoHttp({ logger }));
  }

  app.get("/health", (_req, res) => {
    res.status(200).json({
      success: true,
      status: "ok",
      uptime: process.uptime(),
    });
  });

  app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({
      success: true,
      status: "ok",
      version: "1.0.0",
      uptime: process.uptime(),
    });
  });

  const readyHandler = async (_req, res) => {
    const dbReady = isDatabaseReady();
    const redis = await checkRedisHealth();
    const isShuttingDown = Boolean(app.locals.isShuttingDown);
    const ready = dbReady && redis.ok && !isShuttingDown;
    const statusCode = ready ? 200 : 503;
    res.status(statusCode).json({
      success: ready,
      status: ready ? "ready" : "not_ready",
      instanceId: env.INSTANCE_ID,
      checks: {
        database: dbReady ? "connected" : "disconnected",
        redis: redis.status,
        shuttingDown: isShuttingDown,
      },
    });
  };

  app.get("/api/v1/ready", readyHandler);
  app.get("/ready", readyHandler);

  app.get("/metrics", async (req, res) => {
    if (!env.METRICS_ENABLED) {
      return res.status(404).end();
    }
    if (env.METRICS_TOKEN) {
      const auth = req.headers.authorization || "";
      if (auth !== `Bearer ${env.METRICS_TOKEN}`) {
        return res.status(401).json({ success: false, error: { code: "UNAUTHORIZED", message: "Invalid metrics token" } });
      }
    }
    activeDocumentsGauge.set(getDocManager().getStats().activeDocuments);
    res.setHeader("Content-Type", register.contentType);
    res.end(await register.metrics());
  });

  app.use("/api/v1", requireCsrfProtection);
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", usersRoutes);
  app.use("/api/v1/workspaces", workspacesRoutes);
  app.use("/api/v1/workspaces/:workspaceId/members", membersRoutes);
  app.use("/api/v1/workspaces/:workspaceId/invitations", workspaceInvitationsRouter);
  app.use("/api/v1/invitations", publicInvitationsRouter);
  app.use("/api/v1/workspaces/:workspaceId/files", filesRoutes);
  app.get(
    "/api/v1/workspaces/:workspaceId/export",
    requireAuth,
    requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
    exportZip
  );
  app.use("/api/v1/workspaces/:workspaceId/checkpoints", checkpointsRoutes);
  app.use("/api/v1/workspaces/:workspaceId/executions", executionRoutes);
  app.use("/api/v1/workspaces/:workspaceId/messages", chatRoutes);
  app.use("/api/v1/ai", aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
