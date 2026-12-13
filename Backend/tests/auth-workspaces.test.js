import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import {
  AuditEvent,
  DocumentSnapshot,
  Session,
  User,
  UserPreference,
  Workspace,
  WorkspaceFile,
  WorkspaceInvitation,
  WorkspaceMember,
} from "../src/database/models/index.js";

describe("Auth, Workspaces, Members & Invitations Integration", () => {
  let app;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      UserPreference.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      WorkspaceInvitation.deleteMany({}),
      WorkspaceFile.deleteMany({}),
      DocumentSnapshot.deleteMany({}),
      AuditEvent.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it("registers, logs in, reads profile, and logs out with HTTP-only cookies", async () => {
    const agent = request.agent(app);

    const reg = await agent.post("/api/v1/auth/register").send({
      username: "alice_dev",
      displayName: "Alice Dev",
      email: "alice@example.com",
      password: "Password123!",
    });

    expect(reg.status).toBe(201);
    expect(reg.body.data.user.username).toBe("alice_dev");
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(reg.headers["set-cookie"]).toBeDefined();

    const me = await agent.get("/api/v1/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe("alice@example.com");

    const logout = await agent.post("/api/v1/auth/logout");
    expect(logout.status).toBe(200);

    const meAfterLogout = await agent.get("/api/v1/auth/me");
    expect(meAfterLogout.status).toBe(401);

    const login = await agent.post("/api/v1/auth/login").send({
      identifier: "alice@example.com",
      password: "Password123!",
    });
    expect(login.status).toBe(200);
    expect(login.body.data.user.username).toBe("alice_dev");
  });

  it("creates workspace, invites collaborator as VIEWER, enforces permissions, and supports guest join", async () => {
    const ownerAgent = request.agent(app);
    const editorAgent = request.agent(app);
    const guestAgent = request.agent(app);

    await ownerAgent.post("/api/v1/auth/register").send({
      username: "owner1",
      displayName: "Owner One",
      email: "owner1@example.com",
      password: "Password123!",
    });

    await editorAgent.post("/api/v1/auth/register").send({
      username: "bob_dev",
      displayName: "Bob Dev",
      email: "bob@example.com",
      password: "Password123!",
    });

    const wsRes = await ownerAgent.post("/api/v1/workspaces").send({
      name: "Pair Session",
      defaultLanguage: "python",
      mode: "INTERVIEW",
    });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id;

    // Non-member cannot access workspace
    const unauthWs = await editorAgent.get(`/api/v1/workspaces/${workspaceId}`);
    expect(unauthWs.status).toBe(403);

    // Owner creates VIEWER invite (no guest)
    const invRes = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "VIEWER", allowGuest: false });
    expect(invRes.status).toBe(201);
    const token = invRes.body.data.invitation.token;

    // Bob accepts invite
    const acceptRes = await editorAgent.post(`/api/v1/invitations/${token}/accept`).send({});
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.role).toBe("VIEWER");

    // Viewer cannot update workspace settings
    const patchRes = await editorAgent
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .send({ name: "Hacked" });
    expect(patchRes.status).toBe(403);

    // Owner creates guest-allowed EDITOR invite
    const guestInv = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "EDITOR", allowGuest: true });
    const guestToken = guestInv.body.data.invitation.token;

    const guestAccept = await guestAgent
      .post(`/api/v1/invitations/${guestToken}/accept`)
      .send({ guestName: "Candidate" });
    expect(guestAccept.status).toBe(200);
    expect(guestAccept.body.data.user.isGuest).toBe(true);
    expect(guestAccept.body.data.role).toBe("EDITOR");

    // Guest cannot create their own workspace
    const guestWs = await guestAgent
      .post("/api/v1/workspaces")
      .send({ name: "Guest WS" });
    expect(guestWs.status).toBe(403);

    // Owner revokes invite
    const revokeRes = await ownerAgent.delete(
      `/api/v1/workspaces/${workspaceId}/invitations/${invRes.body.data.invitation.id}`
    );
    expect(revokeRes.status).toBe(200);
  });
});
