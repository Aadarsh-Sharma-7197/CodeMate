import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    defaultLanguage: {
      type: String,
      default: "javascript",
      maxlength: 32,
    },
    visibility: {
      type: String,
      enum: ["PRIVATE", "INVITE_ONLY"],
      default: "INVITE_ONLY",
    },
    mode: {
      type: String,
      enum: ["STANDARD", "INTERVIEW"],
      default: "STANDARD",
    },
    problemStatement: {
      type: String,
      default: "",
    },
    interviewerNotes: {
      type: String,
      default: "",
    },
    editingLocked: {
      type: Boolean,
      default: false,
    },
    aiPolicy: {
      type: String,
      enum: ["ENABLED", "HINT_ONLY", "EXPLAIN_ONLY", "DISABLED"],
      default: "ENABLED",
    },
    sessionEndsAt: {
      type: Date,
      default: null,
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

export const Workspace = mongoose.model("Workspace", workspaceSchema);
