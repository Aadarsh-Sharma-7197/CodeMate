import crypto from "crypto";
import * as Y from "yjs";
import * as awarenessProtocol from "y-protocols/awareness";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import {
  DocumentSnapshot,
  DocumentUpdate,
  WorkspaceFile,
} from "../../database/models/index.js";
import { getRedisClient } from "../../infrastructure/redis/client.js";
import { REDIS_KEYS, REDIS_TTLS } from "../../infrastructure/redis/keys.js";
import { RedisPubSub } from "../../infrastructure/redis/pubsub.js";
import { toUint8Array } from "../../utils/binary.js";

const FLUSH_DEBOUNCE_MS = 350;
const FLUSH_BATCH_THRESHOLD = 20;
const COMPACTION_THRESHOLD = 50;

export class DocManager {
  constructor() {
    this.docs = new Map();
    this.loadingPromises = new Map();
    this.pubsub = null;
    this.onRemoteSyncBroadcast = null;
    this.onRemoteAwarenessBroadcast = null;
    this.onCompactionNeeded = null;
  }

  setRemoteBroadcasters({ onDocUpdate, onAwarenessUpdate, onCompactionNeeded }) {
    this.onRemoteSyncBroadcast = onDocUpdate;
    this.onRemoteAwarenessBroadcast = onAwarenessUpdate;
    this.onCompactionNeeded = onCompactionNeeded;
  }

  _ensurePubSub() {
    if (!this.pubsub) {
      this.pubsub = new RedisPubSub("collab");
    }
    return this.pubsub;
  }

  getLoadedDoc(fileId) {
    return this.docs.get(String(fileId)) || null;
  }

  getStats() {
    return {
      activeDocuments: this.docs.size,
    };
  }

  async getOrLoadDoc(fileId) {
    const key = String(fileId);
    if (this.docs.has(key)) {
      const existing = this.docs.get(key);
      existing.lastActivityAt = Date.now();
      if (existing.evictTimer) {
        clearTimeout(existing.evictTimer);
        existing.evictTimer = null;
      }
      return existing;
    }

    if (this.loadingPromises.has(key)) {
      return this.loadingPromises.get(key);
    }

    const loadPromise = this._evictIfOverCapacity()
      .then(() => this._loadFromDatabase(key))
      .finally(() => {
        this.loadingPromises.delete(key);
      });
    this.loadingPromises.set(key, loadPromise);
    return loadPromise;
  }

  async _evictIfOverCapacity() {
    if (this.docs.size < env.MAX_ACTIVE_DOCUMENTS) return;

    let oldestIdle = null;
    for (const entry of this.docs.values()) {
      if (entry.clients.size === 0) {
        if (!oldestIdle || entry.lastActivityAt < oldestIdle.lastActivityAt) {
          oldestIdle = entry;
        }
      }
    }
    if (oldestIdle) {
      await this.evictDocument(oldestIdle.fileId);
    }
  }

  async _loadFromDatabase(fileId) {
    const ydoc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(ydoc);
    awareness.setLocalState(null);

    const snapshot = await DocumentSnapshot.findOne({ fileId }).sort({ version: -1 }).lean();
    let lastSeq = snapshot?.lastUpdateSeq || 0;
    const snapshotVersion = snapshot?.version || 0;

    if (snapshot?.snapshotBlob) {
      const bytes = toUint8Array(snapshot.snapshotBlob);
      if (bytes && bytes.length > 0) {
        Y.applyUpdate(ydoc, bytes, "persistence");
      }
    }

    const updates = await DocumentUpdate.find({ fileId, seq: { $gt: lastSeq } })
      .sort({ seq: 1 })
      .lean();

    for (const upd of updates) {
      const bytes = toUint8Array(upd.updateBlob);
      if (bytes && bytes.length > 0) {
        Y.applyUpdate(ydoc, bytes, "persistence");
      }
      if (upd.seq > lastSeq) lastSeq = upd.seq;
    }

    const entry = {
      fileId,
      ydoc,
      awareness,
      clients: new Set(),
      socketClientIds: new Map(),
      lastSeq,
      snapshotVersion,
      updatesSinceSnapshot: updates.length,
      pendingUpdates: [],
      flushTimer: null,
      evictTimer: null,
      isFlushing: false,
      lastActivityAt: Date.now(),
      onUpdateHandler: null,
      docChannelHandler: null,
      awareChannelHandler: null,
    };

    entry.onUpdateHandler = (update, origin) => {
      if (origin === "persistence" || origin === "remote-instance") return;
      entry.lastActivityAt = Date.now();
      entry.pendingUpdates.push(Buffer.from(update));

      if (entry.pendingUpdates.length >= FLUSH_BATCH_THRESHOLD) {
        this.flushDocument(fileId).catch((err) =>
          logger.error({ err, fileId }, "Failed immediate Yjs flush")
        );
      } else if (!entry.flushTimer) {
        entry.flushTimer = setTimeout(() => {
          entry.flushTimer = null;
          this.flushDocument(fileId).catch((err) =>
            logger.error({ err, fileId }, "Failed debounced Yjs flush")
          );
        }, FLUSH_DEBOUNCE_MS);
      }
    };

    ydoc.on("update", entry.onUpdateHandler);

    // Subscribe to cross-instance Redis Pub/Sub for this document
    try {
      const pubsub = this._ensurePubSub();
      entry.docChannelHandler = (msgBuf) => {
        try {
          const parsed = JSON.parse(msgBuf.toString("utf8"));
          if (parsed.instanceId === env.INSTANCE_ID) return;
          const binary = Buffer.from(parsed.update, "base64");
          Y.applyUpdate(entry.ydoc, new Uint8Array(binary), "remote-instance");
          entry.lastActivityAt = Date.now();
          this.onRemoteSyncBroadcast?.(fileId, binary);
        } catch (err) {
          logger.warn({ err, fileId }, "Failed to apply remote instance Yjs update");
        }
      };

      entry.awareChannelHandler = (msgBuf) => {
        try {
          const parsed = JSON.parse(msgBuf.toString("utf8"));
          if (parsed.instanceId === env.INSTANCE_ID) return;
          const binary = Buffer.from(parsed.update, "base64");
          awarenessProtocol.applyAwarenessUpdate(
            entry.awareness,
            new Uint8Array(binary),
            "remote-instance"
          );
          this.onRemoteAwarenessBroadcast?.(fileId, binary);
        } catch {
          // Ignore malformed awareness broadcast
        }
      };

      await Promise.all([
        pubsub.subscribe(REDIS_KEYS.collabDocChannel(fileId), entry.docChannelHandler),
        pubsub.subscribe(REDIS_KEYS.collabAwarenessChannel(fileId), entry.awareChannelHandler),
      ]);
    } catch (err) {
      logger.warn({ err: err.message, fileId }, "Redis PubSub unavailable for doc; running single-instance mode");
    }

    this.docs.set(fileId, entry);
    return entry;
  }

