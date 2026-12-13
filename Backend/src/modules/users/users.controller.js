import * as usersService from "./users.service.js";

export async function getMe(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}

export async function updateMe(req, res, next) {
  try {
    const user = await usersService.updateProfile(req.user.id, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function getPreferences(req, res, next) {
  try {
    const preferences = await usersService.getPreferences(req.user.id);
    res.status(200).json({ success: true, data: { preferences } });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(req, res, next) {
  try {
    const preferences = await usersService.updatePreferences(req.user.id, req.body);
    res.status(200).json({ success: true, data: { preferences } });
  } catch (err) {
    next(err);
  }
}
