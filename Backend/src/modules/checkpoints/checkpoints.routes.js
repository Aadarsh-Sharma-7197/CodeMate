import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as checkpointsController from "./checkpoints.controller.js";
import { createCheckpointSchema } from "./checkpoints.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.post(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR"]),
  validate(createCheckpointSchema),
  checkpointsController.create
);
router.get(
  "/",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  checkpointsController.list
);
router.get(
  "/:checkpointId",
  requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]),
  checkpointsController.getById
);
router.post(
  "/:checkpointId/restore",
  requireWorkspaceMember(["OWNER", "EDITOR"]),
  checkpointsController.restore
);

export default router;
