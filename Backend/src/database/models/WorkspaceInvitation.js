import mongoose from "mongoose";

const workspaceInvitationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    role: {
      type: String,
      enum: ["EDITOR", "VIEWER"],
      default: "EDITOR",
    },
    allowGuest: {
      type: Boolean,
      default: false,
    },
    maxUses: {
      type: Number,
      default: null,
    },
    useCount: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const WorkspaceInvitation = mongoose.model("WorkspaceInvitation", workspaceInvitationSchema);
