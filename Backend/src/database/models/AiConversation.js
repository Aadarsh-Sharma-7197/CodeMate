import mongoose from "mongoose";

const aiConversationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      default: "New AI Session",
      maxlength: 120,
    },
  },
  { timestamps: true }
);

aiConversationSchema.index({ workspaceId: 1, userId: 1, updatedAt: -1 });

export const AiConversation = mongoose.model("AiConversation", aiConversationSchema);
