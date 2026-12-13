import mongoose from "mongoose";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import * as Y from "yjs";
import * as awarenessProtocol from "y-protocols/awareness";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Workspace, WorkspaceFile, WorkspaceMember } from "../database/models/index.js";
import { createRedisConnection } from "../infrastructure/redis/client.js";
import { getDocManager } from "../modules/collaboration/docManager.js";
import { WORKER_WS_EVENTS_CHANNEL } from "../modules/execution/execution.service.js";
import { enqueueCompactionJob } from "../queues/compaction.queue.js";
import {
  getWorkspacePresence,
  removePresence,
  setPresence,
  updatePresenceFile,
} from "../modules/presence/presence.service.js";
import { socketAuthMiddleware } from "./authMiddleware.js";

let ioInstance = null;

export function emitToWorkspace(workspaceId, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(`ws:${workspaceId}`).emit(event, payload);
}

export function emitToDocument(fileId, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(`doc:${fileId}`).emit(event, payload);
}

export function syncWorkspaceMemberAcrossInstances(workspaceId, userId, newRole) {
  if (!ioInstance) return;
  ioInstance.serverSideEmit("member-sync", { workspaceId, userId, newRole });
  _applyMemberSyncLocally(workspaceId, userId, newRole);
}

async function _applyMemberSyncLocally(workspaceId, userId, newRole) {
  if (!ioInstance) return;
  const sockets = await ioInstance.in(`ws:${workspaceId}`).fetchSockets();
  for (const sock of sockets) {
    if (sock.data.user?.id !== userId) continue;
    if (!newRole) {
      sock.leave(`ws:${workspaceId}`);
      sock.data.workspaces?.delete(workspaceId);
      await removePresence(workspaceId, sock.id).catch(() => {});
    } else if (sock.data.workspaces?.has(workspaceId)) {
      const current = sock.data.workspaces.get(workspaceId);
      sock.data.workspaces.set(workspaceId, { ...current, role: newRole });
    }
  }
}

