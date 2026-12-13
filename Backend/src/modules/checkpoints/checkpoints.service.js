import mongoose from "mongoose";
import * as Y from "yjs";
import { Checkpoint, User, WorkspaceFile } from "../../database/models/index.js";
import { BadRequestError, NotFoundError } from "../../errors/AppError.js";
import { recordAuditEvent } from "../../services/auditService.js";
import { getDocManager } from "../collaboration/docManager.js";
import { reconstructFileText } from "../files/files.service.js";
import { emitToDocument, emitToWorkspace } from "../../sockets/socketServer.js";

function formatCheckpoint(cp, userMap = new Map()) {
  const creator = cp.createdById ? userMap.get(cp.createdById.toString()) : null;
  return {
    id: cp._id.toString(),
    workspaceId: cp.workspaceId.toString(),
    fileId: cp.fileId.toString(),
    name: cp.name,
    textPreview: cp.textPreview,
    createdBy: creator
      ? {
          id: creator._id.toString(),
          username: creator.username,
          displayName: creator.displayName,
        }
      : null,
    createdAt: cp.createdAt,
  };
}

export async function createCheckpoint(workspaceId, userId, { fileId, name }) {
  if (!mongoose.Types.ObjectId.isValid(fileId)) {
    throw new BadRequestError("Invalid file ID");
  }

  const file = await WorkspaceFile.findOne({
    _id: fileId,
    workspaceId,
    type: "FILE",
    isDeleted: false,
  }).lean();

  if (!file) {
    throw new NotFoundError("File not found");
  }

  const docManager = getDocManager();
  const live = docManager.getLoadedDoc(fileId);
  let snapshotBlob;
  let textPreview;

  if (live) {
    snapshotBlob = Buffer.from(Y.encodeStateAsUpdate(live.ydoc));
    textPreview = live.ydoc.getText("monaco").toString();
  } else {
    textPreview = await reconstructFileText(fileId);
    const tempDoc = new Y.Doc();
    tempDoc.getText("monaco").insert(0, textPreview);
    snapshotBlob = Buffer.from(Y.encodeStateAsUpdate(tempDoc));
    tempDoc.destroy();
  }

  const cp = await Checkpoint.create({
    workspaceId,
    fileId,
    createdById: userId,
    name,
    snapshotBlob,
    textPreview,
  });

  const user = await User.findById(userId).lean();
  const userMap = user ? new Map([[user._id.toString(), user]]) : new Map();
  return formatCheckpoint(cp, userMap);
}

export async function listCheckpoints(workspaceId, fileId = null) {
  const query = { workspaceId };
  if (fileId) {
    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      throw new BadRequestError("Invalid file ID");
    }
    query.fileId = fileId;
  }

  const checkpoints = await Checkpoint.find(query).sort({ createdAt: -1 }).limit(50).lean();
  const userIds = checkpoints.map((c) => c.createdById).filter(Boolean);
  const users = await User.find({ _id: { $in: userIds } }).lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return checkpoints.map((cp) => formatCheckpoint(cp, userMap));
}

export async function getCheckpointDetail(workspaceId, checkpointId) {
  if (!mongoose.Types.ObjectId.isValid(checkpointId)) {
    throw new BadRequestError("Invalid checkpoint ID");
  }

  const cp = await Checkpoint.findOne({ _id: checkpointId, workspaceId }).lean();
  if (!cp) {
    throw new NotFoundError("Checkpoint not found");
  }

  const currentText = await reconstructFileText(cp.fileId.toString(), getDocManager());
  const user = cp.createdById ? await User.findById(cp.createdById).lean() : null;
  const userMap = user ? new Map([[user._id.toString(), user]]) : new Map();

  return {
    ...formatCheckpoint(cp, userMap),
    currentText,
  };
}

export async function restoreCheckpoint(workspaceId, checkpointId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(checkpointId)) {
    throw new BadRequestError("Invalid checkpoint ID");
  }

  const cp = await Checkpoint.findOne({ _id: checkpointId, workspaceId }).lean();
  if (!cp) {
    throw new NotFoundError("Checkpoint not found");
  }

  const fileId = cp.fileId.toString();
  const file = await WorkspaceFile.findOne({
    _id: fileId,
    workspaceId,
    isDeleted: false,
  }).lean();

  if (!file) {
    throw new NotFoundError("Target file no longer exists");
  }

  // Preserve current state as a safety checkpoint before restoring
  await createCheckpoint(workspaceId, actorId, {
    fileId,
    name: `Auto-backup before restoring "${cp.name}"`,
  });

  const docManager = getDocManager();
  const entry = await docManager.getOrLoadDoc(fileId);
  const yText = entry.ydoc.getText("monaco");

  // Capture incremental update produced by replacing text inside a Yjs transaction
  let producedUpdate = null;
  const captureUpdate = (update, origin) => {
    if (origin === "checkpoint-restore") {
      producedUpdate = update;
    }
  };
  entry.ydoc.on("update", captureUpdate);
  try {
    entry.ydoc.transact(() => {
      yText.delete(0, yText.length);
      if (cp.textPreview) {
        yText.insert(0, cp.textPreview);
      }
    }, "checkpoint-restore");
  } finally {
    entry.ydoc.off("update", captureUpdate);
  }

  if (producedUpdate) {
    emitToDocument(fileId, "doc:sync-update", {
      fileId,
      update: Buffer.from(producedUpdate),
    });
  }

  await docManager.flushDocument(fileId);

  await recordAuditEvent({
    workspaceId,
    actorId,
    action: "CHECKPOINT_RESTORED",
    targetType: "CHECKPOINT",
    targetId: checkpointId,
    metadata: { fileId, checkpointName: cp.name },
  });

  emitToWorkspace(workspaceId, "checkpoint:restored", {
    workspaceId,
    fileId,
    checkpointId,
    checkpointName: cp.name,
  });

  return { fileId, checkpointId, restoredName: cp.name };
}
