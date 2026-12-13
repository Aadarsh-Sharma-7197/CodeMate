import { Router } from "express";
import { requireAuth, requireRegisteredUser } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as workspacesController from "./workspaces.controller.js";
import { createWorkspaceSchema, updateWorkspaceSchema } from "./workspaces.schema.js";

const router = Router();

router.use(requireAuth);

router.post("/", requireRegisteredUser, validate(createWorkspaceSchema), workspacesController.create);
router.get("/", workspacesController.list);
router.get("/:workspaceId", requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]), workspacesController.getById);
router.patch("/:workspaceId", requireWorkspaceMember(["OWNER"]), validate(updateWorkspaceSchema), workspacesController.update);
router.delete("/:workspaceId", requireWorkspaceMember(["OWNER"]), workspacesController.remove);

export default router;
