import { env } from "../../config/env.js";

const MAX_OUTPUT_CHARS = 65_536;

function truncateOutput(str) {
  if (!str) return "";
  if (str.length <= MAX_OUTPUT_CHARS) return str;
  return `${str.slice(0, MAX_OUTPUT_CHARS)}\n... [output truncated at 64KB]`;
}

const JUDGE0_LANG_MAP = {
  javascript: 93, // Node.js 18.15.0
  python: 71,     // Python 3.8.1
  java: 91,       // JDK 17.0.6
  c: 50,          // GCC 9.2.0
  cpp: 54,        // G++ 9.2.0
};

function toBase64(str) {
  return Buffer.from(str || "", "utf8").toString("base64");
}

function fromBase64(b64) {
  if (!b64) return "";
  return Buffer.from(b64, "base64").toString("utf8");
}

function mapJudge0Status(statusId) {
  switch (statusId) {
    case 1:
    case 2:
      return "RUNNING";
    case 3:
      return "COMPLETED";
    case 4:
      return "COMPLETED"; // Wrong answer (not used without expected_output, treated as completed)
    case 5:
      return "TIME_LIMIT_EXCEEDED";
    case 6:
      return "COMPILATION_ERROR";
    case 7:
    case 8:
    case 9:
    case 10:
    case 11:
    case 12:
      return "RUNTIME_ERROR";
    default:
      return "INTERNAL_ERROR";
  }
}

export class Judge0Adapter {
  constructor(config = env) {
    this.apiUrl = config.EXECUTION_API_URL.replace(/\/$/, "");
    this.apiKey = config.EXECUTION_API_KEY;
    this.apiHost = config.EXECUTION_API_HOST;
    this.timeoutMs = config.EXECUTION_TIMEOUT_MS;
    this.memoryLimitKb = config.EXECUTION_MEMORY_LIMIT_KB;
  }

  async execute({ language, sourceCode, stdin }) {
    const languageId = JUDGE0_LANG_MAP[language];
    if (!languageId) {
      throw new Error(`Unsupported execution language for Judge0: ${language}`);
    }

    if (this.apiUrl.includes("rapidapi.com") && !this.apiKey) {
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr:
          "Code execution provider is not configured. Set EXECUTION_API_KEY for RapidAPI Judge0 or point EXECUTION_API_URL to a self-hosted Judge0/Piston instance.",
        compileOutput: "",
        exitCode: null,
        executionTimeMs: null,
        memoryKb: null,
        externalId: null,
      };
    }

    const headers = {
      "Content-Type": "application/json",
    };
    if (this.apiKey) {
      headers["x-rapidapi-key"] = this.apiKey;
      if (this.apiHost) headers["x-rapidapi-host"] = this.apiHost;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs + 5000);

    try {
      const response = await fetch(
        `${this.apiUrl}/submissions?base64_encoded=true&wait=true`,
        {
          method: "POST",
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            language_id: languageId,
            source_code: toBase64(sourceCode),
            stdin: toBase64(stdin),
            cpu_time_limit: Math.max(1, Math.floor(this.timeoutMs / 1000)),
            memory_limit: this.memoryLimitKb,
          }),
        }
      );

      if (!response.ok) {
        const errText = await response.text();
        return {
          status: "INTERNAL_ERROR",
          stdout: "",
          stderr: `Execution provider returned HTTP ${response.status}: ${truncateOutput(errText)}`,
          compileOutput: "",
          exitCode: null,
          executionTimeMs: null,
          memoryKb: null,
          externalId: null,
        };
      }

      const data = await response.json();
      const status = mapJudge0Status(data.status?.id);
      const timeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : null;

      return {
        status,
        stdout: truncateOutput(fromBase64(data.stdout)),
        stderr: truncateOutput(fromBase64(data.stderr) || data.message || ""),
        compileOutput: truncateOutput(fromBase64(data.compile_output)),
        exitCode: data.exit_code ?? null,
        executionTimeMs: Number.isFinite(timeMs) ? timeMs : null,
        memoryKb: data.memory ?? null,
        externalId: data.token || null,
      };
    } catch (err) {
      return {
        status: err.name === "AbortError" ? "TIME_LIMIT_EXCEEDED" : "INTERNAL_ERROR",
        stdout: "",
        stderr: err.name === "AbortError" ? "Execution request timed out" : err.message,
        compileOutput: "",
        exitCode: null,
        executionTimeMs: null,
        memoryKb: null,
        externalId: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

const PISTON_LANG_MAP = {
  javascript: { language: "javascript", version: "*" },
  python: { language: "python", version: "*" },
  java: { language: "java", version: "*" },
  c: { language: "c", version: "*" },
  cpp: { language: "c++", version: "*" },
};

export class PistonAdapter {
  constructor(config = env) {
    this.apiUrl = config.EXECUTION_API_URL.replace(/\/$/, "");
    this.apiKey = config.EXECUTION_API_KEY;
    this.timeoutMs = config.EXECUTION_TIMEOUT_MS;
    this.memoryLimitKb = config.EXECUTION_MEMORY_LIMIT_KB;
  }

  async execute({ language, sourceCode, stdin }) {
    const langCfg = PISTON_LANG_MAP[language];
    if (!langCfg) {
      throw new Error(`Unsupported execution language for Piston: ${language}`);
    }

    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers.Authorization = this.apiKey;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs + 5000);

    try {
      const response = await fetch(`${this.apiUrl}/api/v2/execute`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          language: langCfg.language,
          version: langCfg.version,
          files: [{ content: sourceCode }],
          stdin: stdin || "",
          run_timeout: this.timeoutMs,
          compile_timeout: this.timeoutMs,
          run_memory_limit: this.memoryLimitKb * 1024,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return {
          status: "INTERNAL_ERROR",
          stdout: "",
          stderr: `Piston returned HTTP ${response.status}: ${truncateOutput(errText)}`,
          compileOutput: "",
          exitCode: null,
          executionTimeMs: null,
          memoryKb: null,
          externalId: null,
        };
      }

      const data = await response.json();
      if (data.compile && data.compile.code !== 0) {
        return {
          status: "COMPILATION_ERROR",
          stdout: truncateOutput(data.compile.stdout),
          stderr: truncateOutput(data.compile.stderr),
          compileOutput: truncateOutput(data.compile.output || data.compile.stderr),
          exitCode: data.compile.code,
          executionTimeMs: null,
          memoryKb: null,
          externalId: null,
        };
      }

      const run = data.run || {};
      let status = "COMPLETED";
      if (run.signal === "SIGKILL" || run.status === "TO") {
        status = "TIME_LIMIT_EXCEEDED";
      } else if (run.code && run.code !== 0) {
        status = "RUNTIME_ERROR";
      }

      return {
        status,
        stdout: truncateOutput(run.stdout),
        stderr: truncateOutput(run.stderr),
        compileOutput: "",
        exitCode: run.code ?? 0,
        executionTimeMs: null,
        memoryKb: null,
        externalId: null,
      };
    } catch (err) {
      return {
        status: err.name === "AbortError" ? "TIME_LIMIT_EXCEEDED" : "INTERNAL_ERROR",
        stdout: "",
        stderr: err.name === "AbortError" ? "Execution request timed out" : err.message,
        compileOutput: "",
        exitCode: null,
        executionTimeMs: null,
        memoryKb: null,
        externalId: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createExecutionAdapter(config = env) {
  if (config.EXECUTION_PROVIDER === "piston") {
    return new PistonAdapter(config);
  }
  return new Judge0Adapter(config);
}
