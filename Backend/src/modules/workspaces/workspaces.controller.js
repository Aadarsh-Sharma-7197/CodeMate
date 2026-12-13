import { emitToWorkspace } from "../../sockets/socketServer.js";
import * as workspacesService from "./workspaces.service.js";

export async function create(req, res, next) {
  try {
    const workspace = await workspacesService.createWorkspace(req.user.id, req.body);
    res.status(201).json({ success: true, data: { workspace } });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const workspaces = await workspacesService.listUserWorkspaces(req.user.id);
    res.status(200).json({ success: true, data: { workspaces } });
  } catch (err) {
    next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const workspace = await workspacesService.getWorkspaceDetails(req.workspace, req.membership);
    res.status(200).json({ success: true, data: { workspace } });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const workspace = await workspacesService.updateWorkspace(req.workspace.id, req.user.id, req.body);
    emitToWorkspace(req.workspace.id, "workspace:updated", {
      workspaceId: workspace.id,
      editingLocked: workspace.editingLocked,
      aiPolicy: workspace.aiPolicy,
      sessionEndsAt: workspace.sessionEndsAt,
    });
    res.status(200).json({ success: true, data: { workspace } });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await workspacesService.deleteWorkspace(req.workspace.id, req.user.id);
    res.status(200).json({ success: true, message: "Workspace deleted" });
  } catch (err) {
    next(err);
  }
}
