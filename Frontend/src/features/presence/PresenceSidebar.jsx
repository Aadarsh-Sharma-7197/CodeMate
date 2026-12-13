import { getUserColor } from "../collaboration/cursorColors.js";
import { BrutalistBadge } from "../../components/ui/Brutalist.jsx";

export function PresenceSidebar({ onlineUsers, currentUserId, files }) {
  const fileMap = new Map(files.map((f) => [f.id, f.name]));

  return (
    <div className="h-full flex flex-col bg-[var(--surface)]">
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-green)]/35 flex items-center justify-between">
        <span className="font-display text-xs uppercase">Collaborators</span>
        <BrutalistBadge variant="green">{onlineUsers.length} online</BrutalistBadge>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2">
        {onlineUsers.map((u) => {
          const color = getUserColor(u.userId);
          const isMe = u.userId === currentUserId;
          const activeFileName = u.activeFileId ? fileMap.get(u.activeFileId) : null;

          return (
            <div
              key={u.socketId}
              className="flex items-center gap-2.5 rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-2.5 py-2"
            >
              <div
                style={{ backgroundColor: color }}
                className="w-7 h-7 rounded-full border-2 border-[var(--border)] flex items-center justify-center text-xs font-bold text-[var(--ink)] shrink-0"
              >
                {(u.displayName || u.username || "U").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold truncate">{u.displayName}</span>
                  {isMe && <span className="text-[10px] text-[var(--muted)]">(You)</span>}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] truncate">
                  <span className="font-mono font-semibold">{u.role}</span>
                  {activeFileName && (
                    <>
                      <span>·</span>
                      <span className="truncate font-mono">{activeFileName}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
