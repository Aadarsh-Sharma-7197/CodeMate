import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as filesController from "./files.controller.js";
import { createFileSchema, openLanguageFileSchema, updateFileSchema } from "./files.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]), filesController.list);
router.post("/", requireWorkspaceMember(["OWNER", "EDITOR"]), validate(createFileSchema), filesController.create);
router.post("/language", requireWorkspaceMember(), validate(openLanguageFileSchema), filesController.openLanguage);
router.patch("/:fileId", requireWorkspaceMember(["OWNER", "EDITOR"]), validate(updateFileSchema), filesController.update);
router.delete("/:fileId", requireWorkspaceMember(["OWNER", "EDITOR"]), filesController.remove);
router.get("/:fileId/content", requireWorkspaceMember(["OWNER", "EDITOR", "VIEWER"]), filesController.getContent);

export default router;
