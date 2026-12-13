import { ZipArchive } from "archiver";
import mongoose from "mongoose";
import * as Y from "yjs";
import {
  DocumentSnapshot,
  DocumentUpdate,
  WorkspaceFile,
} from "../../database/models/index.js";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../errors/AppError.js";
import { detectLanguageFromFilename, getStarterFileForLanguage } from "../../utils/languages.js";
import { applyDocumentBase, encodeInitialDocument } from "../collaboration/documentBase.js";
import { toUint8Array } from "../../utils/binary.js";
import { cacheDel, cacheGetJson, cacheSetJson } from "../../infrastructure/redis/cache.js";
import { REDIS_KEYS, REDIS_TTLS } from "../../infrastructure/redis/keys.js";

function formatFile(file) {
  return {
    id: file._id.toString(),
    workspaceId: file.workspaceId.toString(),
    parentId: file.parentId ? file.parentId.toString() : null,
    name: file.name,
    type: file.type,
    language: file.language || null,
    starterLanguage: file.starterLanguage || null,
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
  };
}

export async function reconstructFileText(fileId, activeDocManager = null) {
  if (activeDocManager) {
    const liveDoc = activeDocManager.getLoadedDoc(fileId.toString());
    if (liveDoc) {
      return liveDoc.ydoc.getText("monaco").toString();
    }
  }

  const snapshot = await DocumentSnapshot.findOne({ fileId }).sort({ version: -1 }).lean();
  const lastSeq = snapshot?.lastUpdateSeq || 0;
  const updates = await DocumentUpdate.find({ fileId, seq: { $gt: lastSeq } })
    .sort({ seq: 1 })
    .lean();

  const ydoc = new Y.Doc();
  await applyDocumentBase(ydoc, fileId, snapshot);
  for (const upd of updates) {
    const bytes = toUint8Array(upd.updateBlob);
    if (bytes && bytes.length > 0) {
      Y.applyUpdate(ydoc, bytes);
    }
  }
  const text = ydoc.getText("monaco").toString();
  ydoc.destroy();
  return text;
}

export async function listWorkspaceFiles(workspaceId) {
  const cacheKey = REDIS_KEYS.cacheFiles(workspaceId);
  const cached = await cacheGetJson(cacheKey);
  if (cached) return cached;

  const files = await WorkspaceFile.find({ workspaceId, isDeleted: false })
    .sort({ type: -1, name: 1 })
    .lean();
  const formatted = files.map(formatFile);
  await cacheSetJson(cacheKey, formatted, REDIS_TTLS.CACHE_FILES_SECONDS);
  return formatted;
}

export async function createFile(
  workspaceId, userId, input, { starterLanguage, seedAtomically = false } = {}
) {
  const parentId = input.parentId || null;
  if (parentId) {
    if (!mongoose.Types.ObjectId.isValid(parentId)) {
      throw new BadRequestError("Invalid parent folder ID");
    }
    const parent = await WorkspaceFile.findOne({
      _id: parentId,
      workspaceId,
      type: "FOLDER",
      isDeleted: false,
    }).lean();
    if (!parent) {
      throw new NotFoundError("Parent folder not found");
    }
  }

  const duplicate = await WorkspaceFile.findOne({
    workspaceId,
    parentId,
    name: input.name,
    isDeleted: false,
  }).lean();

  if (duplicate) {
    throw new ConflictError(`"${input.name}" already exists in this folder`);
  }

  const language =
    input.type === "FILE"
      ? input.language || detectLanguageFromFilename(input.name)
      : null;

  const initialUpdate = input.type === "FILE" && input.initialContent
    ? encodeInitialDocument(input.initialContent)
    : undefined;
  const file = await WorkspaceFile.create({
    workspaceId,
    parentId,
    name: input.name,
    type: input.type,
    language,
    createdById: userId,
    starterLanguage,
    initialDocumentUpdate: seedAtomically ? initialUpdate : undefined,
  });

  if (initialUpdate && !seedAtomically) {
    await DocumentSnapshot.create({
      fileId: file._id,
      snapshotBlob: initialUpdate,
      stateVector: Buffer.from(Y.encodeStateVectorFromUpdate(initialUpdate)),
      lastUpdateSeq: 0,
      version: 1,
    });
  }

  await cacheDel(REDIS_KEYS.cacheFiles(workspaceId));
  return formatFile(file);
}

