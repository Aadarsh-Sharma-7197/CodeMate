# CodeMate

**CodeMate is a collaborative browser IDE where teams write, run, and review code in the same workspace.** It combines Monaco and live multi-user editing with queued code execution, Gemini-assisted reviews, and tools for technical interviews.

![CodeMate landing page with the workspace invitation form and product preview](.github/assets/codemate-landing.png)

## Key features

| Feature | What you can do |
| --- | --- |
| Real-time collaboration | Edit a shared file with live cursors and presence, discuss changes in workspace chat, and invite teammates with editor or viewer access. |
| Persistent language switcher | Open dedicated starter files for **Python, JavaScript, Java, C, and C++**. The first open creates a runnable Hello World file. Switching back reopens the same file with its edits, even if you intentionally emptied it. |
| Code execution | Run the active editor snapshot with optional standard input, inspect output and compiler errors, and revisit execution history. |
| AI Mate | Ask Gemini to explain code or diagnose a run. Review proposed edits in a diff before applying them. |
| Project tools | Manage files and folders, use multiple editor tabs, capture and restore checkpoints, and export a workspace as a ZIP. |
| Interview mode | Share a problem statement and manage editing and AI access. Interviewers can keep private notes. |

## Editor workflow

1. Create a workspace and choose **Standard IDE** or **Interview & Mentoring**. Invite another person if you want to collaborate.
2. Open a file from the explorer or choose a language from the toolbar. Language starters are regular workspace files, so they appear in the explorer and can be edited in Monaco.
3. Add input on the **Input** tab if the program reads from standard input, then select **Run**. Check **Output**, **Problems**, or **History** for the result.
4. Save a checkpoint before a larger change. If you ask AI Mate for a fix, inspect the proposed diff before applying it.

![CodeMate workspace with a Python file open in Monaco, the language selector, and a completed run in the output panel](.github/assets/codemate-workspace.png)

| Executable language | File extension |
| --- | --- |
| Python | `.py` |
| JavaScript | `.js` |
| Java | `.java` |
| C | `.c` |
| C++ | `.cpp` |

## System architecture

```mermaid
flowchart LR
    Browser["Browser: React, Monaco, Yjs client"]
    Gemini["Gemini API"]
    subgraph App["Application EC2 instance"]
        Ingress["HTTPS entry point"]
        Web["NGINX: static UI and reverse proxy"]
        API["Express: REST and Socket.IO, Yjs document manager"]
        Mongo[("MongoDB: workspaces, documents, execution records")]
        Redis[("Redis: BullMQ, presence, pub/sub")]
        Execution["Execution worker"]
        Background["Background worker"]
    end
    subgraph Runner["Separate private EC2 runner"]
        Piston["Piston: language runtimes"]
    end

    Browser -->|"HTTPS and WebSocket"| Ingress
    Ingress --> Web
    Web -->|"API and Socket.IO"| API
    API --> Mongo
    API <--> Redis
    API -->|"AI requests"| Gemini
    Execution <--> Redis
    Execution --> Mongo
    Execution -->|"Private connection"| Piston
    Background <--> Redis
    Background --> Mongo
```

- **Editor sync.** Monaco binds each open document to Yjs. Socket.IO carries document updates and presence. Redis distributes events between server instances. MongoDB persists document snapshots and incremental updates so files can be reopened.
- **Execution.** Express stores the submitted source snapshot and queues a job through BullMQ. The execution worker invokes Piston and saves the result. The background worker handles document compaction and ZIP export jobs.
- **AI.** The API builds request context and calls Gemini. The browser displays the resulting response or proposed diff.

## Run Code sequence

```mermaid
sequenceDiagram
    actor U as Developer
    participant UI as React / Monaco
    participant API as Express API
    participant DB as MongoDB
    participant Q as Redis / BullMQ
    participant W as Execution worker
    participant P as Piston runner

    U->>UI: Select Run
    UI->>UI: Capture the active editor text, file, language, and stdin
    UI->>API: Submit execution
    API->>DB: Save source snapshot and queued job
    API->>Q: Enqueue execution job
    API-->>UI: Return job ID
    Q-->>W: Deliver queued job
    W->>DB: Load source snapshot and mark job running
    W->>P: Execute source in the selected runtime
    P-->>W: Return output, diagnostics, and exit status
    W->>DB: Save result
    W-->>Q: Publish completion event
    Q-->>API: Forward completion event
    API-->>UI: Notify workspace over Socket.IO
    UI->>API: Poll the submitted job ID
    API->>DB: Read the job status and result
    API-->>UI: Return result for that run
```

## Project layout

```text
CodeMate/
├── .github/assets/         README screenshots
├── Backend/
│   ├── src/
│   │   ├── app.js          Express application and routes
│   │   ├── server.js       HTTP and Socket.IO startup
│   │   ├── config/         Environment schema and logging
│   │   ├── database/       Mongoose connection and models
│   │   ├── infrastructure/ Redis and metrics
│   │   ├── modules/        Auth, workspaces, files, collaboration, AI, execution
│   │   ├── queues/         BullMQ queue definitions
│   │   ├── sockets/        Socket.IO handlers
│   │   └── workers/        Execution and background processes
│   ├── scripts/            Collaboration load test
│   ├── tests/              Backend integration and distributed tests
│   ├── .env.example        Backend configuration template
│   └── Dockerfile          Shared backend image
├── Frontend/
│   ├── src/
│   │   ├── app/            Router and app providers
│   │   ├── features/       Editor, collaboration, execution, AI, and other UI
│   │   ├── pages/          Landing, authentication, dashboard, and workspace
│   │   ├── services/       HTTP and Socket.IO clients
│   │   └── stores/         Client state
│   ├── Dockerfile          Vite build and NGINX runtime
│   └── nginx.conf          SPA routing and API/WebSocket proxy
├── compose.yaml           Local application stack
└── README.md
```

