import mongoose from "mongoose";

const executionJobSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkspaceFile",
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    language: {
      type: String,
      required: true,
      maxlength: 32,
    },
    sourceCode: {
      type: String,
      required: true,
    },
    stdin: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: [
        "SUBMITTED",
        "QUEUED",
        "RUNNING",
        "COMPLETED",
        "COMPILATION_ERROR",
        "RUNTIME_ERROR",
        "TIME_LIMIT_EXCEEDED",
        "MEMORY_LIMIT_EXCEEDED",
        "CANCELLED",
        "INTERNAL_ERROR",
      ],
      default: "SUBMITTED",
    },
    stdout: { type: String, default: "" },
    stderr: { type: String, default: "" },
    compileOutput: { type: String, default: "" },
    exitCode: { type: Number, default: null },
    executionTimeMs: { type: Number, default: null },
    memoryKb: { type: Number, default: null },
    provider: { type: String, required: true, maxlength: 32 },
    externalId: { type: String, default: null, maxlength: 128 },
    outboxPublished: { type: Boolean, default: false },
    requestId: { type: String, default: null, maxlength: 64 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

executionJobSchema.index({ workspaceId: 1, createdAt: -1 });

export const ExecutionJob = mongoose.model("ExecutionJob", executionJobSchema);
