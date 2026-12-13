import mongoose from "mongoose";

const auditEventSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      default: null,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    action: {
      type: String,
      required: true,
      maxlength: 64,
    },
    targetType: {
      type: String,
      maxlength: 64,
      default: null,
    },
    targetId: {
      type: String,
      maxlength: 64,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditEventSchema.index({ workspaceId: 1, createdAt: -1 });
auditEventSchema.index({ actorId: 1, createdAt: -1 });

export const AuditEvent = mongoose.model("AuditEvent", auditEventSchema);
