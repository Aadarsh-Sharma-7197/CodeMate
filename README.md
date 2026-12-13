# CodeMate — Better code. Together.

**CodeMate** is a horizontally scalable, AI-powered, real-time collaborative browser IDE with a retro-illustrated neo-brutalist brand identity.

## Architecture

```mermaid
flowchart TB
  Clients["Browser Clients (React 19 + Monaco + Yjs)"]
  LB["Reverse Proxy / Load Balancer"]
  API1["Backend Instance A (Express + Socket.IO + DocManager)"]
  API2["Backend Instance B (Express + Socket.IO + DocManager)"]
  Redis[("Redis 7 (Pub/Sub + Presence + Rate Limits + BullMQ)")]
  Mongo[("MongoDB 7 (Authoritative Store)")]
  ExecW["Execution Worker (worker:execution)"]
  BgW["Background Worker (worker:background)"]

  Clients -->|"HTTPS / WSS"| LB
  LB --> API1
  LB --> API2
  API1 <--> Redis
  API2 <--> Redis
  API1 --> Mongo
  API2 --> Mongo
  Redis -->|"BullMQ"| ExecW
  Redis -->|"BullMQ"| BgW
  ExecW --> Mongo
  BgW --> Mongo
```

## Core Capabilities

- **Distributed Real-Time CRDT Collaboration**: Multiple backend instances synchronize Yjs binary updates over Redis Pub/Sub (`cm:collab:doc:<fileId>`), with atomic MongoDB sequence allocation (`WorkspaceFile.nextDocSeq`), fenced snapshot compaction, and `@socket.io/redis-adapter` for cross-instance chat, file tree, presence, and permission updates.
- **Asynchronous BullMQ Workers**: Code execution (`worker:execution`) and Yjs compaction / large ZIP exports (`worker:background`) run in independently scalable worker processes with a MongoDB outbox reconciler.
- **AI Mate**: Powered by `@google/genai` (`gemini-2.5-flash`) with SSE streaming, workspace context builder (excluding `.env` and secret files), `"Explain with AI Mate"`, `"Fix with AI"`, Monaco `DiffEditor` human approval, and interview `aiPolicy` controls.
- **Distributed Controls & Observability**: Redis-backed rate limiting, distributed AI concurrency limits, selective cache-aside, Pino structured logging with `X-Request-Id`, `/ready` (MongoDB + Redis), and `prom-client` `/metrics`.

## Independent Process Startup

```bash
# 1. Start API + Socket.IO instances (single or multiple ports)
cd Backend
PORT=3000 INSTANCE_ID=api-1 npm start
PORT=3001 INSTANCE_ID=api-2 npm start

# 2. Start independent BullMQ workers
npm run worker:execution
npm run worker:background

# 3. Start or build Frontend
cd ../Frontend
npm run dev    # dev server on :5173
npm run build  # production static bundle
```

## Testing & Benchmarks

```bash
# Backend unit, integration, AI & 2-instance distributed tests
cd Backend && npm test

# Distributed multi-instance test only
cd Backend && npm run test:distributed

# Reproducible Socket.IO + Yjs load test (10 -> 100 clients, 1 vs 2 instances)
cd Backend && npm run test:load

# Frontend lint & production build
cd Frontend && npm run lint && npm run build
```

Measured local benchmark results (1 vs 2 instances, up to 100 concurrent Yjs collaborators, 100% convergence, 0 errors) are recorded in [docs/performance-results.md](docs/performance-results.md).

## Documentation

- [Scalability Audit](docs/scalability-audit.md) · [Scalability Plan](docs/scalability-plan.md)
- [Distributed Architecture](docs/distributed-architecture.md) · [Redis Architecture](docs/redis-architecture.md)
- [Distributed Collaboration](docs/distributed-collaboration.md) · [Document Persistence](docs/document-persistence.md)
- [Queue & Worker Architecture](docs/queue-architecture.md) · [Failure Recovery](docs/failure-recovery.md)
- [Observability](docs/observability.md) · [Load Testing](docs/load-testing.md) · [Performance Results](docs/performance-results.md)
- [Scalability Handover](docs/scalability-handover.md)
- [Design Direction](docs/design-direction.md) · [AI Architecture](docs/ai-architecture.md) · [API Contract](docs/api-contract.md)

## License

[MIT](LICENSE)
