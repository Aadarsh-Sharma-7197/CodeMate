import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { inviteLimiter } from "../../middleware/rateLimiters.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspaceMember } from "../../middleware/workspaceAuth.js";
import * as invitationsController from "./invitations.controller.js";
import { acceptInvitationSchema, createInvitationSchema } from "./invitations.schema.js";

export const workspaceInvitationsRouter = Router({ mergeParams: true });
workspaceInvitationsRouter.use(requireAuth);
workspaceInvitationsRouter.post(
  "/",
  requireWorkspaceMember(["OWNER"]),
  inviteLimiter,
  validate(createInvitationSchema),
  invitationsController.create
);
workspaceInvitationsRouter.get(
  "/",
  requireWorkspaceMember(["OWNER"]),
  invitationsController.list
);
workspaceInvitationsRouter.delete(
  "/:inviteId",
  requireWorkspaceMember(["OWNER"]),
  invitationsController.revoke
);

export const publicInvitationsRouter = Router();
publicInvitationsRouter.get("/:token", invitationsController.preview);
publicInvitationsRouter.post(
  "/:token/accept",
  inviteLimiter,
  validate(acceptInvitationSchema),
  invitationsController.accept
);
