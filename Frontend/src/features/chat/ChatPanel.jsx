import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { workspaceIdeApi } from "../files/workspaceIdeApi.js";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { toast } from "../../stores/toastStore.js";

export function ChatPanel({ workspaceId, socket, currentUserId, messages, onAppendMessage }) {
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!socket) return;
    const onTyping = ({ workspaceId: wsId, userId, displayName, isTyping }) => {
      if (wsId !== workspaceId || userId === currentUserId) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[userId] = displayName;
        else delete next[userId];
        return next;
      });
    };
    socket.on("chat:typing", onTyping);
    return () => socket.off("chat:typing", onTyping);
  }, [socket, workspaceId, currentUserId]);

  const emitTyping = (isTyping) => {
    socket?.emit("chat:typing", { workspaceId, isTyping });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setSending(true);
    emitTyping(false);
    try {
      const res = await workspaceIdeApi.sendMessage(workspaceId, trimmed);
      onAppendMessage(res.data.message);
      setContent("");
    } catch (err) {
      toast({ title: "Message failed", description: err.message, variant: "error" });
    } finally {
      setSending(false);
    }
  };

  const typingNames = Object.values(typingUsers);

  return (
    <div className="h-full flex flex-col bg-[var(--surface)]">
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-pink)]/35">
        <span className="font-display text-xs uppercase">Workspace Chat</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {messages.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">No messages yet. Say hello to your crew!</p>
        ) : (
          messages.map((m) => {
            const isMe = m.sender?.id === currentUserId;
            return (
              <div key={m.id} className="flex flex-col gap-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold">
                    {m.sender?.displayName || "System"} {isMe ? "(You)" : ""}
                  </span>
                  <span className="text-[10px] text-[var(--muted)]">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p
                  className={`text-xs whitespace-pre-wrap break-words border-2 border-[var(--border)] rounded-lg px-2.5 py-1.5 ${
                    isMe ? "bg-[var(--brand-blue)]/40" : "bg-[var(--background)]"
                  }`}
                >
                  {m.content}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {typingNames.length > 0 && (
        <div className="px-3 py-1 text-[11px] text-[var(--muted)]">
          {typingNames.join(", ")} {typingNames.length === 1 ? "is" : "are"} typing...
        </div>
      )}

      <form onSubmit={handleSend} className="p-2 border-t-2 border-[var(--border)] flex gap-1.5">
        <input
          type="text"
          maxLength={2000}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            emitTyping(true);
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1500);
          }}
          placeholder="Message workspace..."
          className="flex-1 min-w-0 rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs focus:bg-[var(--surface)] focus:outline-none"
        />
        <BrutalistButton type="submit" size="sm" variant="primary" disabled={!content.trim() || sending}>
          <Send className="w-3.5 h-3.5" />
        </BrutalistButton>
      </form>
    </div>
  );
}
