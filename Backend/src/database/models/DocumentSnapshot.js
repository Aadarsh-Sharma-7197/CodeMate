import mongoose from "mongoose";

const documentSnapshotSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkspaceFile",
      required: true,
    },
    snapshotBlob: {
      type: Buffer,
      required: true,
    },
    stateVector: {
      type: Buffer,
      required: true,
    },
    lastUpdateSeq: {
      type: Number,
      default: 0,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

documentSnapshotSchema.index({ fileId: 1, version: -1 }, { unique: true });

export const DocumentSnapshot = mongoose.model("DocumentSnapshot", documentSnapshotSchema);
