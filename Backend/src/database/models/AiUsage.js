import mongoose from "mongoose";

const aiUsageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    provider: {
      type: String,
      required: true,
      maxlength: 32,
    },
    model: {
      type: String,
      required: true,
      maxlength: 64,
    },
    action: {
      type: String,
      required: true,
      maxlength: 32,
    },
    status: {
      type: String,
      enum: ["SUCCESS", "ERROR", "CANCELLED", "RATE_LIMITED"],
      default: "SUCCESS",
    },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

aiUsageSchema.index({ userId: 1, createdAt: -1 });
aiUsageSchema.index({ workspaceId: 1, createdAt: -1 });

export const AiUsage = mongoose.model("AiUsage", aiUsageSchema);
