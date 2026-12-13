import { createServer } from "http";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import * as Y from "yjs";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import {
  DocumentSnapshot,
  DocumentUpdate,
  Session,
  User,
  UserPreference,
  Workspace,
  WorkspaceFile,
  WorkspaceMember,
} from "../src/database/models/index.js";
import { getDocManager } from "../src/modules/collaboration/docManager.js";
import { initSocketServer } from "../src/sockets/socketServer.js";

function extractCookie(res) {
  const cookies = res.headers["set-cookie"] || [];
  return cookies.map((c) => c.split(";")[0]).join("; ");
}

function connectSocket(port, cookie) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(`http://localhost:${port}`, {
      extraHeaders: cookie ? { cookie } : {},
      transports: ["websocket"],
      forceNew: true,
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", (err) => reject(err));
  });
}

describe("Real-Time Collaboration, Authorization & Persistence", () => {
  let app;
  let httpServer;
  let io;
  let port;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase();
    app = createApp();
    httpServer = createServer(app);
    io = initSocketServer(httpServer);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    port = httpServer.address().port;
  });

  beforeEach(async () => {
    await getDocManager().flushAllAndShutdown();
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      UserPreference.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      WorkspaceFile.deleteMany({}),
      DocumentUpdate.deleteMany({}),
      DocumentSnapshot.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await getDocManager().flushAllAndShutdown();
    io?.close();
    httpServer?.close();
    await disconnectDatabase();
  });

  it("rejects unauthenticated socket connections", async () => {
    await expect(connectSocket(port, "")).rejects.toThrow();
  });

  it("converges concurrent edits from 3 clients, blocks Viewer writes, and survives server eviction", async () => {
    const ownerAgent = request.agent(app);
    const editorAgent = request.agent(app);
    const viewerAgent = request.agent(app);

    const r1 = await ownerAgent.post("/api/v1/auth/register").send({
      username: "collab_owner",
      displayName: "Owner",
      email: "collab_owner@example.com",
      password: "Password123!",
    });
    const r2 = await editorAgent.post("/api/v1/auth/register").send({
      username: "collab_editor",
      displayName: "Editor",
      email: "collab_editor@example.com",
      password: "Password123!",
    });
    const r3 = await viewerAgent.post("/api/v1/auth/register").send({
      username: "collab_viewer",
      displayName: "Viewer",
      email: "collab_viewer@example.com",
      password: "Password123!",
    });

    const wsRes = await ownerAgent.post("/api/v1/workspaces").send({
      name: "Collab Room",
      defaultLanguage: "javascript",
    });
    const workspaceId = wsRes.body.data.workspace.id;

    const filesRes = await ownerAgent.get(`/api/v1/workspaces/${workspaceId}/files`);
    const fileId = filesRes.body.data.files[0].id;

    // Invite editor & viewer
    const invEd = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "EDITOR" });
    await editorAgent.post(`/api/v1/invitations/${invEd.body.data.invitation.token}/accept`).send({});

    const invVw = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "VIEWER" });
    await viewerAgent.post(`/api/v1/invitations/${invVw.body.data.invitation.token}/accept`).send({});

    const sOwner = await connectSocket(port, extractCookie(r1));
    const sEditor = await connectSocket(port, extractCookie(r2));
    const sViewer = await connectSocket(port, extractCookie(r3));

    const joinDoc = (sock) =>
      new Promise((resolve) => {
        sock.emit("doc:join", { workspaceId, fileId }, resolve);
      });

    const j1 = await joinDoc(sOwner);
    const j2 = await joinDoc(sEditor);
    const j3 = await joinDoc(sViewer);

    expect(j1.ok).toBe(true);
    expect(j2.ok).toBe(true);
    expect(j3.ok).toBe(true);

    const doc1 = new Y.Doc();
    const doc2 = new Y.Doc();
    const doc3 = new Y.Doc();
    Y.applyUpdate(doc1, new Uint8Array(j1.initialState));
    Y.applyUpdate(doc2, new Uint8Array(j2.initialState));
    Y.applyUpdate(doc3, new Uint8Array(j3.initialState));

    sOwner.on("doc:sync-update", ({ update }) => Y.applyUpdate(doc1, new Uint8Array(update), "remote"));
    sEditor.on("doc:sync-update", ({ update }) => Y.applyUpdate(doc2, new Uint8Array(update), "remote"));
    sViewer.on("doc:sync-update", ({ update }) => Y.applyUpdate(doc3, new Uint8Array(update), "remote"));

    const sendUpdate = (sock, doc, fn) =>
      new Promise((resolve) => {
        const handler = (upd, origin) => {
          if (origin === "local") {
            sock.emit("doc:sync-update", { fileId, update: Buffer.from(upd) }, resolve);
          }
        };
        doc.on("update", handler);
        doc.transact(fn, "local");
        doc.off("update", handler);
      });

    // Concurrent edits at position 0 by Owner and Editor
    await Promise.all([
      sendUpdate(sOwner, doc1, () => doc1.getText("monaco").insert(0, "// Owner\n")),
      sendUpdate(sEditor, doc2, () => doc2.getText("monaco").insert(0, "// Editor\n")),
    ]);

    await new Promise((r) => setTimeout(r, 150));

    // Both and Viewer should converge to identical text
    const expectedText = doc1.getText("monaco").toString();
    expect(doc2.getText("monaco").toString()).toBe(expectedText);
    expect(doc3.getText("monaco").toString()).toBe(expectedText);

    // Viewer attempts to mutate -> blocked with READ_ONLY
    const viewerAck = await sendUpdate(sViewer, doc3, () =>
      doc3.getText("monaco").insert(0, "// HACKED\n")
    );
    expect(viewerAck.ok).toBe(false);
    expect(viewerAck.error).toBe("READ_ONLY");
    expect(doc1.getText("monaco").toString()).toBe(expectedText);

    sOwner.disconnect();
    sEditor.disconnect();
    sViewer.disconnect();

    // Simulate backend restart: flush & evict, then reload from MongoDB
    await getDocManager().flushAllAndShutdown();
    const reloaded = await getDocManager().getOrLoadDoc(fileId);
    expect(reloaded.ydoc.getText("monaco").toString()).toBe(expectedText);

    doc1.destroy();
    doc2.destroy();
    doc3.destroy();
  });
});
