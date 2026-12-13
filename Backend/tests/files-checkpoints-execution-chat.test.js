import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import {
  ChatMessage,
  Checkpoint,
  DocumentSnapshot,
  DocumentUpdate,
  ExecutionJob,
  Session,
  User,
  UserPreference,
  Workspace,
  WorkspaceFile,
  WorkspaceMember,
} from "../src/database/models/index.js";
import { getDocManager } from "../src/modules/collaboration/docManager.js";
import { setExecutionAdapterForTests } from "../src/modules/execution/execution.service.js";
import { startExecutionWorker } from "../src/workers/execution.worker.js";

describe("Files, Checkpoints, Execution & Chat Integration", () => {
  let app;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    setExecutionAdapterForTests(null);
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
      Checkpoint.deleteMany({}),
      ChatMessage.deleteMany({}),
      ExecutionJob.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    setExecutionAdapterForTests(null);
    await getDocManager().flushAllAndShutdown();
    await disconnectDatabase();
  });

  it("validates file paths, supports rename without losing content, and creates/restores checkpoints", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({
      username: "file_owner",
      displayName: "File Owner",
      email: "file_owner@example.com",
      password: "Password123!",
    });

    const wsRes = await agent.post("/api/v1/workspaces").send({
      name: "File WS",
      defaultLanguage: "javascript",
    });
    const workspaceId = wsRes.body.data.workspace.id;

    // Reject path traversal
    const badFile = await agent
      .post(`/api/v1/workspaces/${workspaceId}/files`)
      .send({ name: "../secret.js", type: "FILE" });
    expect(badFile.status).toBe(400);

    // Create folder and file inside it
    const folderRes = await agent
      .post(`/api/v1/workspaces/${workspaceId}/files`)
      .send({ name: "src", type: "FOLDER" });
    expect(folderRes.status).toBe(201);
    const folderId = folderRes.body.data.file.id;

    const fileRes = await agent
      .post(`/api/v1/workspaces/${workspaceId}/files`)
      .send({
        name: "app.js",
        type: "FILE",
        parentId: folderId,
        initialContent: "console.log('v1');",
      });
    expect(fileRes.status).toBe(201);
    const fileId = fileRes.body.data.file.id;

    // Create checkpoint v1
    const cpRes = await agent
      .post(`/api/v1/workspaces/${workspaceId}/checkpoints`)
      .send({ fileId, name: "v1-initial" });
    expect(cpRes.status).toBe(201);
    const checkpointId = cpRes.body.data.checkpoint.id;

    // Rename file -> ID and content remain intact
    const renameRes = await agent
      .patch(`/api/v1/workspaces/${workspaceId}/files/${fileId}`)
      .send({ name: "index.js" });
    expect(renameRes.status).toBe(200);
    expect(renameRes.body.data.file.id).toBe(fileId);
    expect(renameRes.body.data.file.name).toBe("index.js");

    const contentRes = await agent.get(
      `/api/v1/workspaces/${workspaceId}/files/${fileId}/content`
    );
    expect(contentRes.status).toBe(200);
    expect(contentRes.body.data.content).toBe("console.log('v1');");

    // Mutate live doc then restore checkpoint
    const docEntry = await getDocManager().getOrLoadDoc(fileId);
    docEntry.ydoc.getText("monaco").delete(0, docEntry.ydoc.getText("monaco").length);
    docEntry.ydoc.getText("monaco").insert(0, "console.log('v2-broken');");

    const restoreRes = await agent
      .post(`/api/v1/workspaces/${workspaceId}/checkpoints/${checkpointId}/restore`)
      .send({});
    expect(restoreRes.status).toBe(200);

    expect(docEntry.ydoc.getText("monaco").toString()).toBe("console.log('v1');");
  });

  it("opens one persistent starter per language without adopting an ordinary file", async () => {
    const owner = request.agent(app);
    await owner.post("/api/v1/auth/register").send({
      username: "starter_owner",
      displayName: "Starter Owner",
      email: "starter_owner@example.com",
      password: "Password123!",
    }).expect(201);
    const workspace = await owner.post("/api/v1/workspaces")
      .send({ name: "Language workspace", defaultLanguage: "java" }).expect(201);
    const filesUrl = `/api/v1/workspaces/${workspace.body.data.workspace.id}/files`;
    const open = (language) => owner.post(`${filesUrl}/language`).send({ language });

    const java = await open("java").expect(200);
    const javaId = java.body.data.file.id;
    const ordinary = await owner.post(filesUrl)
      .send({ name: "main.py", initialContent: "# my existing file" }).expect(201);

    const responses = await Promise.all([open("python"), open("python")]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 201]);
    const [python, samePython] = responses.map(({ body }) => body.data.file);
    expect(python.id).toBe(samePython.id);
    expect(python.name).toBe("main-2.py");
    expect(python.id).not.toBe(ordinary.body.data.file.id);
    const content = await owner.get(`${filesUrl}/${python.id}/content`).expect(200);
    expect(content.body.data.content).toContain('print(greet("World"))');
    const ordinaryContent = await owner.get(`${filesUrl}/${ordinary.body.data.file.id}/content`).expect(200);
    expect(ordinaryContent.body.data.content).toBe("# my existing file");

    const docManager = getDocManager();
    const javaText = (await docManager.getOrLoadDoc(javaId)).ydoc.getText("monaco");
    javaText.delete(0, javaText.length);
    javaText.insert(0, "// my Java edits");
    await docManager.evictDocument(javaId);
    expect((await open("java").expect(200)).body.data.file.id).toBe(javaId);
    const edited = await owner.get(`${filesUrl}/${javaId}/content`).expect(200);
    expect(edited.body.data.content).toBe("// my Java edits");

    const pythonText = (await docManager.getOrLoadDoc(python.id)).ydoc.getText("monaco");
    pythonText.delete(0, pythonText.length);
    await docManager.evictDocument(python.id);
    expect((await open("python").expect(200)).body.data.file.id).toBe(python.id);
    const emptied = await owner.get(`${filesUrl}/${python.id}/content`).expect(200);
    expect(emptied.body.data.content).toBe("");

    const viewer = request.agent(app);
    await viewer.post("/api/v1/auth/register").send({
      username: "starter_viewer",
      displayName: "Starter Viewer",
      email: "starter_viewer@example.com",
      password: "Password123!",
    }).expect(201);
    const viewerUser = await User.findOne({ username: "starter_viewer" });
    await WorkspaceMember.create({
      workspaceId: workspace.body.data.workspace.id,
      userId: viewerUser._id,
      role: "VIEWER",
    });
    await viewer.post(`${filesUrl}/language`).send({ language: "python" }).expect(200);
    await viewer.post(`${filesUrl}/language`).send({ language: "cpp" }).expect(403);
  });

  it("isolates chat messages by workspace and executes code through ExecutionService", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({
      username: "exec_user",
      displayName: "Exec User",
      email: "exec_user@example.com",
      password: "Password123!",
    });

    const ws1 = (await agent.post("/api/v1/workspaces").send({ name: "WS1" })).body.data.workspace.id;
    const ws2 = (await agent.post("/api/v1/workspaces").send({ name: "WS2" })).body.data.workspace.id;

    await agent.post(`/api/v1/workspaces/${ws1}/messages`).send({ content: "Hello WS1" });
    const msgsWs2 = await agent.get(`/api/v1/workspaces/${ws2}/messages`);
    expect(msgsWs2.body.data.messages).toHaveLength(0);

    setExecutionAdapterForTests({
      async execute({ sourceCode, stdin }) {
        return {
          status: "COMPLETED",
          stdout: `ran:${sourceCode.length}:${stdin}`,
          stderr: "",
          compileOutput: "",
          exitCode: 0,
          executionTimeMs: 12,
          memoryKb: 1024,
          externalId: "test-1",
        };
      },
    });

    const workerHandle = startExecutionWorker({ publishViaRedis: false });
    try {
      const execRes = await agent.post(`/api/v1/workspaces/${ws1}/executions`).send({
        language: "javascript",
        sourceCode: "console.log(42);",
        stdin: "input1",
      });
      expect(execRes.status).toBe(202);
      expect(execRes.body.data.job.status).toBe("QUEUED");

      const jobId = execRes.body.data.job.id;
      let finalJob = execRes.body.data.job;
      for (let i = 0; i < 20; i++) {
        const poll = await agent.get(`/api/v1/workspaces/${ws1}/executions/${jobId}`);
        finalJob = poll.body.data.job;
        if (finalJob.status === "COMPLETED") break;
        await new Promise((r) => setTimeout(r, 100));
      }

      expect(finalJob.status).toBe("COMPLETED");
      expect(finalJob.stdout).toBe("ran:16:input1");
    } finally {
      await workerHandle.close();
    }
  });
});
