import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Group, Panel, Separator } from "react-resizable-panels";
import {
  Archive,
  ClipboardCheck,
  Files,
  History,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Play,
  Settings,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "../features/auth/useAuth.js";
import { workspacesApi } from "../features/workspaces/workspacesApi.js";
import { workspaceIdeApi } from "../features/files/workspaceIdeApi.js";
import { getSocketClient } from "../services/socketClient.js";
import { useIdeStore } from "../stores/ideStore.js";
import { API_BASE_URL, apiRequest } from "../services/apiClient.js";
import { toast } from "../stores/toastStore.js";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { FileExplorer } from "../features/files/FileExplorer.jsx";
import { PresenceSidebar } from "../features/presence/PresenceSidebar.jsx";
import { CheckpointsPanel } from "../features/checkpoints/CheckpointsPanel.jsx";
import { ChatPanel } from "../features/chat/ChatPanel.jsx";
import { InterviewPanel } from "../features/interview/InterviewPanel.jsx";
import { EditorTabs } from "../features/editor/EditorTabs.jsx";
import { EXECUTABLE_LANGUAGES, WorkspaceLanguageSelect } from "../features/editor/WorkspaceLanguageSelect.jsx";
import { ExecutionConsole } from "../features/execution/ExecutionConsole.jsx";
import { ShareModal } from "../features/workspaces/ShareModal.jsx";
import { AiMatePanel } from "../features/ai/AiMatePanel.jsx";

const PENDING_EXECUTION = new Set(["SUBMITTED", "QUEUED", "RUNNING"]);

const CollaborativeEditor = lazy(() =>
  import("../features/editor/CollaborativeEditor.jsx").then((m) => ({
    default: m.CollaborativeEditor,
  }))
);
const AiDiffModal = lazy(() =>
  import("../features/ai/AiDiffModal.jsx").then((m) => ({
    default: m.AiDiffModal,
  }))
);

export function WorkspacePage() {
  const { workspaceId } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const activeCodeRef = useRef(null);
  const applyEditRef = useRef(null);
  const executionRef = useRef(null);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [inlineAiEnabled, setInlineAiEnabled] = useState(false);
  const [selectedCode, setSelectedCode] = useState("");
  const [pendingAiPrompt, setPendingAiPrompt] = useState(null);
  const [activeProposal, setActiveProposal] = useState(null);

  const {
    activeFileId,
    setActiveFile,
    activeSidebarTab,
    setActiveSidebarTab,
    isSidebarOpen,
    isFullscreen,
    toggleFullscreen,
    connectionStatus,
    setConnectionStatus,
    syncStatus,
    stdin,
    lastExecution,
    setLastExecution,
    setBottomTab,
    cursorPosition,
    unreadChatCount,
    incrementUnreadChat,
    resetIde,
  } = useIdeStore();

  const socket = useMemo(() => getSocketClient(), []);

  useEffect(() => {
    resetIde();
    setIsRunning(false);
    return () => {
      executionRef.current?.abort();
      executionRef.current = null;
      resetIde();
    };
  }, [workspaceId, resetIde]);

  const { data: workspace, isLoading: wsLoading, refetch: refetchWorkspace } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: async () => (await workspacesApi.get(workspaceId)).data.workspace,
  });

  const { data: files = [], refetch: refetchFiles } = useQuery({
    queryKey: ["workspace", workspaceId, "files"],
    queryFn: async () => (await workspaceIdeApi.listFiles(workspaceId)).data.files,
  });

  const { data: preferences } = useQuery({
    queryKey: ["user", "preferences"],
    queryFn: async () => (await apiRequest("/users/me/preferences")).data.preferences,
  });

  useEffect(() => {
    if (!activeFileId && files.length > 0) {
      const firstFile = files.find((f) => f.type === "FILE");
      if (firstFile) setActiveFile(firstFile.id);
    }
  }, [files, activeFileId, setActiveFile]);

  useEffect(() => {
    workspaceIdeApi
      .listMessages(workspaceId)
      .then((res) => setMessages(res.data.messages))
      .catch(() => {});
  }, [workspaceId]);

  useEffect(() => {
    if (!socket.connected) socket.connect();
    setConnectionStatus("connecting");

    const joinRoom = () => {
      setConnectionStatus("connected");
      socket.emit("workspace:join", { workspaceId, activeFileId }, (res) => {
        if (res?.ok && res.users) setOnlineUsers(res.users);
      });
    };

    const onDisconnect = () => setConnectionStatus("disconnected");
    const onReconnectAttempt = () => setConnectionStatus("reconnecting");
    const onPresence = ({ workspaceId: wsId, users }) => {
      if (wsId === workspaceId) setOnlineUsers(users);
    };
    const onFilesChanged = () => refetchFiles();
    const onChatMessage = ({ message }) => {
      if (message.workspaceId !== workspaceId) return;
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      if (message.sender?.id !== user?.id) incrementUnreadChat();
    };
    const onExecCompleted = ({ job }) => {
      if (job.workspaceId === workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["executions", workspaceId] });
      }
    };
    const onCheckpointEvent = () => {
      queryClient.invalidateQueries({ queryKey: ["checkpoints", workspaceId] });
    };
    const onWorkspaceUpdated = () => {
      refetchWorkspace();
    };
    const onMemberChanged = () => {
      refetchWorkspace();
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "members"] });
    };

    const heartbeatTimer = setInterval(() => {
      if (socket.connected) {
        socket.emit("workspace:heartbeat", { workspaceId });
      }
    }, 20_000);

    socket.on("connect", joinRoom);
    socket.on("disconnect", onDisconnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.on("workspace:presence", onPresence);
    socket.on("workspace:updated", onWorkspaceUpdated);
    socket.on("workspace:member-updated", onMemberChanged);
    socket.on("workspace:member-removed", onMemberChanged);
    socket.on("file:created", onFilesChanged);
    socket.on("file:updated", onFilesChanged);
    socket.on("file:deleted", onFilesChanged);
    socket.on("chat:message", onChatMessage);
    socket.on("execution:completed", onExecCompleted);
    socket.on("execution:failed", onExecCompleted);
    socket.on("checkpoint:created", onCheckpointEvent);
    socket.on("checkpoint:restored", onCheckpointEvent);

    if (socket.connected) joinRoom();

    return () => {
      clearInterval(heartbeatTimer);
      socket.off("connect", joinRoom);
      socket.off("disconnect", onDisconnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.off("workspace:presence", onPresence);
      socket.off("workspace:updated", onWorkspaceUpdated);
      socket.off("workspace:member-updated", onMemberChanged);
      socket.off("workspace:member-removed", onMemberChanged);
      socket.off("file:created", onFilesChanged);
      socket.off("file:updated", onFilesChanged);
      socket.off("file:deleted", onFilesChanged);
      socket.off("chat:message", onChatMessage);
      socket.off("execution:completed", onExecCompleted);
      socket.off("execution:failed", onExecCompleted);
      socket.off("checkpoint:created", onCheckpointEvent);
      socket.off("checkpoint:restored", onCheckpointEvent);
    };
  }, [socket, workspaceId, user?.id]);

  useEffect(() => {
    if (socket.connected && activeFileId) {
      socket.emit("workspace:active-file", { workspaceId, fileId: activeFileId });
    }
  }, [socket, workspaceId, activeFileId]);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId && f.type === "FILE") || null,
    [files, activeFileId]
  );

  const isOwner = workspace?.role === "OWNER";
  const canEdit =
    workspace?.role === "OWNER" ||
    (workspace?.role === "EDITOR" && !workspace?.editingLocked);

  const handleRunCode = async () => {
    if (!activeFile || executionRef.current) return;
    if (!EXECUTABLE_LANGUAGES.has(activeFile.language)) {
      toast({
        title: "Language not executable",
        description: `Execution supports JS, Python, Java, C, and C++. (${activeFile.language} is syntax-highlighted only.)`,
        variant: "warning",
      });
      return;
    }

    const editor = activeCodeRef.current;
    const sourceCode = editor?.workspaceId === workspaceId && editor.fileId === activeFile.id
      ? editor.read()
      : null;
    if (sourceCode === null) {
      toast({ title: "Wait for the active file to load", variant: "warning" });
      return;
    }

    const run = new AbortController();
    executionRef.current = run;
    setIsRunning(true);
    setBottomTab("output");
    setLastExecution(null);
    try {
      const res = await workspaceIdeApi.runExecution(workspaceId, {
        fileId: activeFile.id,
        language: activeFile.language,
        sourceCode,
        stdin,
      }, run.signal);
      if (run.signal.aborted) return;
      let job = res.data.job;
      const jobId = job.id;
      setLastExecution(job);

      // Follow just this request's job, with at most one status request in flight.
      const deadline = AbortSignal.timeout(20000);
      const signal = AbortSignal.any([run.signal, deadline]);
      while (PENDING_EXECUTION.has(job.status)) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        if (signal.aborted) throw signal.reason;
        const { data } = await workspaceIdeApi.getExecution(workspaceId, jobId, signal);
        if (run.signal.aborted) return;
        job = data.job;
        if (useIdeStore.getState().lastExecution?.id === jobId) setLastExecution(job);
      }
    } catch (err) {
      if (!run.signal.aborted) {
        toast({
          title: err.name === "TimeoutError" ? "Run is still pending" : "Couldn't load execution result",
          description: err.message,
          variant: "error",
        });
      }
    } finally {
      if (executionRef.current === run) {
        executionRef.current = null;
        setIsRunning(false);
        queryClient.invalidateQueries({ queryKey: ["executions", workspaceId] });
      }
    }
  };

  const handleExplainSelection = (sel) => {
    setIsAiOpen(true);
    setPendingAiPrompt({
      action: "explain",
      text: sel ? "Explain this selected code clearly." : "Explain the active file clearly.",
      selCode: sel,
    });
  };

  const handleFixWithAi = (job) => {
    setIsAiOpen(true);
    setPendingAiPrompt({
      action: "debug",
      text: "Diagnose this execution error and propose a fix.",
      execId: job.id,
    });
  };

  const handleShareAiToChat = async (aiContent) => {
    try {
      const snippet = `[Shared from AI Mate]\n${aiContent.slice(0, 1800)}`;
      const res = await workspaceIdeApi.sendMessage(workspaceId, snippet);
      setMessages((prev) => [...prev, res.data.message]);
      toast({ title: "Shared to workspace chat", variant: "success" });
    } catch (err) {
      toast({ title: "Share failed", description: err.message, variant: "error" });
    }
  };

  if (wsLoading || !workspace) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[var(--background)] text-[var(--ink)] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-12 shrink-0 border-b-2 border-[var(--border)] bg-[var(--surface)] px-3 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0">
          <Link to="/dashboard" className="flex items-center gap-1.5 font-display text-sm shrink-0">
            <ByteMascot pose="coding" size={26} />
            <span className="hidden md:inline">CodeMate</span>
          </Link>
          <span className="text-[var(--muted)] hidden md:inline">/</span>
          <h1 className="text-xs sm:text-sm font-bold truncate max-w-[140px] sm:max-w-xs">
            {workspace.name}
          </h1>
          {workspace.mode === "INTERVIEW" && (
            <BrutalistBadge variant="yellow" className="text-[10px]">
              INTERVIEW
            </BrutalistBadge>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <WorkspaceLanguageSelect
            key={workspaceId}
            workspaceId={workspaceId}
            files={files}
            activeFile={activeFile}
            canEdit={canEdit}
            onOpen={setActiveFile}
          />
          {canEdit && activeFile && (
            <BrutalistButton size="sm" variant="green" disabled={isRunning} onClick={handleRunCode}>
              <Play className="w-3.5 h-3.5" />
              <span>{isRunning ? "Running..." : "Run"}</span>
            </BrutalistButton>
          )}
          <BrutalistButton
            size="sm"
            variant={isAiOpen ? "purple" : "surface"}
            onClick={() => setIsAiOpen((v) => !v)}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Mate</span>
          </BrutalistButton>
          {canEdit && (
            <BrutalistButton
              size="sm"
              variant={inlineAiEnabled ? "yellow" : "surface"}
              onClick={() => setInlineAiEnabled((v) => !v)}
              title="Toggle AI inline ghost-text suggestions"
            >
              <span className="text-[11px]">Inline AI: {inlineAiEnabled ? "ON" : "OFF"}</span>
            </BrutalistButton>
          )}
          <BrutalistButton size="sm" variant="blue" onClick={() => setIsShareOpen(true)}>
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </BrutalistButton>
          <a
            href={`${API_BASE_URL}/workspaces/${workspaceId}/export`}
            title="Download workspace as ZIP"
            className="brutalist-btn bg-[var(--surface)] p-1.5"
          >
            <Archive className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit distraction-free mode" : "Distraction-free mode"}
            className="brutalist-btn bg-[var(--surface)] p-1.5"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <Link to="/settings" title="Editor Settings" className="brutalist-btn bg-[var(--surface)] p-1.5">
            <Settings className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Main IDE Area */}
      <div className="flex-1 min-h-0 flex">
        {!isFullscreen && (
          <nav
            aria-label="IDE panels"
            className="w-12 shrink-0 border-r-2 border-[var(--border)] bg-[var(--background)] flex flex-col items-center py-2 gap-1.5"
          >
            {[
              { id: "files", icon: Files, label: "Explorer", bg: "bg-[var(--brand-blue)]" },
              { id: "users", icon: Users, label: "Collaborators", bg: "bg-[var(--brand-green)]" },
              { id: "checkpoints", icon: History, label: "Checkpoints", bg: "bg-[var(--brand-yellow)]" },
              { id: "chat", icon: MessageSquare, label: "Chat", bg: "bg-[var(--brand-pink)]", badge: unreadChatCount },
              ...(workspace.mode === "INTERVIEW" || isOwner
                ? [{ id: "interview", icon: ClipboardCheck, label: "Interview", bg: "bg-[var(--brand-peach)]" }]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              const active = isSidebarOpen && activeSidebarTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setActiveSidebarTab(item.id)}
                  className={`relative w-9 h-9 rounded-lg border-2 flex items-center justify-center ${
                    active
                      ? `${item.bg} border-[var(--border)] shadow-[2px_2px_0_var(--shadow)]`
                      : "border-transparent hover:border-[var(--border)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[var(--brand-orange)] border border-[var(--border)]" />
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <Group orientation="horizontal" className="flex-1 min-w-0">
          {!isFullscreen && isSidebarOpen && (
            <>
              <Panel
                defaultSize="20%"
                minSize={210}
                maxSize="40%"
                className="border-r-2 border-[var(--border)]"
              >
                {activeSidebarTab === "files" && (
                  <FileExplorer
                    workspaceId={workspaceId}
                    files={files}
                    canEdit={canEdit}
                    onRefresh={refetchFiles}
                  />
                )}
                {activeSidebarTab === "users" && (
                  <PresenceSidebar
                    onlineUsers={onlineUsers}
                    currentUserId={user?.id}
                    files={files}
                  />
                )}
                {activeSidebarTab === "checkpoints" && (
                  <CheckpointsPanel
                    workspaceId={workspaceId}
                    activeFile={activeFile}
                    canEdit={canEdit}
                  />
                )}
                {activeSidebarTab === "chat" && (
                  <ChatPanel
                    workspaceId={workspaceId}
                    socket={socket}
                    currentUserId={user?.id}
                    messages={messages}
                    onAppendMessage={(msg) =>
                      setMessages((prev) =>
                        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
                      )
                    }
                  />
                )}
                {activeSidebarTab === "interview" && (
                  <InterviewPanel
                    workspace={workspace}
                    isOwner={isOwner}
                    onUpdated={refetchWorkspace}
                  />
                )}
              </Panel>
              <Separator className="w-1 bg-transparent hover:bg-[var(--brand-orange)] transition-colors" />
            </>
          )}

          <Panel minSize="35%" className="flex flex-col min-w-0">
            <Group orientation="vertical" className="flex-1 min-h-0">
              <Panel defaultSize="70%" minSize="30%" className="flex flex-col min-h-0">
                <EditorTabs files={files} canEdit={canEdit} />
                <div className="flex-1 min-h-0">
                  {activeFile ? (
                    <Suspense
                      fallback={
                        <div className="h-full flex items-center justify-center bg-[var(--surface)]">
                          <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                      }
                    >
                      <CollaborativeEditor
                        socket={socket}
                        workspaceId={workspaceId}
                        file={activeFile}
                        user={user}
                        canEdit={canEdit}
                        preferences={preferences}
                        inlineAiEnabled={inlineAiEnabled}
                        activeCodeRef={activeCodeRef}
                        applyEditRef={applyEditRef}
                        onExplainSelection={handleExplainSelection}
                        onSelectionChange={setSelectedCode}
                      />
                    </Suspense>
                  ) : (
                    <div className="h-full bg-[var(--surface)] flex flex-col items-center justify-center text-xs text-[var(--muted)] p-6">
                      <ByteMascot pose="coding" size={64} className="mb-2" />
                      <p className="font-semibold text-[var(--ink)]">
                        Select or create a file from the Explorer to start coding.
                      </p>
                    </div>
                  )}
                </div>
              </Panel>

              {!isFullscreen && (
                <>
                  <Separator className="h-1 bg-transparent hover:bg-[var(--brand-orange)] transition-colors" />
                  <Panel defaultSize="30%" minSize={110}>
                    <ExecutionConsole
                      workspaceId={workspaceId}
                      files={files}
                      canEdit={canEdit}
                      isRunning={isRunning}
                      onRun={handleRunCode}
                      onFixWithAi={handleFixWithAi}
                    />
                  </Panel>
                </>
              )}
            </Group>
          </Panel>

          {!isFullscreen && isAiOpen && (
            <>
              <Separator className="w-1 bg-transparent hover:bg-[var(--brand-purple)] transition-colors" />
              <Panel
                defaultSize="26%"
                minSize={250}
                maxSize="45%"
                className="border-l-2 border-[var(--border)]"
              >
                <AiMatePanel
                  workspace={workspace}
                  activeFile={activeFile}
                  selectedCode={selectedCode}
                  lastExecution={lastExecution}
                  canEdit={canEdit}
                  pendingPromptRequest={pendingAiPrompt}
                  onClearPendingPrompt={() => setPendingAiPrompt(null)}
                  onShareToChat={handleShareAiToChat}
                  onOpenDiffModal={(prop) => setActiveProposal(prop)}
                />
              </Panel>
            </>
          )}
        </Group>
      </div>

      {/* Status Bar */}
      <footer className="h-7 shrink-0 border-t-2 border-[var(--border)] bg-[var(--background)] px-3 flex items-center justify-between text-[11px] font-semibold">
        <div className="flex items-center gap-2.5">
          <BrutalistBadge
            variant={
              connectionStatus === "connected"
                ? "green"
                : connectionStatus === "disconnected"
                ? "pink"
                : "yellow"
            }
            className="py-0 text-[10px]"
          >
            <span className="capitalize">{connectionStatus}</span>
          </BrutalistBadge>
          <span className="hidden sm:inline text-[var(--muted)]">{syncStatus}</span>
          <span className="font-mono">{workspace.role}</span>
        </div>

        <div className="flex items-center gap-4 font-mono">
          {activeFile && <span>{activeFile.language}</span>}
          <span>
            Ln {cursorPosition.line}, Col {cursorPosition.column}
          </span>
          <span>{onlineUsers.length} online</span>
        </div>
      </footer>

      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        workspaceId={workspaceId}
        isOwner={isOwner}
      />

      {activeProposal && (
        <Suspense fallback={null}>
          <AiDiffModal
            proposal={activeProposal}
            currentFileContent={activeCodeRef.current?.read() ?? ""}
            language={activeFile?.language}
            canEdit={canEdit}
            onClose={() => setActiveProposal(null)}
            onApplyViaYjs={(fileId, orig, repl) =>
              applyEditRef.current ? applyEditRef.current(fileId, orig, repl) : false
            }
            onResolved={() => {}}
          />
        </Suspense>
      )}
    </div>
  );
}