export async function openLanguageFile(workspaceId, userId, language, canEdit) {
  const filter = { workspaceId, starterLanguage: language, isDeleted: false };
  const existing = await WorkspaceFile.findOne(filter).lean();
  if (existing) return { file: formatFile(existing), created: false };
  if (!canEdit) throw new ForbiddenError("You need edit access to create this language file");

  await WorkspaceFile.init();
  const starter = getStarterFileForLanguage(language);
  const dot = starter.name.lastIndexOf(".");
  const stem = starter.name.slice(0, dot);
  const extension = starter.name.slice(dot);

  for (let suffix = 1; ; suffix += 1) {
    const name = suffix === 1 ? starter.name : `${stem}-${suffix}${extension}`;
    try {
      const file = await createFile(
        workspaceId,
        userId,
        { name, type: "FILE", language, initialContent: starter.starterCode },
        { starterLanguage: language, seedAtomically: true }
      );
      return { file, created: true };
    } catch (err) {
      if (err.code !== 11000 && !(err instanceof ConflictError)) throw err;
      const winner = await WorkspaceFile.findOne(filter).lean();
      if (winner) return { file: formatFile(winner), created: false };
    }
  }
}

export async function updateFile(workspaceId, fileId, updates) {
  if (!mongoose.Types.ObjectId.isValid(fileId)) {
    throw new BadRequestError("Invalid file ID");
  }

  const file = await WorkspaceFile.findOne({ _id: fileId, workspaceId, isDeleted: false });
  if (!file) {
    throw new NotFoundError("File not found");
  }

  if (updates.name && updates.name !== file.name) {
    const duplicate = await WorkspaceFile.findOne({
      workspaceId,
      parentId: file.parentId,
      name: updates.name,
      isDeleted: false,
      _id: { $ne: file._id },
    }).lean();

    if (duplicate) {
      throw new ConflictError(`"${updates.name}" already exists in this folder`);
    }
    file.name = updates.name;
    if (file.type === "FILE" && !updates.language) {
      file.language = detectLanguageFromFilename(updates.name);
    }
  }

  if (updates.language && file.type === "FILE") {
    file.language = updates.language;
  }
  if (file.starterLanguage && file.starterLanguage !== file.language) {
    file.starterLanguage = undefined;
  }

  await file.save();
  await cacheDel(REDIS_KEYS.cacheFiles(workspaceId));
  return formatFile(file);
}

async function collectDescendantIds(workspaceId, rootId) {
  const all = await WorkspaceFile.find({ workspaceId, isDeleted: false })
    .select("_id parentId")
    .lean();

  const childrenMap = new Map();
  for (const item of all) {
    const pid = item.parentId ? item.parentId.toString() : null;
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(item._id.toString());
  }

  const ids = [rootId];
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift();
    const children = childrenMap.get(current) || [];
    for (const childId of children) {
      ids.push(childId);
      queue.push(childId);
    }
  }
  return ids;
}

export async function deleteFile(workspaceId, fileId) {
  if (!mongoose.Types.ObjectId.isValid(fileId)) {
    throw new BadRequestError("Invalid file ID");
  }

  const file = await WorkspaceFile.findOne({ _id: fileId, workspaceId, isDeleted: false }).lean();
  if (!file) {
    throw new NotFoundError("File not found");
  }

  const idsToDelete =
    file.type === "FOLDER" ? await collectDescendantIds(workspaceId, fileId) : [fileId];

  await WorkspaceFile.updateMany(
    { _id: { $in: idsToDelete }, workspaceId },
    { $set: { isDeleted: true } }
  );

  await cacheDel(REDIS_KEYS.cacheFiles(workspaceId));
  return idsToDelete;
}

export async function getFileContent(workspaceId, fileId, docManager = null) {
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

  const content = await reconstructFileText(file._id, docManager);
  return { file: formatFile(file), content };
}

export async function streamWorkspaceZip(workspaceId, workspaceName, res, docManager = null) {
  const files = await WorkspaceFile.find({ workspaceId, isDeleted: false }).lean();
  const byId = new Map(files.map((f) => [f._id.toString(), f]));

  const buildPath = (file) => {
    const parts = [file.name];
    let curr = file;
    const seen = new Set([curr._id.toString()]);
    while (curr.parentId) {
      const pid = curr.parentId.toString();
      if (seen.has(pid)) break;
      seen.add(pid);
      const parent = byId.get(pid);
      if (!parent) break;
      parts.unshift(parent.name);
      curr = parent;
    }
    return parts.join("/");
  };

  const safeZipName = workspaceName.replace(/[^a-zA-Z0-9_-]/g, "_") || "workspace";
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${safeZipName}.zip"`);

  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.pipe(res);

  for (const file of files) {
    if (file.type === "FILE") {
      const content = await reconstructFileText(file._id, docManager);
      archive.append(content, { name: buildPath(file) });
    }
  }

  await archive.finalize();
}
