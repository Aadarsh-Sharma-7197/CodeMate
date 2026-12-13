import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { executionLimiter } from "../../middleware/rateLimiters.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as executionController from "./execution.controller.js";
import { createExecutionSchema } from "./execution.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.post(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR"]),
  executionLimiter,
  validate(createExecutionSchema),
  executionController.create
);
router.get(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  executionController.list
);
router.get(
  "/:executionId",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  executionController.getById
);
router.post(
  "/:executionId/cancel",
  requireWorkspaceMember(["OWNER", "EDITOR"]),
  executionController.cancel
);

export default router;
