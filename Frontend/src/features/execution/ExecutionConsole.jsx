import { useQuery } from "@tanstack/react-query";
import { Copy, Play, RotateCw, Sparkles, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { useIdeStore } from "../../stores/ideStore.js";
import { workspaceIdeApi } from "../files/workspaceIdeApi.js";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { toast } from "../../stores/toastStore.js";

const STATUS_BADGE = {
  COMPLETED: "bg-[var(--brand-green)]",
  COMPILATION_ERROR: "bg-[var(--brand-pink)]",
  RUNTIME_ERROR: "bg-[var(--brand-pink)]",
  TIME_LIMIT_EXCEEDED: "bg-[var(--brand-yellow)]",
  INTERNAL_ERROR: "bg-[var(--brand-pink)]",
  QUEUED: "bg-[var(--brand-blue)]",
};

export function ExecutionConsole({ workspaceId, files, canEdit, isRunning, onRun, onFixWithAi }) {
  const {
    bottomTab,
    setBottomTab,
    isBottomOpen,
    toggleBottomPanel,
    stdin,
    setStdin,
    lastExecution,
    setLastExecution,
  } = useIdeStore();

  const { data: history = [] } = useQuery({
    queryKey: ["executions", workspaceId],
    queryFn: async () => (await workspaceIdeApi.listExecutions(workspaceId)).data.jobs,
  });
  const executionFile = files.find((file) => file.id === lastExecution?.fileId);

  const handleCopy = async () => {
    const text = [lastExecution?.compileOutput, lastExecution?.stdout, lastExecution?.stderr]
      .filter(Boolean)
      .join("\n");
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast({ title: "Output copied", variant: "info" });
  };

  const hasError =
    lastExecution &&
    (lastExecution.status === "COMPILATION_ERROR" ||
      lastExecution.status === "RUNTIME_ERROR" ||
      Boolean(lastExecution.stderr) ||
      Boolean(lastExecution.compileOutput));

  return (
    <div className="h-full flex flex-col bg-[var(--surface)] border-t-2 border-[var(--border)]">
      <div className="h-10 px-3 border-b-2 border-[var(--border)] bg-[var(--background)] flex items-center justify-between shrink-0 gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {[
            { id: "output", label: "Output" },
            { id: "input", label: "Input" },
            { id: "problems", label: "Problems" },
            { id: "history", label: "History" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setBottomTab(tab.id)}
              className={`px-2.5 py-1 text-xs font-bold rounded border transition-colors ${
                bottomTab === tab.id && isBottomOpen
                  ? "bg-[var(--brand-yellow)] border-[var(--border)] text-[var(--ink)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasError && onFixWithAi && (
            <BrutalistButton
              size="sm"
              variant="pink"
              onClick={() => onFixWithAi(lastExecution)}
            >
              <Sparkles className="w-3 h-3" />
              <span>Fix with AI</span>
            </BrutalistButton>
          )}
          {canEdit && (
            <BrutalistButton size="sm" variant="green" disabled={isRunning} onClick={onRun}>
              {isRunning ? <RotateCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
              <span>{isRunning ? "Running" : "Run"}</span>
            </BrutalistButton>
          )}
          <button
            type="button"
            title="Copy output"
            onClick={handleCopy}
            className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Clear output"
            onClick={() => setLastExecution(null)}
            className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={isBottomOpen ? "Collapse console" : "Expand console"}
            onClick={toggleBottomPanel}
            className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            {isBottomOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isBottomOpen && (
        <div className="flex-1 min-h-0 overflow-auto p-3 bg-[var(--surface)] font-mono text-xs">
          {bottomTab === "output" && (
            <div>
              {!lastExecution ? (
                <p className="text-[var(--muted)]">
                  {isRunning ? "Submitting run…" : "Execution console ready. Click Run to execute the active file."}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3 text-[11px] pb-1.5 border-b border-[var(--border)]/15">
                    <span
                      className={`px-2 py-0.5 rounded border border-[var(--border)] font-bold ${
                        STATUS_BADGE[lastExecution.status] || "bg-[var(--background)]"
                      }`}
                    >
                      {lastExecution.status}
                    </span>
                    <span>{executionFile?.name ?? lastExecution.language}</span>
                    {lastExecution.executionTimeMs !== null && (
                      <span className="text-[var(--muted)]">{lastExecution.executionTimeMs} ms</span>
                    )}
                    {lastExecution.memoryKb !== null && (
                      <span className="text-[var(--muted)]">{lastExecution.memoryKb} KB</span>
                    )}
                  </div>
                  {lastExecution.stdout && (
                    <pre className="text-[var(--ink)] whitespace-pre-wrap">{lastExecution.stdout}</pre>
                  )}
                  {lastExecution.stderr && (
                    <pre className="text-[var(--error)] whitespace-pre-wrap">{lastExecution.stderr}</pre>
                  )}
                  {!lastExecution.stdout && !lastExecution.stderr && !lastExecution.compileOutput && (
                    <p className="text-[var(--muted)]">(No output)</p>
                  )}
                </div>
              )}
            </div>
          )}

          {bottomTab === "input" && (
            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Enter standard input (stdin) for your program..."
              className="w-full h-full min-h-[100px] bg-transparent text-[var(--ink)] outline-none resize-none"
            />
          )}

          {bottomTab === "problems" && (
            <div>
              {lastExecution?.compileOutput || lastExecution?.stderr ? (
                <pre className="text-[var(--error)] whitespace-pre-wrap">
                  {lastExecution.compileOutput || lastExecution.stderr}
                </pre>
              ) : (
                <p className="text-[var(--muted)]">No compilation or runtime errors.</p>
              )}
            </div>
          )}

          {bottomTab === "history" && (
            <div className="flex flex-col gap-1.5">
              {history.length === 0 ? (
                <p className="text-[var(--muted)]">No execution history yet.</p>
              ) : (
                history.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => {
                      setLastExecution(job);
                      setBottomTab("output");
                    }}
                    className="text-left flex items-center justify-between px-2.5 py-1.5 rounded-lg border-2 border-[var(--border)] bg-[var(--background)] hover:bg-[var(--brand-yellow)]/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{job.status}</span>
                      <span className="text-[var(--muted)]">{job.language}</span>
                    </div>
                    <span className="text-[var(--muted)] text-[11px]">
                      {new Date(job.createdAt).toLocaleTimeString()}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
