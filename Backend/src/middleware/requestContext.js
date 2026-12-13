import crypto from "crypto";
import { env } from "../config/env.js";
import { httpRequestDuration, httpRequestsTotal } from "../infrastructure/metrics/metrics.js";

export function requestContextMiddleware(req, res, next) {
  const requestId = req.headers["x-request-id"] || crypto.randomUUID();
  req.requestId = String(requestId);
  res.setHeader("X-Request-Id", req.requestId);
  res.setHeader("X-Instance-Id", env.INSTANCE_ID);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    if (!env.METRICS_ENABLED) return;
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route?.path || req.path || "unknown";
    httpRequestsTotal.inc({
      method: req.method,
      route,
      status_code: String(res.statusCode),
    });
    httpRequestDuration.observe({ method: req.method, route }, durationSec);
  });

  next();
}
