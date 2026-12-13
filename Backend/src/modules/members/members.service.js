import mongoose from "mongoose";
import { User, WorkspaceMember } from "../../database/models/index.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../errors/AppError.js";
import { recordAuditEvent } from "../../services/auditService.js";

export async function listMembers(workspaceId) {
  const memberships = await WorkspaceMember.find({ workspaceId }).sort({ joinedAt: 1 }).lean();
  const userIds = memberships.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds } }).lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return memberships
    .map((m) => {
      const user = userMap.get(m.userId.toString());
      if (!user) return null;
      return {
        id: m._id.toString(),
        userId: user._id.toString(),
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl || null,
        isGuest: Boolean(user.isGuest),
        role: m.role,
        joinedAt: m.joinedAt,
      };
    })
    .filter(Boolean);
}

export async function updateMemberRole(workspaceId, memberId, role, actorId) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new BadRequestError("Invalid member ID");
  }

  const member = await WorkspaceMember.findOne({ _id: memberId, workspaceId });
  if (!member) {
    throw new NotFoundError("Workspace member not found");
  }
  if (member.role === "OWNER") {
    throw new ForbiddenError("Cannot change the role of the workspace owner");
  }

  const previousRole = member.role;
  member.role = role;
  await member.save();

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "MEMBER_ROLE_CHANGED",
    targetType: "WORKSPACE_MEMBER",
    targetId: memberId,
    metadata: { userId: member.userId.toString(), previousRole, newRole: role },
  });

  return {
    id: member._id.toString(),
    userId: member.userId.toString(),
    role: member.role,
  };
}

export async function removeMember(workspaceId, memberId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new BadRequestError("Invalid member ID");
  }

  const member = await WorkspaceMember.findOne({ _id: memberId, workspaceId });
  if (!member) {
    throw new NotFoundError("Workspace member not found");
  }
  if (member.role === "OWNER") {
    throw new ForbiddenError("Cannot remove the workspace owner");
  }

  await WorkspaceMember.findByIdAndDelete(member._id);

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "MEMBER_REMOVED",
    targetType: "WORKSPACE_MEMBER",
    targetId: memberId,
    metadata: { removedUserId: member.userId.toString() },
  });

  return member.userId.toString();
}

export async function leaveWorkspace(workspaceId, membership) {
  if (membership.role === "OWNER") {
    throw new ForbiddenError("Workspace owner cannot leave without deleting or transferring ownership");
  }

  await WorkspaceMember.findByIdAndDelete(membership.id);

  await recordAuditEvent({
    workspaceId,
    actorId: membership.userId,
    action: "MEMBER_LEFT",
    targetType: "WORKSPACE_MEMBER",
    targetId: membership.id,
  });
}
