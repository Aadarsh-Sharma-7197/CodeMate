import * as Y from "yjs";
import { WorkspaceFile } from "../../database/models/index.js";
import { toUint8Array } from "../../utils/binary.js";

export function encodeInitialDocument(content) {
  const ydoc = new Y.Doc();
  ydoc.getText("monaco").insert(0, content);
  const update = Buffer.from(Y.encodeStateAsUpdate(ydoc));
  ydoc.destroy();
  return update;
}

export async function applyDocumentBase(ydoc, fileId, snapshot) {
  // The initial update is stored with the file so its original Yjs IDs are
  // available as soon as the file becomes visible, even on another server.
  const blob = snapshot?.snapshotBlob ?? (
    await WorkspaceFile.findById(fileId).select("initialDocumentUpdate").lean()
  )?.initialDocumentUpdate;
  const bytes = toUint8Array(blob);
  if (bytes?.length) Y.applyUpdate(ydoc, bytes, "persistence");
}
