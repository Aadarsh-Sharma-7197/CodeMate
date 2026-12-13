import { X, Lock } from "lucide-react";
import { useIdeStore } from "../../stores/ideStore.js";

export function EditorTabs({ files, canEdit }) {
  const { activeFileId, openTabIds, setActiveFile, closeTab } = useIdeStore();
  const fileMap = new Map(files.map((f) => [f.id, f]));

  const openFiles = openTabIds.map((id) => fileMap.get(id)).filter(Boolean);

  if (openFiles.length === 0) {
    return (
      <div className="h-9 border-b-2 border-[var(--border)] bg-[var(--background)] flex items-center px-3 text-xs text-[var(--muted)]">
        No file open
      </div>
    );
  }

  return (
    <div className="h-9 border-b-2 border-[var(--border)] bg-[var(--background)] flex items-center overflow-x-auto">
      {openFiles.map((file) => {
        const isActive = file.id === activeFileId;
        return (
          <div
            key={file.id}
            onClick={() => setActiveFile(file.id)}
            className={`group h-full flex items-center gap-2 px-3 border-r-2 border-[var(--border)] text-xs cursor-pointer select-none shrink-0 font-semibold ${
              isActive
                ? "bg-[var(--brand-yellow)] text-[var(--ink)]"
                : "bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {!canEdit && <Lock className="w-3 h-3" />}
            <span className="font-mono">{file.name}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(file.id);
              }}
              aria-label={`Close ${file.name}`}
              className="opacity-70 group-hover:opacity-100 hover:bg-black/10 rounded p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
