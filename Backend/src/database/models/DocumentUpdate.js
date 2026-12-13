import mongoose from "mongoose";

const documentUpdateSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkspaceFile",
      required: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    updateBlob: {
      type: Buffer,
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

documentUpdateSchema.index({ fileId: 1, seq: 1 }, { unique: true });

export const DocumentUpdate = mongoose.model("DocumentUpdate", documentUpdateSchema);