  async publishDocUpdate(fileId, binary) {
    if (!this.pubsub) return;
    try {
      const payload = JSON.stringify({
        instanceId: env.INSTANCE_ID,
        update: Buffer.from(binary).toString("base64"),
      });
      await this.pubsub.publish(REDIS_KEYS.collabDocChannel(fileId), payload);
    } catch (err) {
      logger.warn({ err: err.message, fileId }, "Failed to publish Yjs update to Redis");
    }
  }

  async publishAwarenessUpdate(fileId, binary) {
    if (!this.pubsub) return;
    try {
      const payload = JSON.stringify({
        instanceId: env.INSTANCE_ID,
        update: Buffer.from(binary).toString("base64"),
      });
      await this.pubsub.publish(REDIS_KEYS.collabAwarenessChannel(fileId), payload);
    } catch {
      // Non-fatal ephemeral awareness publish error
    }
  }

  async flushDocument(fileId) {
    const entry = this.docs.get(fileId);
    if (!entry || entry.isFlushing || entry.pendingUpdates.length === 0) return;

    if (entry.flushTimer) {
      clearTimeout(entry.flushTimer);
      entry.flushTimer = null;
    }

    entry.isFlushing = true;
    try {
      const batch = entry.pendingUpdates.splice(0, entry.pendingUpdates.length);
      const updatedFile = await WorkspaceFile.findByIdAndUpdate(
        fileId,
        { $inc: { nextDocSeq: batch.length } },
        { returnDocument: "after", select: "nextDocSeq" }
      ).lean();

      if (!updatedFile) return;

      const endSeq = updatedFile.nextDocSeq;
      const startSeq = endSeq - batch.length + 1;

      const docsToInsert = batch.map((blob, index) => ({
        fileId,
        seq: startSeq + index,
        updateBlob: blob,
      }));

      await DocumentUpdate.insertMany(docsToInsert, { ordered: true });
      entry.lastSeq = endSeq;
      entry.updatesSinceSnapshot += docsToInsert.length;

      if (entry.updatesSinceSnapshot >= COMPACTION_THRESHOLD) {
        entry.updatesSinceSnapshot = 0;
        if (this.onCompactionNeeded) {
          this.onCompactionNeeded(fileId).catch((err) =>
            logger.warn({ err, fileId }, "Failed to enqueue background compaction")
          );
        } else {
          await this.compactDocumentSafe(fileId);
        }
      }
    } finally {
      entry.isFlushing = false;
      if (entry.pendingUpdates.length > 0) {
        await this.flushDocument(fileId);
      }
    }
  }

