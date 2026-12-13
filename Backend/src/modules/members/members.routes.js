import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as membersController from "./members.controller.js";
import { updateMemberSchema } from "./members.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]), membersController.list);
router.patch("/:memberId", requireWorkspaceMember(["OWNER"]), validate(updateMemberSchema), membersController.updateRole);
router.delete("/:memberId", requireWorkspaceMember(["OWNER"]), membersController.remove);
router.post("/leave", requireWorkspaceMember(["EDITOR", "VIEWER"]), membersController.leave);

export default router;
