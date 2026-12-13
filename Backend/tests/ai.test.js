import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import {
  AiConversation,
  AiEditProposal,
  AiMessage,
  AiUsage,
  DocumentSnapshot,
  Session,
  User,
  UserPreference,
  Workspace,
  WorkspaceFile,
  WorkspaceMember,
} from "../src/database/models/index.js";
import { GeminiProvider, setAiProviderForTests } from "../src/modules/ai/providers/gemini.provider.js";
import { getDocManager } from "../src/modules/collaboration/docManager.js";

describe("AI Mate Security, Streaming, Proposals & Interview Policy", () => {
  let app;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    setAiProviderForTests(null);
    await getDocManager().flushAllAndShutdown();
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      UserPreference.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      WorkspaceFile.deleteMany({}),
      DocumentSnapshot.deleteMany({}),
      AiConversation.deleteMany({}),
      AiMessage.deleteMany({}),
      AiUsage.deleteMany({}),
      AiEditProposal.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    setAiProviderForTests(null);
    await getDocManager().flushAllAndShutdown();
    await disconnectDatabase();
  });

  it("streams AI response, excludes .env files, isolates private conversations, and handles unconfigured provider", async () => {
    const ownerAgent = request.agent(app);
    const otherAgent = request.agent(app);

    await ownerAgent.post("/api/v1/auth/register").send({
      username: "ai_owner",
      displayName: "AI Owner",
      email: "ai_owner@example.com",
      password: "Password123!",
    });

    await otherAgent.post("/api/v1/auth/register").send({
      username: "ai_other",
      displayName: "AI Other",
      email: "ai_other@example.com",
      password: "Password123!",
    });

    const wsRes = await ownerAgent.post("/api/v1/workspaces").send({ name: "AI WS" });
    const workspaceId = wsRes.body.data.workspace.id;

    // Create a sensitive .env file
    const envFileRes = await ownerAgent.post(`/api/v1/workspaces/${workspaceId}/files`).send({
      name: ".env",
      type: "FILE",
      initialContent: "SECRET_KEY=top_secret_value",
    });
    const envFileId = envFileRes.body.data.file.id;

    // Cross-workspace access blocked
    const unauthAi = await otherAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "chat",
      prompt: "Hello",
    });
    expect(unauthAi.status).toBe(403);

    // Without AI_API_KEY configured, returns 503 AI_UNAVAILABLE
    setAiProviderForTests(new GeminiProvider({ AI_API_KEY: "", AI_MODEL: "gemini-2.5-flash" }));
    const unconfiguredRes = await ownerAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "chat",
      prompt: "Explain",
    });
    expect(unconfiguredRes.status).toBe(503);
    expect(unconfiguredRes.body.error.code).toBe("AI_UNAVAILABLE");

    // Mock Gemini provider for deterministic streaming test
    let capturedPrompt = "";
    setAiProviderForTests({
      model: "gemini-2.5-flash",
      async *generateStream({ contents }) {
        capturedPrompt = contents;
        yield { text: "Here is " };
        yield { text: "the answer.", usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } };
      },
    });

    const streamRes = await ownerAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "chat",
      prompt: "Check my files",
      attachedFileIds: [envFileId],
    });

    expect(streamRes.status).toBe(200);
    expect(streamRes.text).toContain("event: delta");
    expect(streamRes.text).toContain("event: done");
    expect(capturedPrompt).not.toContain("top_secret_value");

    const convos = await ownerAgent.get(`/api/v1/ai/conversations?workspaceId=${workspaceId}`);
    expect(convos.body.data.conversations).toHaveLength(1);
    const convoId = convos.body.data.conversations[0].id;

    // Another user cannot read owner's private AI conversation
    const stealConvo = await otherAgent.get(`/api/v1/ai/conversations/${convoId}`);
    expect(stealConvo.status).toBe(404);
  });

  it("validates AI edit proposals, detects stale proposals, blocks Viewer acceptance, and enforces interview aiPolicy", async () => {
    const ownerAgent = request.agent(app);
    const viewerAgent = request.agent(app);

    await ownerAgent.post("/api/v1/auth/register").send({
      username: "ai_prop_owner",
      displayName: "Prop Owner",
      email: "prop_owner@example.com",
      password: "Password123!",
    });
    await viewerAgent.post("/api/v1/auth/register").send({
      username: "ai_prop_viewer",
      displayName: "Prop Viewer",
      email: "prop_viewer@example.com",
      password: "Password123!",
    });

    const wsRes = await ownerAgent.post("/api/v1/workspaces").send({
      name: "Proposal WS",
      defaultLanguage: "javascript",
    });
    const workspaceId = wsRes.body.data.workspace.id;

    const filesRes = await ownerAgent.get(`/api/v1/workspaces/${workspaceId}/files`);
    const fileId = filesRes.body.data.files[0].id;

    const inv = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ role: "VIEWER" });
    await viewerAgent.post(`/api/v1/invitations/${inv.body.data.invitation.token}/accept`).send({});

    setAiProviderForTests({
      model: "gemini-2.5-flash",
      async *generateStream() {
        yield {
          text: `Fix:\n\`\`\`json:proposal\n${JSON.stringify({
            summary: "Update greeting",
            changes: [
              {
                fileId,
                operation: "replace",
                originalText: 'console.log(greet("World"));',
                replacementText: 'console.log(greet("CodeMate"));',
              },
            ],
          })}\n\`\`\``,
        };
      },
    });

    const debugRes = await ownerAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "debug",
      prompt: "Fix greeting",
      activeFileId: fileId,
    });
    expect(debugRes.status).toBe(200);

    const convos = await ownerAgent.get(`/api/v1/ai/conversations?workspaceId=${workspaceId}`);
    const convoDetail = await ownerAgent.get(
      `/api/v1/ai/conversations/${convos.body.data.conversations[0].id}`
    );
    const proposal = convoDetail.body.data.messages[1].proposals[0];
    expect(proposal).toBeDefined();
    expect(proposal.status).toBe("PENDING");

    // Viewer cannot accept proposals
    const viewerAccept = await viewerAgent
      .post(`/api/v1/ai/proposals/${proposal.id}/resolve`)
      .send({ decision: "ACCEPTED" });
    expect(viewerAccept.status).toBe(404); // Not their proposal (and even if shared, role=VIEWER is blocked)

    // Mutate file concurrently -> proposal becomes stale -> 409 STALE_PROPOSAL
    const docEntry = await getDocManager().getOrLoadDoc(fileId);
    docEntry.ydoc.getText("monaco").delete(0, docEntry.ydoc.getText("monaco").length);
    docEntry.ydoc.getText("monaco").insert(0, "console.log('changed');");

    const staleAccept = await ownerAgent
      .post(`/api/v1/ai/proposals/${proposal.id}/resolve`)
      .send({ decision: "ACCEPTED" });
    expect(staleAccept.status).toBe(409);
    expect(staleAccept.body.error.code).toBe("STALE_PROPOSAL");

    // Interview policy enforcement
    await ownerAgent
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .send({ aiPolicy: "EXPLAIN_ONLY" });

    const blockedDebug = await viewerAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "debug",
      prompt: "Solve it for me",
    });
    expect(blockedDebug.status).toBe(403);
    expect(blockedDebug.body.error.code).toBe("AI_POLICY_RESTRICTED");

    await ownerAgent
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .send({ aiPolicy: "DISABLED" });

    const disabledAi = await viewerAgent.post("/api/v1/ai/stream").send({
      workspaceId,
      action: "chat",
      prompt: "Hi",
    });
    expect(disabledAi.status).toBe(403);
    expect(disabledAi.body.error.code).toBe("AI_DISABLED");
  });
});