## Technology stack

| Layer | Tools |
| --- | --- |
| Web interface | React 19, Vite, Tailwind CSS, Monaco Editor |
| Client state and requests | Zustand, TanStack Query |
| Real-time collaboration | Yjs, y-monaco, Socket.IO, Redis adapter |
| API and persistence | Node.js, Express, Mongoose, MongoDB 7 |
| Background work | Redis 7, BullMQ, separate execution and background workers |
| External services | Piston for execution, Gemini for AI Mate |
| Packaging and hosting | Docker Compose, NGINX, AWS EC2 |

## Run locally with Docker

Run these steps from the repository root with Docker Compose v2 available and host ports `8080` and `3001` free. The checked-in stack starts the web app, API, both workers, MongoDB, and Redis. It expects Piston to be running separately on the same Docker engine.

1. Copy the backend environment template. In PowerShell, use `Copy-Item Backend/.env.example Backend/.env`.

   ```bash
   cp Backend/.env.example Backend/.env
   ```

   Replace the example `JWT_SECRET` with a long random value. Set `AI_API_KEY` if you want to use Gemini locally.

2. Start a self-hosted Piston runner with the five execution runtimes installed. The checked-in Compose configuration expects the external network `codemate-piston_default` and a runner on that network with the alias `piston` and port `2000`. If you use a different network or alias, update your local Compose settings accordingly.

   ```bash
   docker network inspect codemate-piston_default
   ```

3. Validate the configuration, build the shared backend image, and start the stack.

   ```bash
   docker compose config --quiet
   docker build -t codemate-backend:local ./Backend
   docker compose up -d --build
   docker compose ps
   ```

4. Open localhost on port **8080**. The `/api/v1/ready` path on that port checks API, MongoDB, and Redis readiness. For a functional check, create a workspace, choose **Python** from the language dropdown, and run the starter. When the runner is configured, the output is `Hello, World!`.

| Service | Local access |
| --- | --- |
| Web and proxy | Host port `8080` |
| API | Host port `3001`, container port `3000` |
| MongoDB and Redis | Compose network only, backed by named volumes |
| Piston | External Docker network used by the execution worker |

## Configuration

Use `Backend/.env.example` as the template. Keep credentials and deployment-specific settings in ignored local environment files. The following values are placeholders.

```dotenv
JWT_SECRET=<long-random-session-secret>
AI_API_KEY=<optional-gemini-api-key>
AI_MODEL=gemini-2.5-flash
```

| Setting | How it is used |
| --- | --- |
| `MONGODB_URI`, `REDIS_URL` | Set for each backend process. Compose supplies its own service addresses. |
| `CORS_ORIGIN`, `COOKIE_SECURE` | Set the browser origin and cookie behavior. Local Compose uses localhost on port `8080` with HTTP cookies. Use the HTTPS app origin and secure cookies for deployment. |
| `EXECUTION_PROVIDER`, `EXECUTION_API_URL`, `EXECUTION_TIMEOUT_MS` | Set the worker's execution backend, runner base address, and timeout in milliseconds. Local Compose selects Piston and uses a 3,000 ms timeout. |
| `VITE_API_URL`, `VITE_SOCKET_URL` | Set the browser-facing API base and Socket.IO origin at frontend build time. The API base includes `/api/v1`. |
| `AI_API_KEY`, `AI_MODEL` | Enable Gemini-backed AI features and choose the model. |

### Develop without Compose

Use Node.js 24, a running MongoDB and Redis, and a configured `Backend/.env`. Run `npm --prefix Backend ci` and `npm --prefix Frontend ci`, then start the processes in separate terminals.

| Command | Process |
| --- | --- |
| `npm --prefix Backend start` | REST API and Socket.IO on port `3000` by default |
| `npm --prefix Backend run worker:execution` | Execution worker |
| `npm --prefix Backend run worker:background` | Compaction and export worker |
| `npm --prefix Frontend run dev` | Vite dev server on port `5173` by default |

## Testing

Backend integration tests need MongoDB and Redis. Use `TEST_MONGODB_URI` for a **dedicated test database** because test setup clears collections. Point `TEST_REDIS_URL` to a dedicated Redis instance or test database.

```bash
npm --prefix Backend test
npm --prefix Backend run test:distributed
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

Backend suites cover workspace access, Yjs collaboration, file persistence, execution, and distributed behavior. The frontend regression tests cover Monaco/Yjs line-ending handling for starter files.

## AWS deployment

The deployed setup uses two EC2 instances. The application instance serves the browser app over HTTPS and runs the API, workers, MongoDB, and Redis. The execution worker sends code to Piston over a private connection on the separate runner instance. Gemini requests originate from the API.

Deployment smoke checks confirmed that a Java program ran through Piston and AI Mate received a Gemini response. Demo availability depends on the app and runner instances being online. The checked-in Compose file documents the local stack. Host addresses, credentials, and deployment overrides are deployed separately.

## License

CodeMate is released under the MIT License. The full license text is in the repository’s `LICENSE` file.
