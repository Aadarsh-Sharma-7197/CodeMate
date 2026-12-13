import client from "prom-client";
import { env } from "../../config/env.js";

export const register = new client.Registry();

if (env.METRICS_ENABLED) {
  register.setDefaultLabels({ instance: env.INSTANCE_ID });
  client.collectDefaultMetrics({ register });
}

export const httpRequestsTotal = new client.Counter({
  name: "codemate_http_requests_total",
  help: "Total HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

export const httpRequestDuration = new client.Histogram({
  name: "codemate_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route"],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

export const wsConnectionsActive = new client.Gauge({
  name: "codemate_ws_connections_active",
  help: "Active Socket.IO connections",
  registers: [register],
});

export const activeDocumentsGauge = new client.Gauge({
  name: "codemate_active_documents",
  help: "Active Yjs documents in memory",
  registers: [register],
});

export const yjsUpdatesTotal = new client.Counter({
  name: "codemate_yjs_updates_total",
  help: "Total Yjs document updates processed",
  labelNames: ["source"],
  registers: [register],
});
