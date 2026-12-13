import "dotenv/config";
import crypto from "crypto";
import { z } from "zod";

const boolFromEnv = (defaultVal) =>
  z
    .enum(["true", "false"])
    .default(defaultVal ? "true" : "false")
    .transform((v) => v === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  INSTANCE_ID: z
    .string()
    .trim()
    .min(1)
    .default(`backend-${crypto.randomBytes(3).toString("hex")}`),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6379"),

  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  COOKIE_NAME: z.string().default("codemate_session"),
  COOKIE_SECURE: boolFromEnv(false),

  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  METRICS_ENABLED: boolFromEnv(true),
  METRICS_TOKEN: z.string().default(""),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),

  // Collaboration & Document Limits
  MAX_ACTIVE_DOCUMENTS: z.coerce.number().int().positive().default(500),
  DOCUMENT_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  MAX_DOCUMENT_SIZE_BYTES: z.coerce.number().int().positive().default(2 * 1024 * 1024),
  MAX_YJS_UPDATE_SIZE_BYTES: z.coerce.number().int().positive().default(256 * 1024),

  // Execution
  EXECUTION_PROVIDER: z.enum(["judge0", "piston"]).default("judge0"),
  EXECUTION_API_URL: z.string().default("https://judge0-ce.p.rapidapi.com"),
  EXECUTION_API_KEY: z.string().default(""),
  EXECUTION_API_HOST: z.string().default("judge0-ce.p.rapidapi.com"),
  EXECUTION_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  EXECUTION_MEMORY_LIMIT_KB: z.coerce.number().int().positive().default(128000),
  EXECUTION_WORKER_CONCURRENCY: z.coerce.number().int().positive().default(4),
  EXECUTION_QUEUE_MAX_SIZE: z.coerce.number().int().positive().default(200),

  // AI Mate
  AI_PROVIDER: z.enum(["gemini"]).default("gemini"),
  AI_API_KEY: z.string().default(""),
  AI_MODEL: z.string().default("gemini-2.5-flash"),
  AI_MAX_CONTEXT_TOKENS: z.coerce.number().int().positive().default(16000),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(2048),
  AI_MAX_CONCURRENT_REQUESTS: z.coerce.number().int().positive().default(2),
});

export function loadEnv(overrides = {}) {
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  const data = parsed.data;
  const corsOrigins = data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    ...data,
    corsOrigins,
    isProduction: data.NODE_ENV === "production",
    isTest: data.NODE_ENV === "test",
  };
}

export const env = loadEnv();
