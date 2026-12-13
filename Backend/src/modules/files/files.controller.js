import { getDocManager } from "../collaboration/docManager.js";
import { emitToWorkspace } from "../../sockets/socketServer.js";
import * as filesService from "./files.service.js";

export async function list(req, res, next) {
  try {
    const files = await filesService.listWorkspaceFiles(req.workspace.id);
    res.status(200).json({ success: true, data: { files } });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const file = await filesService.createFile(req.workspace.id, req.user.id, req.body);
    emitToWorkspace(req.workspace.id, "file:created", { file });
    res.status(201).json({ success: true, data: { file } });
  } catch (err) {
    next(err);
  }
}

export async function openLanguage(req, res, next) {
  try {
    const { role } = req.membership;
    const canEdit = role === "OWNER" || (role === "EDITOR" && !req.workspace.editingLocked);
    const { file, created } = await filesService.openLanguageFile(
      req.workspace.id, req.user.id, req.body.language, canEdit
    );
    if (created) emitToWorkspace(req.workspace.id, "file:created", { file });
    res.status(created ? 201 : 200).json({ success: true, data: { file } });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const file = await filesService.updateFile(req.workspace.id, req.params.fileId, req.body);
    emitToWorkspace(req.workspace.id, "file:updated", { file });
    res.status(200).json({ success: true, data: { file } });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const deletedIds = await filesService.deleteFile(req.workspace.id, req.params.fileId);
    const docManager = getDocManager();
    for (const id of deletedIds) {
      await docManager.evictDocument(id);
    }
    emitToWorkspace(req.workspace.id, "file:deleted", { fileIds: deletedIds });
    res.status(200).json({ success: true, data: { deletedIds } });
  } catch (err) {
    next(err);
  }
}

export async function getContent(req, res, next) {
  try {
    const result = await filesService.getFileContent(
      req.workspace.id,
      req.params.fileId,
      getDocManager()
    );
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function exportZip(req, res, next) {
  try {
    await filesService.streamWorkspaceZip(
      req.workspace.id,
      req.workspace.name,
      res,
      getDocManager()
    );
  } catch (err) {
    next(err);
  }
}
