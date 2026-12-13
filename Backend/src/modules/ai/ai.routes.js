import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimiters.js";
import { validate } from "../../middleware/validate.js";
import * as aiController from "./ai.controller.js";
import { aiCompleteSchema, aiStreamSchema, resolveProposalSchema } from "./ai.validation.js";

const router = Router();

router.use(requireAuth);

router.post("/stream", aiLimiter, validate(aiStreamSchema), aiController.stream);
router.post("/complete", aiLimiter, validate(aiCompleteSchema), aiController.complete);
router.post("/proposals/:proposalId/resolve", validate(resolveProposalSchema), aiController.resolveProposal);
router.get("/conversations", aiController.listConversations);
router.get("/conversations/:id", aiController.getConversation);
router.delete("/conversations/:id", aiController.deleteConversation);
router.get("/usage", aiController.getUsage);

export default router;
