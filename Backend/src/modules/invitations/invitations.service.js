import mongoose from "mongoose";
import {
  User,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
} from "../../database/models/index.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../errors/AppError.js";
import { recordAuditEvent } from "../../services/auditService.js";
import { generateRandomToken, sha256 } from "../../utils/crypto.js";
import { createSessionForUser, formatUser } from "../auth/auth.service.js";

function formatInvitation(inv, rawToken = null) {
  return {
    id: inv._id.toString(),
    workspaceId: inv.workspaceId.toString(),
    role: inv.role,
    allowGuest: Boolean(inv.allowGuest),
    maxUses: inv.maxUses,
    useCount: inv.useCount,
    expiresAt: inv.expiresAt,
    revokedAt: inv.revokedAt,
    createdAt: inv.createdAt,
    ...(rawToken ? { token: rawToken } : {}),
  };
}

function assertInvitationValid(inv) {
  if (!inv) {
    throw new NotFoundError("Invitation not found");
  }
  if (inv.revokedAt) {
    throw new BadRequestError("This invitation has been revoked", null, "INVITE_REVOKED");
  }
  if (inv.expiresAt && inv.expiresAt.getTime() <= Date.now()) {
    throw new BadRequestError("This invitation has expired", null, "INVITE_EXPIRED");
  }
  if (inv.maxUses !== null && inv.useCount >= inv.maxUses) {
    throw new BadRequestError("This invitation has reached its maximum uses", null, "INVITE_EXHAUSTED");
  }
}

export async function createInvitation(workspaceId, actorId, input) {
  const rawToken = generateRandomToken(24);
  const tokenHash = sha256(rawToken);
  const expiresAt = input.expiresInHours
    ? new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000)
    : null;

  const invitation = await WorkspaceInvitation.create({
    workspaceId,
    createdById: actorId,
    tokenHash,
    role: input.role,
    allowGuest: Boolean(input.allowGuest),
    maxUses: input.maxUses ?? null,
    expiresAt,
  });

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "INVITATION_CREATED",
    targetType: "WORKSPACE_INVITATION",
    targetId: invitation._id.toString(),
    metadata: { role: input.role, allowGuest: Boolean(input.allowGuest) },
  });

  return formatInvitation(invitation, rawToken);
}

export async function listInvitations(workspaceId) {
  const invitations = await WorkspaceInvitation.find({ workspaceId })
    .sort({ createdAt: -1 })
    .lean();
  return invitations.map((inv) => formatInvitation(inv));
}

export async function revokeInvitation(workspaceId, inviteId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(inviteId)) {
    throw new BadRequestError("Invalid invitation ID");
  }

  const invitation = await WorkspaceInvitation.findOneAndUpdate(
    { _id: inviteId, workspaceId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );

  if (!invitation) {
    throw new NotFoundError("Active invitation not found");
  }

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "INVITATION_REVOKED",
    targetType: "WORKSPACE_INVITATION",
    targetId: inviteId,
  });

  return formatInvitation(invitation);
}

export async function getInvitationPreview(rawToken) {
  const tokenHash = sha256(rawToken);
  const invitation = await WorkspaceInvitation.findOne({ tokenHash }).lean();
  assertInvitationValid(invitation);

  const workspace = await Workspace.findById(invitation.workspaceId).lean();
  if (!workspace) {
    throw new NotFoundError("Workspace not found");
  }

  return {
    workspaceId: workspace._id.toString(),
    workspaceName: workspace.name,
    defaultLanguage: workspace.defaultLanguage,
    mode: workspace.mode,
    role: invitation.role,
    allowGuest: Boolean(invitation.allowGuest),
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptInvitation(rawToken, currentUser, { guestName } = {}, meta = {}) {
  const tokenHash = sha256(rawToken);
  const invitation = await WorkspaceInvitation.findOne({ tokenHash });
  assertInvitationValid(invitation);

  const workspace = await Workspace.findById(invitation.workspaceId).lean();
  if (!workspace) {
    throw new NotFoundError("Workspace not found");
  }

  let activeUser = currentUser;
  let guestToken = null;

  if (!activeUser) {
    if (!invitation.allowGuest) {
      throw new UnauthorizedError("Please sign in to accept this invitation");
    }
    const cleanName = (guestName || "Guest").trim().slice(0, 30);
    const suffix = generateRandomToken(4);
    const guestUser = await User.create({
      username: `guest_${suffix}`,
      displayName: `${cleanName} (Guest)`,
      isGuest: true,
    });
    guestToken = await createSessionForUser(guestUser, meta);
    activeUser = formatUser(guestUser);
  }

  const existingMember = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId: activeUser.id,
  }).lean();

  if (!existingMember) {
    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: activeUser.id,
      role: invitation.role,
    });

    await WorkspaceInvitation.findByIdAndUpdate(invitation._id, {
      $inc: { useCount: 1 },
    });

    await recordAuditEvent({
      workspaceId: workspace._id,
      actorId: activeUser.id,
      action: "INVITATION_ACCEPTED",
      targetType: "WORKSPACE_INVITATION",
      targetId: invitation._id.toString(),
      metadata: { role: invitation.role, isGuest: activeUser.isGuest },
    });
  }

  return {
    workspaceId: workspace._id.toString(),
    role: existingMember ? existingMember.role : invitation.role,
    user: activeUser,
    guestToken,
  };
}
