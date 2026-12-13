import { spawn } from "child_process";
import { io as ioClient } from "socket.io-client";
import * as Y from "yjs";

const STAGES = [10, 25, 50, 100];
const MONGODB_URI = process.env.LOAD_TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/codemate_load";
const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function startInstance(port, instanceId) {
  const child = spawn("node", ["src/server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      INSTANCE_ID: instanceId,
      MONGODB_URI,
      REDIS_URL,
      JWT_SECRET: "load-test-secret-at-least-32-characters-long",
      CORS_ORIGIN: "http://localhost:5173",
      LOG_LEVEL: "error",
    },
    stdio: "ignore",
  });

  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/ready`);
      if (res.ok) return child;
    } catch {
      // Wait
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill("SIGKILL");
  throw new Error(`Instance ${instanceId} failed to start`);
}

async function apiCall(port, path, { method = "GET", body, cookie } = {}) {
  const start = performance.now();
  const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
    method,
    headers: {
      "X-Requested-With": "XMLHttpRequest",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const latencyMs = performance.now() - start;
  const setCookie = res.headers.get("set-cookie");
  const data = await res.json();
  return {
    status: res.status,
    data,
    latencyMs,
    cookie: setCookie ? setCookie.split(";")[0] : cookie,
  };
}

async function runStage(ports, clientCount) {
  const suffix = `${Date.now()}_${clientCount}`;
  const owner = await apiCall(ports[0], "/auth/register", {
    method: "POST",
    body: {
      username: `load_owner_${suffix}`,
      displayName: "Load Owner",
      email: `load_owner_${suffix}@example.com`,
      password: "Password123!",
    },
  });

  const ws = await apiCall(ports[0], "/workspaces", {
    method: "POST",
    cookie: owner.cookie,
    body: { name: `Load WS ${clientCount}` },
  });
  const workspaceId = ws.data.data.workspace.id;
  const files = await apiCall(ports[0], `/workspaces/${workspaceId}/files`, {
    cookie: owner.cookie,
  });
  const fileId = files.data.data.files[0].id;

  const inv = await apiCall(ports[0], `/workspaces/${workspaceId}/invitations`, {
    method: "POST",
    cookie: owner.cookie,
    body: { role: "EDITOR", maxUses: null },
  });
  const inviteToken = inv.data.data.invitation.token;

  const apiLatencies = [];
  const updateLatencies = [];
  let wsSuccess = 0;
  let errors = 0;

  const clients = [];
  const BATCH_SIZE = 10;

  for (let startIdx = 0; startIdx < clientCount; startIdx += BATCH_SIZE) {
    const batch = [];
    for (let i = startIdx; i < Math.min(clientCount, startIdx + BATCH_SIZE); i++) {
      batch.push(
        (async () => {
          const port = ports[i % ports.length];
          try {
            const reg = await apiCall(port, "/auth/register", {
              method: "POST",
              body: {
                username: `ld_${suffix}_${i}`,
                displayName: `User ${i}`,
                email: `ld_${suffix}_${i}@example.com`,
                password: "Password123!",
              },
            });
            apiLatencies.push(reg.latencyMs);

            const acc = await apiCall(port, `/invitations/${inviteToken}/accept`, {
              method: "POST",
              cookie: reg.cookie,
              body: {},
            });
            apiLatencies.push(acc.latencyMs);

            const socket = await new Promise((resolve, reject) => {
              const s = ioClient(`http://127.0.0.1:${port}`, {
                extraHeaders: { cookie: reg.cookie },
                transports: ["websocket"],
                forceNew: true,
              });
              s.on("connect", () => resolve(s));
              s.on("connect_error", reject);
            });
            wsSuccess += 1;

            const doc = new Y.Doc();
            await new Promise((resolve) => {
              socket.emit("doc:join", { workspaceId, fileId }, (res) => {
                if (res?.initialState) Y.applyUpdate(doc, new Uint8Array(res.initialState), "remote");
                resolve();
              });
            });

            socket.on("doc:sync-update", ({ update }) => {
              Y.applyUpdate(doc, new Uint8Array(update), "remote");
            });

            clients.push({ socket, doc });
          } catch {
            errors += 1;
          }
        })()
      );
    }
    await Promise.all(batch);
  }

  // Every client sends 2 edits concurrently
  await Promise.all(
    clients.flatMap(({ socket, doc }, idx) =>
      [0, 1].map(
        (step) =>
          new Promise((resolve) => {
            const t0 = performance.now();
            const h = (upd, origin) => {
              if (origin === "local") {
                socket.emit("doc:sync-update", { fileId, update: Buffer.from(upd) }, () => {
                  updateLatencies.push(performance.now() - t0);
                  resolve();
                });
              }
            };
            doc.on("update", h);
            doc.transact(() => doc.getText("monaco").insert(0, `//c${idx}-${step}\n`), "local");
            doc.off("update", h);
          })
      )
    )
  );

  await new Promise((r) => setTimeout(r, 400));

  const baseline = clients[0]?.doc.getText("monaco").toString() || "";
  const convergedCount = clients.filter(
    ({ doc }) => doc.getText("monaco").toString() === baseline
  ).length;

  for (const { socket, doc } of clients) {
    socket.disconnect();
    doc.destroy();
  }

  apiLatencies.sort((a, b) => a - b);
  updateLatencies.sort((a, b) => a - b);

  return {
    instances: ports.length,
    clients: clientCount,
    wsSuccessRate: `${((wsSuccess / clientCount) * 100).toFixed(1)}%`,
    convergenceRate: `${((convergedCount / Math.max(1, clients.length)) * 100).toFixed(1)}%`,
    apiP50Ms: Number(percentile(apiLatencies, 50).toFixed(1)),
    apiP95Ms: Number(percentile(apiLatencies, 95).toFixed(1)),
    apiP99Ms: Number(percentile(apiLatencies, 99).toFixed(1)),
    yjsAckP50Ms: Number(percentile(updateLatencies, 50).toFixed(1)),
    yjsAckP95Ms: Number(percentile(updateLatencies, 95).toFixed(1)),
    errors,
  };
}

async function main() {
  const results = [];

  // Single instance benchmark
  const p1 = await startInstance(3201, "load-single");
  try {
    for (const stage of STAGES) {
      results.push(await runStage([3201], stage));
    }
  } finally {
    p1.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 500));
  }

  // Two-instance benchmark
  const [pA, pB] = await Promise.all([
    startInstance(3202, "load-a"),
    startInstance(3203, "load-b"),
  ]);
  try {
    for (const stage of STAGES) {
      results.push(await runStage([3202, 3203], stage));
    }
  } finally {
    pA.kill("SIGTERM");
    pB.kill("SIGTERM");
  }

  console.table(results);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
