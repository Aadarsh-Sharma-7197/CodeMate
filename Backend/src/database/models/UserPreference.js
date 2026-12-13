import mongoose from "mongoose";

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    theme: {
      type: String,
      default: "codemate-dark",
      maxlength: 40,
    },
    fontSize: {
      type: Number,
      default: 14,
      min: 10,
      max: 28,
    },
    tabSize: {
      type: Number,
      default: 2,
      enum: [2, 4, 8],
    },
    wordWrap: {
      type: Boolean,
      default: false,
    },
    minimapEnabled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const UserPreference = mongoose.model("UserPreference", userPreferenceSchema);
