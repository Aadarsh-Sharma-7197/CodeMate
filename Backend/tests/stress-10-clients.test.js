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
      extraHeaders: { cookie },
      transports: ["websocket"],
      forceNew: true,
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
}

describe("10-Client Concurrent Collaboration Convergence", () => {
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

  it("converges 10 concurrent collaborators editing simultaneously", async () => {
    const ownerAgent = request.agent(app);
    const ownerReg = await ownerAgent.post("/api/v1/auth/register").send({
      username: "stress_owner",
      displayName: "Stress Owner",
      email: "stress_owner@example.com",
      password: "Password123!",
    });

    const wsRes = await ownerAgent.post("/api/v1/workspaces").send({
      name: "10-User Room",
      defaultLanguage: "javascript",
    });
    const workspaceId = wsRes.body.data.workspace.id;
    const filesRes = await ownerAgent.get(`/api/v1/workspaces/${workspaceId}/files`);
    const fileId = filesRes.body.data.files[0].id;

    const invRes = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "EDITOR", maxUses: 20 });
    const inviteToken = invRes.body.data.invitation.token;

    const clients = [{ socket: await connectSocket(port, extractCookie(ownerReg)), doc: new Y.Doc() }];

    for (let i = 1; i < 10; i++) {
      const agent = request.agent(app);
      const reg = await agent.post("/api/v1/auth/register").send({
        username: `stress_u${i}`,
        displayName: `User ${i}`,
        email: `stress_u${i}@example.com`,
        password: "Password123!",
      });
      await agent.post(`/api/v1/invitations/${inviteToken}/accept`).send({});
      const socket = await connectSocket(port, extractCookie(reg));
      clients.push({ socket, doc: new Y.Doc() });
    }

    await Promise.all(
      clients.map(
        ({ socket, doc }) =>
          new Promise((resolve) => {
            socket.on("doc:sync-update", ({ update }) => {
              Y.applyUpdate(doc, new Uint8Array(update), "remote");
            });
            socket.emit("doc:join", { workspaceId, fileId }, (res) => {
              expect(res.ok).toBe(true);
              Y.applyUpdate(doc, new Uint8Array(res.initialState), "remote");
              resolve();
            });
          })
      )
    );

    const start = Date.now();

    // All 10 clients send 3 rapid edits concurrently
    await Promise.all(
      clients.flatMap(({ socket, doc }, idx) =>
        [0, 1, 2].map(
          (step) =>
            new Promise((resolve) => {
              const handler = (upd, origin) => {
                if (origin === "local") {
                  socket.emit("doc:sync-update", { fileId, update: Buffer.from(upd) }, resolve);
                }
              };
              doc.on("update", handler);
              doc.transact(() => {
                doc.getText("monaco").insert(0, `//u${idx}-s${step}\n`);
              }, "local");
              doc.off("update", handler);
            })
        )
      )
    );

    await new Promise((r) => setTimeout(r, 300));
    const elapsedMs = Date.now() - start;

    const baseline = clients[0].doc.getText("monaco").toString();
    for (let i = 0; i < 10; i++) {
      expect(clients[i].doc.getText("monaco").toString()).toBe(baseline);
      for (let s = 0; s < 3; s++) {
        expect(baseline).toContain(`//u${i}-s${s}`);
      }
    }

    expect(elapsedMs).toBeLessThan(5000);

    for (const { socket, doc } of clients) {
      socket.disconnect();
      doc.destroy();
    }
  }, 20000);
});
