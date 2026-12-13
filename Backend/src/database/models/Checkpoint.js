import mongoose from "mongoose";

const checkpointSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkspaceFile",
      required: true,
    },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    snapshotBlob: {
      type: Buffer,
      required: true,
    },
    textPreview: {
      type: String,
      default: "",
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

checkpointSchema.index({ workspaceId: 1, fileId: 1, createdAt: -1 });

export const Checkpoint = mongoose.model("Checkpoint", checkpointSchema);
