import {
  Workspace,
  WorkspaceFile,
  WorkspaceMember,
} from "../../database/models/index.js";
import { recordAuditEvent } from "../../services/auditService.js";
import { EXECUTABLE_LANGUAGES, getStarterFileForLanguage } from "../../utils/languages.js";
import { createFile } from "../files/files.service.js";
import { cacheDel } from "../../infrastructure/redis/cache.js";
import { REDIS_KEYS } from "../../infrastructure/redis/keys.js";

function formatWorkspace(ws, role = null, includeInterviewerNotes = false) {
  const result = {
    id: ws._id.toString(),
    name: ws.name,
    description: ws.description || "",
    ownerId: ws.ownerId.toString(),
    defaultLanguage: ws.defaultLanguage,
    visibility: ws.visibility,
    mode: ws.mode,
    problemStatement: ws.problemStatement || "",
    editingLocked: Boolean(ws.editingLocked),
    aiPolicy: ws.aiPolicy || "ENABLED",
    sessionEndsAt: ws.sessionEndsAt || null,
    lastAccessedAt: ws.lastAccessedAt,
    createdAt: ws.createdAt,
    updatedAt: ws.updatedAt,
    ...(role ? { role } : {}),
  };

  if (includeInterviewerNotes) {
    result.interviewerNotes = ws.interviewerNotes || "";
  }

  return result;
}

export async function createWorkspace(userId, input) {
  const defaultProblem =
    input.mode === "INTERVIEW" && !input.problemStatement
      ? "## Two Sum\n\nGiven an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`."
      : input.problemStatement || "";

  const workspace = await Workspace.create({
    name: input.name,
    description: input.description || "",
    ownerId: userId,
    defaultLanguage: input.defaultLanguage || "javascript",
    visibility: input.visibility || "INVITE_ONLY",
    mode: input.mode || "STANDARD",
    problemStatement: defaultProblem,
    lastAccessedAt: new Date(),
  });

  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId,
    role: "OWNER",
  });

  const starter = getStarterFileForLanguage(workspace.defaultLanguage);
  await createFile(workspace._id, userId, {
    name: starter.name,
    type: "FILE",
    language: starter.language,
    initialContent: starter.starterCode,
  }, { starterLanguage: EXECUTABLE_LANGUAGES.includes(starter.language) ? starter.language : undefined });

  return formatWorkspace(workspace, "OWNER", true);
}

export async function listUserWorkspaces(userId) {
  const memberships = await WorkspaceMember.find({ userId })
    .sort({ lastOpenedAt: -1 })
    .lean();

  if (memberships.length === 0) return [];

  const workspaceIds = memberships.map((m) => m.workspaceId);
  const workspaces = await Workspace.find({ _id: { $in: workspaceIds } }).lean();
  const wsMap = new Map(workspaces.map((w) => [w._id.toString(), w]));

  const memberCounts = await WorkspaceMember.aggregate([
    { $match: { workspaceId: { $in: workspaceIds } } },
    { $group: { _id: "$workspaceId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(memberCounts.map((c) => [c._id.toString(), c.count]));

  return memberships
    .map((m) => {
      const ws = wsMap.get(m.workspaceId.toString());
      if (!ws) return null;
      return {
        ...formatWorkspace(ws, m.role, m.role === "OWNER"),
        lastOpenedAt: m.lastOpenedAt,
        memberCount: countMap.get(ws._id.toString()) || 1,
      };
    })
    .filter(Boolean);
}

export async function getWorkspaceDetails(workspace, membership) {
  await Promise.all([
    Workspace.findByIdAndUpdate(workspace.id, { lastAccessedAt: new Date() }),
    WorkspaceMember.findByIdAndUpdate(membership.id, { lastOpenedAt: new Date() }),
  ]);

  return formatWorkspace(
    { ...workspace, _id: workspace.id },
    membership.role,
    membership.role === "OWNER"
  );
}

export async function updateWorkspace(workspaceId, actorId, updates) {
  const payload = { ...updates };
  if (payload.sessionEndsAt !== undefined) {
    payload.sessionEndsAt = payload.sessionEndsAt ? new Date(payload.sessionEndsAt) : null;
  }

  const ws = await Workspace.findByIdAndUpdate(
    workspaceId,
    { $set: payload },
    { new: true, runValidators: true }
  );

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "WORKSPACE_UPDATED",
    targetType: "WORKSPACE",
    targetId: workspaceId,
    metadata: { fields: Object.keys(updates) },
  });

  await cacheDel(REDIS_KEYS.cacheWorkspace(workspaceId));
  return formatWorkspace(ws, "OWNER", true);
}

export async function deleteWorkspace(workspaceId, actorId) {
  await recordAuditEvent({
    workspaceId: null,
    actorId,
    action: "WORKSPACE_DELETED",
    targetType: "WORKSPACE",
    targetId: workspaceId,
  });

  await Workspace.findByIdAndDelete(workspaceId);
  await Promise.all([
    WorkspaceMember.deleteMany({ workspaceId }),
    WorkspaceFile.deleteMany({ workspaceId }),
    cacheDel(REDIS_KEYS.cacheWorkspace(workspaceId), REDIS_KEYS.cacheFiles(workspaceId)),
  ]);
}