export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
      methods: ["GET", "POST"],
    },
    maxHttpBufferSize: env.MAX_YJS_UPDATE_SIZE_BYTES * 2,
  });

  try {
    const pubClient = createRedisConnection("socketio-pub", { maxRetriesPerRequest: null });
    const subClient = createRedisConnection("socketio-sub", { maxRetriesPerRequest: null });
    io.adapter(createAdapter(pubClient, subClient));
    logger.info({ instanceId: env.INSTANCE_ID }, "Socket.IO Redis adapter attached");
  } catch (err) {
    logger.warn({ err: err.message }, "Socket.IO Redis adapter failed; running single-instance");
  }

  ioInstance = io;
  const docManager = getDocManager();

  docManager.setRemoteBroadcasters({
    onDocUpdate: (fileId, binary) => {
      io.to(`doc:${fileId}`).emit("doc:sync-update", { fileId, update: binary });
    },
    onAwarenessUpdate: (fileId, binary) => {
      io.to(`doc:${fileId}`).emit("doc:awareness-update", { fileId, update: binary });
    },
    onCompactionNeeded: (fileId) => enqueueCompactionJob(fileId),
  });

  // Forward worker-published workspace events (e.g., execution:completed) to local Socket.IO rooms
  try {
    const workerSub = createRedisConnection("worker-events-sub", { maxRetriesPerRequest: null });
    workerSub.subscribe(WORKER_WS_EVENTS_CHANNEL).catch(() => {});
    workerSub.on("message", (_ch, msg) => {
      try {
        const { workspaceId, event, payload } = JSON.parse(msg);
        io.to(`ws:${workspaceId}`).emit(event, payload);
      } catch {
        // Ignore malformed worker event
      }
    });
  } catch {
    // Non-fatal in single-instance fallback
  }

  io.on("member-sync", ({ workspaceId, userId, newRole }) => {
    _applyMemberSyncLocally(workspaceId, userId, newRole).catch(() => {});
  });

  io.use(socketAuthMiddleware);

  io.on("connection", (socket) => {
    const user = socket.data.user;
    socket.data.workspaces = new Map();
    socket.data.docs = new Map();

    socket.on("workspace:join", async ({ workspaceId, activeFileId = null } = {}, ack) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
          return ack?.({ ok: false, error: "INVALID_WORKSPACE_ID" });
        }

        const [workspace, membership] = await Promise.all([
          Workspace.findById(workspaceId).lean(),
          WorkspaceMember.findOne({ workspaceId, userId: user.id }).lean(),
        ]);

        if (!workspace || !membership) {
          return ack?.({ ok: false, error: "FORBIDDEN" });
        }

        socket.data.workspaces.set(workspaceId, {
          role: membership.role,
          editingLocked: Boolean(workspace.editingLocked),
        });
        await socket.join(`ws:${workspaceId}`);

        await setPresence(workspaceId, socket.id, {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          isGuest: user.isGuest,
          role: membership.role,
          activeFileId,
        });

        const membersOnline = await getWorkspacePresence(workspaceId);
        io.to(`ws:${workspaceId}`).emit("workspace:presence", {
          workspaceId,
          users: membersOnline,
        });

        ack?.({ ok: true, role: membership.role, users: membersOnline });
      } catch (err) {
        logger.error({ err, workspaceId }, "Error in workspace:join");
        ack?.({ ok: false, error: "INTERNAL_ERROR" });
      }
    });

    socket.on("workspace:active-file", async ({ workspaceId, fileId = null } = {}) => {
      if (!socket.data.workspaces.has(workspaceId)) return;
      await updatePresenceFile(workspaceId, socket.id, fileId).catch(() => {});
      const users = await getWorkspacePresence(workspaceId).catch(() => []);
      io.to(`ws:${workspaceId}`).emit("workspace:presence", { workspaceId, users });
    });

    socket.on("workspace:heartbeat", async ({ workspaceId } = {}) => {
      if (!socket.data.workspaces.has(workspaceId)) return;
      const wsInfo = socket.data.workspaces.get(workspaceId);
      await setPresence(workspaceId, socket.id, {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        isGuest: user.isGuest,
        role: wsInfo.role,
        activeFileId: null,
      }).catch(() => {});
    });

    socket.on("doc:join", async ({ workspaceId, fileId, stateVector = null } = {}, ack) => {
      try {
        if (
          !mongoose.Types.ObjectId.isValid(workspaceId) ||
          !mongoose.Types.ObjectId.isValid(fileId)
        ) {
          return ack?.({ ok: false, error: "INVALID_ID" });
        }

        let wsState = socket.data.workspaces.get(workspaceId);
        if (!wsState) {
          const [workspace, membership] = await Promise.all([
            Workspace.findById(workspaceId).lean(),
            WorkspaceMember.findOne({ workspaceId, userId: user.id }).lean(),
          ]);
          if (!workspace || !membership) {
            return ack?.({ ok: false, error: "FORBIDDEN" });
          }
          wsState = {
            role: membership.role,
            editingLocked: Boolean(workspace.editingLocked),
          };
          socket.data.workspaces.set(workspaceId, wsState);
        }

        const file = await WorkspaceFile.findOne({
          _id: fileId,
          workspaceId,
          type: "FILE",
          isDeleted: false,
        }).lean();

        if (!file) {
          return ack?.({ ok: false, error: "FILE_NOT_FOUND" });
        }

        const entry = await docManager.getOrLoadDoc(fileId);
        docManager.addClient(fileId, socket.id);
        socket.data.docs.set(fileId, workspaceId);
        await socket.join(`doc:${fileId}`);

        const initialState = stateVector
          ? Y.encodeStateAsUpdate(entry.ydoc, new Uint8Array(stateVector))
          : Y.encodeStateAsUpdate(entry.ydoc);
        const awarenessIds = Array.from(entry.awareness.getStates().keys());
        const initialAwareness =
          awarenessIds.length > 0
            ? awarenessProtocol.encodeAwarenessUpdate(entry.awareness, awarenessIds)
            : null;

        ack?.({
          ok: true,
          role: wsState.role,
          initialState: Buffer.from(initialState),
          initialAwareness: initialAwareness ? Buffer.from(initialAwareness) : null,
        });
      } catch (err) {
        logger.error({ err, workspaceId, fileId }, "Error in doc:join");
        ack?.({ ok: false, error: "INTERNAL_ERROR" });
      }
    });

    socket.on("doc:leave", async ({ fileId } = {}) => {
      if (!fileId || !socket.data.docs.has(fileId)) return;
      socket.data.docs.delete(fileId);
      await socket.leave(`doc:${fileId}`);
      const removedIds = docManager.removeClient(fileId, socket.id);
      if (removedIds.length > 0) {
        const entry = docManager.getLoadedDoc(fileId);
        if (entry) {
          const update = Buffer.from(
            awarenessProtocol.encodeAwarenessUpdate(entry.awareness, removedIds)
          );
          socket.to(`doc:${fileId}`).emit("doc:awareness-update", { fileId, update });
          docManager.publishAwarenessUpdate(fileId, update);
        }
      }
    });

    socket.on("doc:sync-update", async ({ fileId, update } = {}, ack) => {
      try {
        const workspaceId = socket.data.docs.get(fileId);
        if (!workspaceId) {
          return ack?.({ ok: false, error: "NOT_JOINED" });
        }

        const binary = new Uint8Array(update);
        if (binary.byteLength > env.MAX_YJS_UPDATE_SIZE_BYTES) {
          return ack?.({ ok: false, error: "UPDATE_TOO_LARGE" });
        }

        const membership = await WorkspaceMember.findOne({
          workspaceId,
          userId: user.id,
        }).lean();

        if (!membership || membership.role === "VIEWER") {
          return ack?.({ ok: false, error: "READ_ONLY" });
        }

        if (membership.role !== "OWNER") {
          const ws = await Workspace.findById(workspaceId).select("editingLocked").lean();
          if (ws?.editingLocked) {
            return ack?.({ ok: false, error: "EDITING_LOCKED" });
          }
        }

        const entry = docManager.getLoadedDoc(fileId);
        if (!entry) {
          return ack?.({ ok: false, error: "DOC_NOT_LOADED" });
        }

        if (entry.ydoc.getText("monaco").length > env.MAX_DOCUMENT_SIZE_BYTES) {
          return ack?.({ ok: false, error: "DOCUMENT_TOO_LARGE" });
        }

        Y.applyUpdate(entry.ydoc, binary, socket.id);

        const buf = Buffer.from(binary);
        socket.to(`doc:${fileId}`).emit("doc:sync-update", { fileId, update: buf });
        await docManager.publishDocUpdate(fileId, buf);

        ack?.({ ok: true });
      } catch (err) {
        logger.warn({ err, fileId }, "Invalid doc:sync-update");
        ack?.({ ok: false, error: "INVALID_UPDATE" });
      }
    });

    socket.on("doc:awareness-update", ({ fileId, update, clientId } = {}) => {
      if (!fileId || !socket.data.docs.has(fileId)) return;
      const entry = docManager.getLoadedDoc(fileId);
      if (!entry) return;

      try {
        const binary = new Uint8Array(update);
        if (binary.byteLength > 16 * 1024) return;

        if (typeof clientId === "number") {
          docManager.trackAwarenessClientIds(fileId, socket.id, [clientId]);
        }
        awarenessProtocol.applyAwarenessUpdate(entry.awareness, binary, socket.id);

        const buf = Buffer.from(binary);
        socket.to(`doc:${fileId}`).emit("doc:awareness-update", { fileId, update: buf });
        docManager.publishAwarenessUpdate(fileId, buf);
      } catch {
        // Ignore malformed awareness frames
      }
    });

    socket.on("chat:typing", ({ workspaceId, isTyping } = {}) => {
      if (!socket.data.workspaces.has(workspaceId)) return;
      socket.to(`ws:${workspaceId}`).emit("chat:typing", {
        workspaceId,
        userId: user.id,
        displayName: user.displayName,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on("disconnect", async () => {
      for (const [fileId] of socket.data.docs.entries()) {
        const removedIds = docManager.removeClient(fileId, socket.id);
        if (removedIds.length > 0) {
          const entry = docManager.getLoadedDoc(fileId);
          if (entry) {
            const update = Buffer.from(
              awarenessProtocol.encodeAwarenessUpdate(entry.awareness, removedIds)
            );
            socket.to(`doc:${fileId}`).emit("doc:awareness-update", { fileId, update });
            docManager.publishAwarenessUpdate(fileId, update);
          }
        }
      }

      for (const [workspaceId] of socket.data.workspaces.entries()) {
        await removePresence(workspaceId, socket.id).catch(() => {});
        const users = await getWorkspacePresence(workspaceId).catch(() => []);
        io.to(`ws:${workspaceId}`).emit("workspace:presence", { workspaceId, users });
      }
    });
  });

  return io;
}