  async compactDocumentSafe(fileId) {
    const redis = getRedisClient();
    const lockKey = REDIS_KEYS.compactionLock(fileId);
    const lockToken = `${env.INSTANCE_ID}:${crypto.randomBytes(8).toString("hex")}`;

    let acquired = false;
    try {
      const res = await redis.set(
        lockKey,
        lockToken,
        "PX",
        REDIS_TTLS.COMPACTION_LOCK_MS,
        "NX"
      );
      acquired = res === "OK";
    } catch {
      // Fallback if Redis is unavailable in single-instance mode
      acquired = true;
    }

    if (!acquired) return false;

    try {
      const prevSnapshot = await DocumentSnapshot.findOne({ fileId })
        .sort({ version: -1 })
        .lean();
      const prevSeq = prevSnapshot?.lastUpdateSeq || 0;
      const prevVersion = prevSnapshot?.version || 0;

      const updates = await DocumentUpdate.find({ fileId, seq: { $gt: prevSeq } })
        .sort({ seq: 1 })
        .lean();

      if (updates.length === 0) return false;

      const ydoc = new Y.Doc();
      if (prevSnapshot?.snapshotBlob) {
        const bytes = toUint8Array(prevSnapshot.snapshotBlob);
        if (bytes && bytes.length > 0) Y.applyUpdate(ydoc, bytes);
      }
      for (const upd of updates) {
        const bytes = toUint8Array(upd.updateBlob);
        if (bytes && bytes.length > 0) Y.applyUpdate(ydoc, bytes);
      }

      const compactedSeq = updates[updates.length - 1].seq;
      const snapshotBlob = Buffer.from(Y.encodeStateAsUpdate(ydoc));
      const stateVector = Buffer.from(Y.encodeStateVector(ydoc));
      ydoc.destroy();

      // Verify lock ownership before writing
      try {
        const currentOwner = await redis.get(lockKey);
        if (currentOwner && currentOwner !== lockToken) {
          return false;
        }
      } catch {
        // Ignore Redis check error if running without Redis
      }

      await DocumentSnapshot.create({
        fileId,
        snapshotBlob,
        stateVector,
        lastUpdateSeq: compactedSeq,
        version: prevVersion + 1,
      });

      await DocumentUpdate.deleteMany({
        fileId,
        seq: { $lte: compactedSeq },
      });

      return true;
    } finally {
      try {
        const currentOwner = await redis.get(lockKey);
        if (currentOwner === lockToken) {
          await redis.del(lockKey);
        }
      } catch {
        // Ignore unlock error
      }
    }
  }

  addClient(fileId, socketId) {
    const entry = this.docs.get(fileId);
    if (!entry) return;
    entry.lastActivityAt = Date.now();
    if (entry.evictTimer) {
      clearTimeout(entry.evictTimer);
      entry.evictTimer = null;
    }
    entry.clients.add(socketId);
    if (!entry.socketClientIds.has(socketId)) {
      entry.socketClientIds.set(socketId, new Set());
    }
  }

  trackAwarenessClientIds(fileId, socketId, addedIds = []) {
    const entry = this.docs.get(fileId);
    if (!entry) return;
    if (!entry.socketClientIds.has(socketId)) {
      entry.socketClientIds.set(socketId, new Set());
    }
    const set = entry.socketClientIds.get(socketId);
    for (const id of addedIds) {
      set.add(id);
    }
  }

  removeClient(fileId, socketId) {
    const entry = this.docs.get(fileId);
    if (!entry) return [];

    entry.clients.delete(socketId);
    const clientIds = Array.from(entry.socketClientIds.get(socketId) || []);
    entry.socketClientIds.delete(socketId);

    if (clientIds.length > 0) {
      awarenessProtocol.removeAwarenessStates(entry.awareness, clientIds, "disconnect");
    }

    if (entry.clients.size === 0 && !entry.evictTimer) {
      entry.evictTimer = setTimeout(() => {
        this.evictDocument(fileId).catch((err) =>
          logger.error({ err, fileId }, "Failed idle document eviction")
        );
      }, env.DOCUMENT_IDLE_TIMEOUT_MS);
    }

    return clientIds;
  }

  async evictDocument(fileId) {
    const key = String(fileId);
    const entry = this.docs.get(key);
    if (!entry) return;

    if (entry.evictTimer) {
      clearTimeout(entry.evictTimer);
      entry.evictTimer = null;
    }

    await this.flushDocument(key);
    entry.ydoc.off("update", entry.onUpdateHandler);

    if (this.pubsub) {
      await Promise.allSettled([
        this.pubsub.unsubscribe(REDIS_KEYS.collabDocChannel(key), entry.docChannelHandler),
        this.pubsub.unsubscribe(REDIS_KEYS.collabAwarenessChannel(key), entry.awareChannelHandler),
      ]);
    }

    entry.awareness.destroy();
    entry.ydoc.destroy();
    this.docs.delete(key);
  }

  async flushAllAndShutdown() {
    const fileIds = Array.from(this.docs.keys());
    for (const fileId of fileIds) {
      try {
        await this.evictDocument(fileId);
      } catch (err) {
        logger.error({ err, fileId }, "Error flushing document during shutdown");
      }
    }
    if (this.pubsub) {
      await this.pubsub.close();
      this.pubsub = null;
    }
  }
}

let sharedDocManager = null;

export function getDocManager() {
  if (!sharedDocManager) {
    sharedDocManager = new DocManager();
  }
  return sharedDocManager;
}
