import mongoose from "mongoose";

const aiMessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AiConversation",
      required: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    action: {
      type: String,
      default: "chat",
      maxlength: 32,
    },
    content: {
      type: String,
      required: true,
      maxlength: 40000,
    },
    contextFiles: {
      type: [String],
      default: [],
    },
    proposals: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

aiMessageSchema.index({ conversationId: 1, createdAt: 1 });

export const AiMessage = mongoose.model("AiMessage", aiMessageSchema);
