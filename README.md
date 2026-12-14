# CodeMate

**A collaborative browser IDE for building, debugging, and interviewing together.**

Open a shared workspace, edit code in Monaco with live cursors, run it in an isolated execution service, and review AI-suggested changes before applying them.

[**Open the live demo →**](https://codemate.duckdns.org/) · [Local setup](#run-locally-with-docker) · [Architecture](#architecture) · [Tests](#tests)

[![CodeMate landing page showing the collaborative editor preview](.github/assets/codemate-landing.png)](https://codemate.duckdns.org/)

The demo is hosted on AWS EC2. The site and code execution depend on the app and runner instances being online.

## What you can do

| Feature | In the workspace |
| --- | --- |
| **Code together** | Edit shared files in Monaco with Yjs, live cursors, presence, and workspace chat. Invite teammates as editors or viewers. |
| **Switch languages** | Open persistent starter files for **Python, JavaScript, Java, C, and C++** from the toolbar. The first open seeds a runnable Hello World. Returning to the file preserves your edits, including intentionally empty files. |
| **Run and debug** | Supply standard input, inspect output and compiler errors, and revisit run history. Execution jobs run asynchronously through BullMQ and Piston. |
| **Work with AI Mate** | Ask Gemini to explain or debug code, request edit proposals, and review the diff before applying changes. Local Gemini access requires an API key. |
| **Manage a project** | Organize files and folders, work across editor tabs, create and restore checkpoints, and export the workspace as a ZIP. |
| **Run an interview** | Use a shared problem statement, manage editing and AI access, and keep interviewer notes in an interview workspace. |

## Architecture

```mermaid
flowchart LR
    Browser["Browser · React, Monaco, Yjs"]
    Web["Nginx · static UI and reverse proxy"]
    API["Express API · Socket.IO"]
    Mongo[("MongoDB · workspace and document data")]
    Redis[("Redis · queues, presence, and pub/sub")]
    Execution["Execution worker"]
    Background["Background worker"]
    Piston["Piston · separate runner on AWS"]
    Gemini["Gemini API"]

    Browser --> Web --> API
    API --> Mongo
    API --> Redis
    API --> Gemini
    Execution --> Redis
    Execution --> Mongo
    Execution --> Piston
    Background --> Redis
    Background --> Mongo
```

The frontend uses React, Vite, and Monaco. Express handles the API and Socket.IO connections. MongoDB stores workspace data and Yjs document history. Redis coordinates realtime events and BullMQ jobs across the API and workers.

The AWS deployment serves the app over HTTPS and runs Piston on a separate EC2 instance. The execution worker calls the runner over a private connection. For a new deployment, use a private runner endpoint, restrict access to the app instance, and use HTTPS with secure session cookies. The checked-in Compose file targets local development.

## Run locally with Docker

You’ll need Docker with Compose v2 and a [self-hosted Piston runner](https://github.com/engineer-man/piston) with Python, JavaScript, Java, C, and C++ runtimes installed.

1. Clone the repository and copy `Backend/.env.example` to `Backend/.env`.

   ```bash
   git clone https://github.com/Aadarsh-Sharma-7197/CodeMate.git
   cd CodeMate
   cp Backend/.env.example Backend/.env
   ```

   In PowerShell, use `Copy-Item Backend/.env.example Backend/.env`. Set `JWT_SECRET` to a strong random value. Set `AI_API_KEY` to enable AI Mate.

2. Start your Piston runner. The local [Compose configuration](compose.yaml) expects an existing Docker network named `codemate-piston_default` with Piston reachable as `piston:2000`. If your runner uses a different network or hostname, adjust the external network name and execution worker URL for your setup. You can check that the expected network exists with `docker network inspect codemate-piston_default`.

3. Build the backend image and start the stack.

   ```bash
   docker build -t codemate-backend:local ./Backend
   docker compose up -d --build
   docker compose ps
   ```

   Open [http://localhost:8080](http://localhost:8080/) and check [API readiness](http://localhost:8080/api/v1/ready). The API also listens on localhost port `3001`. MongoDB and Redis are internal to the stack and use named volumes.

4. Create an account, open a workspace, and try **Language → Python → Run**.

## Develop without Compose

Use Node.js 24, MongoDB, and Redis. Configure `Backend/.env` for your local services. For Piston execution, set `EXECUTION_PROVIDER=piston`, `EXECUTION_API_URL` to the runner’s base URL, and `EXECUTION_TIMEOUT_MS` within the runner’s configured limit.

```bash
npm --prefix Backend ci
npm --prefix Frontend ci
```

Run these commands in separate terminals from the repository root.

| Command | Process |
| --- | --- |
| `npm --prefix Backend start` | API and Socket.IO on port `3000` |
| `npm --prefix Backend run worker:execution` | Code execution jobs |
| `npm --prefix Backend run worker:background` | Background jobs |
| `npm --prefix Frontend run dev` | Vite development server on port `5173` |

The frontend defaults to the API and Socket.IO at `http://localhost:3000`. See [Frontend/.env.example](Frontend/.env.example) for overrides.

## Tests

Backend integration tests require MongoDB and Redis. Point `TEST_MONGODB_URI` at a **dedicated test database** because the suite clears test collections. Use a separate Redis instance or test database via `TEST_REDIS_URL`.

```bash
npm --prefix Backend test
npm --prefix Backend run test:distributed
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

## License

[MIT](LICENSE)
