import mongoose from "mongoose";

const workspaceFileSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkspaceFile",
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    type: {
      type: String,
      enum: ["FILE", "FOLDER"],
      default: "FILE",
    },
    language: {
      type: String,
      maxlength: 32,
      default: null,
    },
    starterLanguage: String,
    initialDocumentUpdate: { type: Buffer, select: false },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    nextDocSeq: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

workspaceFileSchema.index({ workspaceId: 1, parentId: 1, isDeleted: 1 });
workspaceFileSchema.index(
  { workspaceId: 1, starterLanguage: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, starterLanguage: { $type: "string" } } }
);

export const WorkspaceFile = mongoose.model("WorkspaceFile", workspaceFileSchema);
