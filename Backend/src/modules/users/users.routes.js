import { Router } from "express";
import { requireAuth, requireRegisteredUser } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as usersController from "./users.controller.js";
import { updatePreferencesSchema, updateProfileSchema } from "./users.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/me", usersController.getMe);
router.patch("/me", requireRegisteredUser, validate(updateProfileSchema), usersController.updateMe);
router.get("/me/preferences", usersController.getPreferences);
router.patch("/me/preferences", validate(updatePreferencesSchema), usersController.updatePreferences);

export default router;
