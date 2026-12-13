import { User, UserPreference } from "../../database/models/index.js";
import { NotFoundError } from "../../errors/AppError.js";
import { formatUser } from "../auth/auth.service.js";

export async function updateProfile(userId, updates) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!user) throw new NotFoundError("User not found");
  return formatUser(user);
}

export async function getPreferences(userId) {
  let prefs = await UserPreference.findOne({ userId }).lean();
  if (!prefs) {
    prefs = (await UserPreference.create({ userId })).toObject();
  }
  return {
    theme: prefs.theme,
    fontSize: prefs.fontSize,
    tabSize: prefs.tabSize,
    wordWrap: prefs.wordWrap,
    minimapEnabled: prefs.minimapEnabled,
  };
}

export async function updatePreferences(userId, updates) {
  const prefs = await UserPreference.findOneAndUpdate(
    { userId },
    { $set: updates },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  return {
    theme: prefs.theme,
    fontSize: prefs.fontSize,
    tabSize: prefs.tabSize,
    wordWrap: prefs.wordWrap,
    minimapEnabled: prefs.minimapEnabled,
  };
}
