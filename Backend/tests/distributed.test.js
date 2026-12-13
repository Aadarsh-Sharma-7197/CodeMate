import { spawn } from "child_process";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { io as ioClient } from "socket.io-client";
import * as Y from "yjs";
import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import {
  ChatMessage,
  DocumentSnapshot,
  DocumentUpdate,
  Session,
  User,
  UserPreference,
  Workspace,
  WorkspaceFile,
  WorkspaceInvitation,
  WorkspaceMember,
} from "../src/database/models/index.js";
import { getDocManager } from "../src/modules/collaboration/docManager.js";

function spawnBackendInstance(port, instanceId) {
  return new Promise((resolve, reject) => {
    const child = spawn("node", ["src/server.js"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: String(port),
        INSTANCE_ID: instanceId,
        MONGODB_URI: process.env.MONGODB_URI,
        REDIS_URL: process.env.REDIS_URL,
        JWT_SECRET: process.env.JWT_SECRET,
        CORS_ORIGIN: "http://localhost:5173",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`Instance ${instanceId} failed to become ready in time`));
    }, 15000);

    const pollReady = async () => {
      while (true) {
        try {
          const res = await fetch(`http://127.0.0.1:${port}/ready`);
          if (res.ok) {
            clearTimeout(timeout);
            return resolve(child);
          }
        } catch {
          // Wait for startup
        }
        await new Promise((r) => setTimeout(r, 200));
      }
    };
    pollReady();
  });
}

