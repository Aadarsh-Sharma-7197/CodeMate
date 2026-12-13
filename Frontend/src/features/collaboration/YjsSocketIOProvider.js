import * as Y from "yjs";
import * as awarenessProtocol from "y-protocols/awareness";

export class YjsSocketIOProvider {
  constructor(socket, workspaceId, fileId, ydoc, awareness, options = {}) {
    this.socket = socket;
    this.workspaceId = workspaceId;
    this.fileId = fileId;
    this.ydoc = ydoc;
    this.awareness = awareness;
    this.canEdit = options.canEdit !== false;
    this.onSyncChange = options.onSyncChange || (() => {});
    this.onInitialSync = options.onInitialSync || (() => {});
    this.onReadOnlyRejected = options.onReadOnlyRejected || (() => {});
    this.destroyed = false;
    this.initialized = false;

    this._onDocUpdate = this._handleDocUpdate.bind(this);
    this._onAwarenessUpdate = this._handleAwarenessUpdate.bind(this);
    this._onRemoteSync = this._handleRemoteSync.bind(this);
    this._onRemoteAwareness = this._handleRemoteAwareness.bind(this);
    this._onConnect = this._joinDocument.bind(this);

    this.ydoc.on("update", this._onDocUpdate);
    this.awareness.on("update", this._onAwarenessUpdate);
    this.socket.on("doc:sync-update", this._onRemoteSync);
    this.socket.on("doc:awareness-update", this._onRemoteAwareness);
    this.socket.on("connect", this._onConnect);

    this.onSyncChange("synchronizing");
    if (this.socket.connected) {
      this._joinDocument();
    }
  }

  _joinDocument() {
    if (this.destroyed) return;
    this.onSyncChange("synchronizing");

    const stateVector = Y.encodeStateVector(this.ydoc);

    this.socket.emit(
      "doc:join",
      { workspaceId: this.workspaceId, fileId: this.fileId, stateVector },
      (res) => {
        if (this.destroyed || !res?.ok) return;

        if (res.initialState) {
          Y.applyUpdate(this.ydoc, new Uint8Array(res.initialState), "remote");
        }
        if (!this.initialized) {
          this.initialized = true;
          this.onInitialSync();
        }
        if (res.initialAwareness) {
          awarenessProtocol.applyAwarenessUpdate(
            this.awareness,
            new Uint8Array(res.initialAwareness),
            "remote"
          );
        }

        // Broadcast local awareness state after joining
        const localUpdate = awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
          this.ydoc.clientID,
        ]);
        this.socket.emit("doc:awareness-update", {
          fileId: this.fileId,
          update: localUpdate,
          clientId: this.ydoc.clientID,
        });

        this.onSyncChange("synchronized");
      }
    );
  }

  _handleDocUpdate(update, origin) {
    if (this.destroyed || origin === "remote") return;
    if (!this.canEdit) return;

    this.socket.emit(
      "doc:sync-update",
      { fileId: this.fileId, update },
      (ack) => {
        if (ack && !ack.ok && (ack.error === "READ_ONLY" || ack.error === "EDITING_LOCKED")) {
          this.onReadOnlyRejected(ack.error);
        }
      }
    );
  }

  _handleAwarenessUpdate({ added, updated, removed }, origin) {
    if (this.destroyed || origin === "remote") return;
    const changed = added.concat(updated, removed);
    if (changed.length === 0) return;

    const encoded = awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed);
    this.socket.emit("doc:awareness-update", {
      fileId: this.fileId,
      update: encoded,
      clientId: this.ydoc.clientID,
    });
  }

  _handleRemoteSync({ fileId, update }) {
    if (this.destroyed || fileId !== this.fileId || !update) return;
    Y.applyUpdate(this.ydoc, new Uint8Array(update), "remote");
  }

  _handleRemoteAwareness({ fileId, update }) {
    if (this.destroyed || fileId !== this.fileId || !update) return;
    awarenessProtocol.applyAwarenessUpdate(this.awareness, new Uint8Array(update), "remote");
  }

  setCanEdit(canEdit) {
    this.canEdit = canEdit;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    this.ydoc.off("update", this._onDocUpdate);
    this.awareness.off("update", this._onAwarenessUpdate);
    this.socket.off("doc:sync-update", this._onRemoteSync);
    this.socket.off("doc:awareness-update", this._onRemoteAwareness);
    this.socket.off("connect", this._onConnect);

    awarenessProtocol.removeAwarenessStates(this.awareness, [this.ydoc.clientID], "local");
    this.socket.emit("doc:leave", { fileId: this.fileId });
  }
}
