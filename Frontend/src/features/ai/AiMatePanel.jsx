import { useEffect, useRef, useState } from "react";
import {
  Copy,
  FileDiff,
  Plus,
  RotateCw,
  Send,
  Share2,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { ByteMascot } from "../../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { aiApi } from "./aiApi.js";
import { toast } from "../../stores/toastStore.js";

function renderFormattedMessage(text, onCopyCode) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const firstNewline = part.indexOf("\n");
      const lang = firstNewline > 3 ? part.slice(3, firstNewline).trim() : "";
      const code = firstNewline > -1 ? part.slice(firstNewline + 1, -3) : part.slice(3, -3);
      if (lang === "json:proposal") return null;

      return (
        <div
          key={idx}
          className="my-2 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] overflow-hidden"
        >
          <div className="px-2.5 py-1 border-b border-[var(--border)]/20 bg-[var(--background)] flex items-center justify-between text-[10px] font-mono font-bold">
            <span>{lang || "code"}</span>
            <button
              type="button"
              onClick={() => onCopyCode(code)}
              className="flex items-center gap-1 hover:underline"
            >
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </button>
          </div>
          <pre className="p-2.5 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
            {code}
          </pre>
        </div>
      );
    }
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {part}
      </span>
    );
  });
}

export function AiMatePanel({
  workspace,
  activeFile,
  selectedCode,
  lastExecution,
  canEdit,
  pendingPromptRequest,
  onClearPendingPrompt,
  onShareToChat,
  onOpenDiffModal,
}) {
  const [conversations, setConversations] = useState([]);
  const [activeConvoId, setActiveConvoId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [explainLevel, setExplainLevel] = useState("intermediate");
  const [includeActiveFile, setIncludeActiveFile] = useState(true);
  const [includeError, setIncludeError] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  const loadConversations = async () => {
    try {
      const res = await aiApi.listConversations(workspace.id);
      setConversations(res.data.conversations);
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    loadConversations();
  }, [workspace.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamText]);

  const selectConversation = async (id) => {
    setActiveConvoId(id);
    if (!id) {
      setMessages([]);
      return;
    }
    try {
      const res = await aiApi.getConversation(id);
      setMessages(res.data.messages);
    } catch (err) {
      toast({ title: "Could not load conversation", description: err.message, variant: "error" });
    }
  };

  const runAiRequest = async ({
    text,
    action = "chat",
    selCode = selectedCode,
    execId = includeError ? lastExecution?.id : null,
  }) => {
    if (!text.trim() || isStreaming) return;
    if (workspace.aiPolicy === "DISABLED") {
      toast({ title: "AI Mate is disabled", description: "Workspace owner disabled AI for this session.", variant: "warning" });
      return;
    }

    const userBubble = {
      id: `local-${Date.now()}`,
      role: "user",
      action,
      content: text,
    };
    setMessages((prev) => [...prev, userBubble]);
    setPrompt("");
    setStreamText("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = "";

    try {
      await aiApi.stream({
        payload: {
          workspaceId: workspace.id,
          conversationId: activeConvoId,
          action,
          prompt: text,
          activeFileId: includeActiveFile ? activeFile?.id || null : null,
          selectedCode: selCode || "",
          includeExecutionId: execId || null,
          explainLevel,
        },
        signal: controller.signal,
        onDelta: (delta) => {
          accumulated += delta;
          setStreamText(accumulated);
        },
        onDone: (donePayload) => {
          setActiveConvoId(donePayload.conversationId);
          setMessages((prev) => [...prev, donePayload.assistantMessage]);
          setStreamText("");
          loadConversations();
        },
        onError: (err) => {
          toast({ title: "AI Mate error", description: err.message, variant: "error" });
        },
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        toast({ title: "AI Mate unavailable", description: err.message, variant: "error" });
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (pendingPromptRequest) {
      const req = pendingPromptRequest;
      onClearPendingPrompt();
      runAiRequest(req);
    }
  }, [pendingPromptRequest]);

  const handleCopyCode = async (code) => {
    await navigator.clipboard.writeText(code);
    toast({ title: "Code copied", variant: "info" });
  };

  return (
    <div className="h-full flex flex-col bg-[var(--surface)]">
      {/* Header */}
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-purple)]/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ByteMascot pose={isStreaming ? "thinking" : "welcoming"} size={26} />
          <span className="font-display text-xs tracking-wide truncate">AI MATE</span>
        </div>

        <div className="flex items-center gap-1">
          {workspace.aiPolicy && workspace.aiPolicy !== "ENABLED" && (
            <BrutalistBadge variant="yellow" className="text-[10px]">
              {workspace.aiPolicy}
            </BrutalistBadge>
          )}
          <button
            type="button"
            title="New conversation"
            onClick={() => selectConversation(null)}
            className="p-1 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-yellow)]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          {activeConvoId && (
            <button
              type="button"
              title="Delete conversation"
              onClick={async () => {
                await aiApi.deleteConversation(activeConvoId);
                selectConversation(null);
                loadConversations();
              }}
              className="p-1 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-pink)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* History Switcher & Quick Actions */}
      <div className="px-2.5 py-2 border-b-2 border-[var(--border)] bg-[var(--background)] flex flex-col gap-2">
        {conversations.length > 0 && (
          <select
            aria-label="AI conversation history"
            value={activeConvoId || ""}
            onChange={(e) => selectConversation(e.target.value || null)}
            className="w-full rounded border-2 border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium"
          >
            <option value="">+ New conversation</option>
            {conversations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap gap-1">
          {[
            { label: "Explain", action: "explain", prompt: "Explain this code clearly.", bg: "bg-[var(--brand-yellow)]" },
            { label: "Find bugs", action: "debug", prompt: "Find potential bugs and propose a fix if needed.", bg: "bg-[var(--brand-pink)]" },
            { label: "Review", action: "review", prompt: "Review this code for correctness, readability, and edge cases.", bg: "bg-[var(--brand-blue)]" },
            { label: "Tests", action: "generate-tests", prompt: "Generate unit tests covering normal and edge cases.", bg: "bg-[var(--brand-green)]" },
          ].map((qa) => (
            <button
              key={qa.action}
              type="button"
              disabled={isStreaming}
              onClick={() => runAiRequest({ text: qa.prompt, action: qa.action })}
              className={`px-2 py-0.5 rounded border border-[var(--border)] ${qa.bg} text-[11px] font-bold hover:opacity-85 disabled:opacity-50`}
            >
              {qa.label}
            </button>
          ))}
          <select
            aria-label="Explanation level"
            value={explainLevel}
            onChange={(e) => setExplainLevel(e.target.value)}
            className="ml-auto rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-semibold"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        {messages.length === 0 && !streamText ? (
          <div className="my-auto text-center p-4 flex flex-col items-center">
            <ByteMascot pose="coding" size={64} className="mb-2" />
            <p className="text-xs font-bold">Ask AI Mate anything about your code.</p>
            <p className="text-[11px] text-[var(--muted)] mt-1">
              Conversations are private to you unless shared to workspace chat.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg border-2 border-[var(--border)] p-2.5 text-xs ${
                m.role === "user"
                  ? "bg-[var(--brand-yellow)]/45 ml-4"
                  : "bg-[var(--background)] mr-2"
              }`}
            >
              <div className="flex items-center justify-between mb-1 font-bold text-[10px] uppercase text-[var(--muted)]">
                <span>{m.role === "user" ? "You" : "AI Mate"}</span>
                {m.role === "assistant" && (
                  <button
                    type="button"
                    onClick={() => onShareToChat(m.content)}
                    className="flex items-center gap-1 text-[var(--ink)] hover:underline"
                    title="Share this AI answer with workspace chat"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Share</span>
                  </button>
                )}
              </div>

              <div className="leading-relaxed">
                {renderFormattedMessage(m.content, handleCopyCode)}
              </div>

              {m.proposals?.length > 0 && (
                <div className="mt-2.5 flex flex-col gap-1.5">
                  {m.proposals.map((prop) => (
                    <div
                      key={prop.id}
                      className="rounded border-2 border-[var(--border)] bg-[var(--brand-green)]/35 p-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{prop.summary}</span>
                      {prop.status === "PENDING" ? (
                        <BrutalistButton
                          size="sm"
                          variant="yellow"
                          onClick={() => onOpenDiffModal(prop)}
                        >
                          <FileDiff className="w-3 h-3" />
                          <span>{canEdit ? "Review Diff" : "Preview Diff"}</span>
                        </BrutalistButton>
                      ) : (
                        <BrutalistBadge variant={prop.status === "ACCEPTED" ? "green" : "pink"}>
                          {prop.status}
                        </BrutalistBadge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {streamText && (
          <div className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] mr-2 p-2.5 text-xs">
            <div className="font-bold text-[10px] uppercase text-[var(--muted)] mb-1">
              AI Mate (streaming...)
            </div>
            <div className="leading-relaxed">
              {renderFormattedMessage(streamText, handleCopyCode)}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Attached Context Chips */}
      <div className="px-2.5 py-1.5 border-t border-[var(--border)]/20 bg-[var(--background)] flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="font-bold text-[var(--muted)]">Context:</span>
        {activeFile && includeActiveFile && (
          <button
            type="button"
            onClick={() => setIncludeActiveFile(false)}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--brand-blue)] font-mono font-semibold"
          >
            <span>{activeFile.name}</span>
            <X className="w-2.5 h-2.5" />
          </button>
        )}
        {activeFile && !includeActiveFile && (
          <button
            type="button"
            onClick={() => setIncludeActiveFile(true)}
            className="px-1.5 py-0.5 rounded border border-dashed border-[var(--border)] text-[var(--muted)]"
          >
            + {activeFile.name}
          </button>
        )}
        {selectedCode && (
          <span className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--brand-yellow)] font-semibold">
            Selection ({selectedCode.length} chars)
          </span>
        )}
        {lastExecution && (lastExecution.stderr || lastExecution.compileOutput) && (
          <button
            type="button"
            onClick={() => setIncludeError((v) => !v)}
            className={`px-1.5 py-0.5 rounded border border-[var(--border)] font-semibold ${
              includeError ? "bg-[var(--brand-pink)]" : "bg-[var(--surface)]"
            }`}
          >
            {includeError ? "Error attached" : "+ Attach error"}
          </button>
        )}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAiRequest({ text: prompt, action: "chat" });
        }}
        className="p-2.5 border-t-2 border-[var(--border)] bg-[var(--surface)] flex gap-1.5"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask AI Mate..."
          disabled={isStreaming}
          className="flex-1 min-w-0 rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs focus:bg-[var(--surface)] focus:outline-none"
        />
        {isStreaming ? (
          <BrutalistButton
            type="button"
            variant="danger"
            size="sm"
            onClick={() => abortRef.current?.abort()}
            aria-label="Stop generation"
          >
            <Square className="w-3.5 h-3.5" />
          </BrutalistButton>
        ) : (
          <>
            {messages.some((m) => m.role === "user") && (
              <BrutalistButton
                type="button"
                variant="surface"
                size="sm"
                title="Regenerate last answer"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === "user");
                  if (lastUser) runAiRequest({ text: lastUser.content, action: lastUser.action || "chat" });
                }}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </BrutalistButton>
            )}
            <BrutalistButton type="submit" variant="primary" size="sm" disabled={!prompt.trim()}>
              <Send className="w-3.5 h-3.5" />
            </BrutalistButton>
          </>
        )}
      </form>
    </div>
  );
}