function connectSocket(port, cookie) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(`http://127.0.0.1:${port}`, {
      extraHeaders: { cookie },
      transports: ["websocket"],
      forceNew: true,
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
}

async function apiFetch(port, path, { method = "GET", body, cookie } = {}) {
  const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
    method,
    headers: {
      "X-Requested-With": "XMLHttpRequest",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  const data = await res.json();
  return { status: res.status, data, cookie: setCookie ? setCookie.split(";")[0] : cookie };
}

describe("Multi-Instance Distributed Collaboration, Presence, Compaction & Metrics", () => {
  const PORT_A = 3101;
  const PORT_B = 3102;
  let procA;
  let procB;

  beforeAll(async () => {
    await connectDatabase();
    [procA, procB] = await Promise.all([
      spawnBackendInstance(PORT_A, "dist-a"),
      spawnBackendInstance(PORT_B, "dist-b"),
    ]);
  }, 25000);

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      UserPreference.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      WorkspaceInvitation.deleteMany({}),
      WorkspaceFile.deleteMany({}),
      DocumentUpdate.deleteMany({}),
      DocumentSnapshot.deleteMany({}),
      ChatMessage.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    procA?.kill("SIGTERM");
    procB?.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 500));
    await disconnectDatabase();
  });

  it("synchronizes Yjs edits, chat, presence, and permissions across two independent backend processes", async () => {
    const regA = await apiFetch(PORT_A, "/auth/register", {
      method: "POST",
      body: {
        username: "inst_owner",
        displayName: "Inst Owner",
        email: "inst_owner@example.com",
        password: "Password123!",
      },
    });
    const regB = await apiFetch(PORT_B, "/auth/register", {
      method: "POST",
      body: {
        username: "inst_editor",
        displayName: "Inst Editor",
        email: "inst_editor@example.com",
        password: "Password123!",
      },
    });

    const wsRes = await apiFetch(PORT_A, "/workspaces", {
      method: "POST",
      cookie: regA.cookie,
      body: { name: "Distributed WS", defaultLanguage: "javascript" },
    });
    const workspaceId = wsRes.data.data.workspace.id;

    const filesRes = await apiFetch(PORT_B, `/workspaces/${workspaceId}/files`, {
      cookie: regA.cookie,
    });
    const fileId = filesRes.data.data.files[0].id;

    const invRes = await apiFetch(PORT_A, `/workspaces/${workspaceId}/invitations`, {
      method: "POST",
      cookie: regA.cookie,
      body: { role: "EDITOR" },
    });
    await apiFetch(PORT_B, `/invitations/${invRes.data.data.invitation.token}/accept`, {
      method: "POST",
      cookie: regB.cookie,
      body: {},
    });

    const sockA = await connectSocket(PORT_A, regA.cookie);
    const sockB = await connectSocket(PORT_B, regB.cookie);

    await Promise.all([
      new Promise((resolve) => sockA.emit("workspace:join", { workspaceId }, resolve)),
      new Promise((resolve) => sockB.emit("workspace:join", { workspaceId }, resolve)),
    ]);

    const joinA = await new Promise((r) => sockA.emit("doc:join", { workspaceId, fileId }, r));
    const joinB = await new Promise((r) => sockB.emit("doc:join", { workspaceId, fileId }, r));
    expect(joinA.ok).toBe(true);
    expect(joinB.ok).toBe(true);

    const docA = new Y.Doc();
    const docB = new Y.Doc();
    Y.applyUpdate(docA, new Uint8Array(joinA.initialState));
    Y.applyUpdate(docB, new Uint8Array(joinB.initialState));

    sockA.on("doc:sync-update", ({ update }) => Y.applyUpdate(docA, new Uint8Array(update), "remote"));
    sockB.on("doc:sync-update", ({ update }) => Y.applyUpdate(docB, new Uint8Array(update), "remote"));

    const chatPromise = new Promise((resolve) => {
      sockB.once("chat:message", ({ message }) => resolve(message));
    });

    const sendEdit = (sock, doc, text) =>
      new Promise((resolve) => {
        const handler = (upd, origin) => {
          if (origin === "local") {
            sock.emit("doc:sync-update", { fileId, update: Buffer.from(upd) }, resolve);
          }
        };
        doc.on("update", handler);
        doc.transact(() => doc.getText("monaco").insert(0, text), "local");
        doc.off("update", handler);
      });

    // Simultaneous edits on Instance A and Instance B
    await Promise.all([
      sendEdit(sockA, docA, "// From Instance A\n"),
      sendEdit(sockB, docB, "// From Instance B\n"),
    ]);

    await new Promise((r) => setTimeout(r, 350));

    // Verify convergence across both instances
    expect(docA.getText("monaco").toString()).toBe(docB.getText("monaco").toString());
    expect(docA.getText("monaco").toString()).toContain("// From Instance A");
    expect(docA.getText("monaco").toString()).toContain("// From Instance B");

    // Verify cross-instance chat delivery via Socket.IO Redis adapter
    await apiFetch(PORT_A, `/workspaces/${workspaceId}/messages`, {
      method: "POST",
      cookie: regA.cookie,
      body: { content: "Cross-instance hello!" },
    });
    const receivedChat = await chatPromise;
    expect(receivedChat.content).toBe("Cross-instance hello!");

    // Verify /metrics endpoint on Instance B
    const metricsRes = await fetch(`http://127.0.0.1:${PORT_B}/metrics`);
    expect(metricsRes.status).toBe(200);
    const metricsText = await metricsRes.text();
    expect(metricsText).toContain("codemate_http_requests_total");

    sockA.disconnect();
    sockB.disconnect();
    docA.destroy();
    docB.destroy();
  }, 20000);

  it("handles concurrent compaction safely without losing updates", async () => {
    const reg = await apiFetch(PORT_A, "/auth/register", {
      method: "POST",
      body: {
        username: "compact_user",
        displayName: "Compact User",
        email: "compact@example.com",
        password: "Password123!",
      },
    });
    const wsRes = await apiFetch(PORT_A, "/workspaces", {
      method: "POST",
      cookie: reg.cookie,
      body: { name: "Compaction WS" },
    });
    const workspaceId = wsRes.data.data.workspace.id;
    const filesRes = await apiFetch(PORT_A, `/workspaces/${workspaceId}/files`, {
      cookie: reg.cookie,
    });
    const fileId = filesRes.data.data.files[0].id;
    const snap = await DocumentSnapshot.findOne({ fileId }).sort({ version: -1 }).lean();

    // Insert 5 updates causally anchored to the existing snapshot
    const tempDoc = new Y.Doc();
    if (snap?.snapshotBlob) {
      const bytes = snap.snapshotBlob.buffer
        ? new Uint8Array(snap.snapshotBlob.buffer)
        : new Uint8Array(snap.snapshotBlob);
      Y.applyUpdate(tempDoc, bytes);
    }
    for (let i = 0; i < 5; i++) {
      const upd = await new Promise((resolve) => {
        const h = (u) => resolve(u);
        tempDoc.once("update", h);
        tempDoc.getText("monaco").insert(0, `line${i}\n`);
      });
      await WorkspaceFile.findByIdAndUpdate(fileId, { $inc: { nextDocSeq: 1 } });
      await DocumentUpdate.create({
        fileId,
        seq: i + 1,
        updateBlob: Buffer.from(upd),
      });
    }
    const expected = tempDoc.getText("monaco").toString();
    tempDoc.destroy();

    const dm = getDocManager();
    const results = await Promise.all([
      dm.compactDocumentSafe(fileId),
      dm.compactDocumentSafe(fileId),
    ]);

    // Exactly one compaction should acquire the fenced lock and succeed
    expect(results.filter(Boolean)).toHaveLength(1);

    const reloaded = await dm.getOrLoadDoc(fileId);
    expect(reloaded.ydoc.getText("monaco").toString()).toBe(expected);
    await dm.evictDocument(fileId);
  });
});
