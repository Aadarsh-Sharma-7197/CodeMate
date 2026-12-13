import mongoose from "mongoose";

const aiEditProposalSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AiConversation",
      required: true,
    },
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
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    summary: {
      type: String,
      required: true,
      maxlength: 300,
    },
    originalText: {
      type: String,
      required: true,
    },
    replacementText: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED"],
      default: "PENDING",
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

aiEditProposalSchema.index({ workspaceId: 1, userId: 1, createdAt: -1 });

export const AiEditProposal = mongoose.model("AiEditProposal", aiEditProposalSchema);
