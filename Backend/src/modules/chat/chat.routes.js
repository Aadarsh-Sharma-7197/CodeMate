import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { chatLimiter } from "../../middleware/rateLimiters.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as chatController from "./chat.controller.js";
import { createMessageSchema } from "./chat.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  chatController.list
);
router.post(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  chatLimiter,
  validate(createMessageSchema),
  chatController.create
);

export default router;
