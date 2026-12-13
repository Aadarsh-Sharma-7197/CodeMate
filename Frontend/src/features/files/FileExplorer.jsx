import { useState, useMemo } from "react";
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { useIdeStore } from "../../stores/ideStore.js";
import { workspaceIdeApi } from "./workspaceIdeApi.js";
import { toast } from "../../stores/toastStore.js";

export function FileExplorer({ workspaceId, files, canEdit, onRefresh }) {
  const { activeFileId, setActiveFile } = useIdeStore();
  const [expanded, setExpanded] = useState({});
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(null);
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");

  const childrenMap = useMemo(() => {
    const map = new Map();
    for (const f of files) {
      const pid = f.parentId || "root";
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(f);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.type !== b.type) return a.type === "FOLDER" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    }
    return map;
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return files.filter((f) => f.type === "FILE" && f.name.toLowerCase().includes(q));
  }, [files, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !creating) return;
    try {
      const res = await workspaceIdeApi.createFile(workspaceId, {
        name: newName.trim(),
        type: creating.type,
        parentId: creating.parentId,
      });
      setCreating(null);
      setNewName("");
      if (creating.parentId) {
        setExpanded((prev) => ({ ...prev, [creating.parentId]: true }));
      }
      await onRefresh();
      if (res.data.file.type === "FILE") {
        setActiveFile(res.data.file.id);
      }
    } catch (err) {
      toast({ title: "Create failed", description: err.message, variant: "error" });
    }
  };

  const handleRename = async (e, fileId) => {
    e.preventDefault();
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await workspaceIdeApi.updateFile(workspaceId, fileId, { name: renameValue.trim() });
      setRenamingId(null);
      await onRefresh();
    } catch (err) {
      toast({ title: "Rename failed", description: err.message, variant: "error" });
    }
  };

  const handleDelete = async (file) => {
    if (!window.confirm(`Delete "${file.name}"?`)) return;
    try {
      await workspaceIdeApi.deleteFile(workspaceId, file.id);
      await onRefresh();
    } catch (err) {
      toast({ title: "Delete failed", description: err.message, variant: "error" });
    }
  };

  const handleDownload = async (file) => {
    try {
      const res = await workspaceIdeApi.getFileContent(workspaceId, file.id);
      const blob = new Blob([res.data.content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: "Download failed", description: err.message, variant: "error" });
    }
  };

  const renderNode = (node, depth = 0) => {
    const isFolder = node.type === "FOLDER";
    const isExpanded = Boolean(expanded[node.id]);
    const isActive = node.id === activeFileId;
    const children = childrenMap.get(node.id) || [];

    return (
      <div key={node.id}>
        <div
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onClick={() => {
            if (isFolder) {
              setExpanded((prev) => ({ ...prev, [node.id]: !prev[node.id] }));
            } else {
              setActiveFile(node.id);
            }
          }}
          className={`group flex items-center justify-between pr-2 py-1.5 text-xs cursor-pointer mx-1 rounded ${
            isActive
              ? "bg-[var(--brand-yellow)] text-[var(--ink)] font-bold border border-[var(--border)]"
              : "text-[var(--ink)] hover:bg-[var(--background)]"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {isFolder ? (
              <>
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                )}
                {isExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                )}
              </>
            ) : (
              <FileCode2 className="w-3.5 h-3.5 shrink-0 ml-4" />
            )}

            {renamingId === node.id ? (
              <form
                onSubmit={(e) => handleRename(e, node.id)}
                onClick={(e) => e.stopPropagation()}
                className="flex-1"
              >
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => setRenamingId(null)}
                  className="w-full bg-[var(--surface)] border border-[var(--border)] rounded px-1 py-0.5 text-xs outline-none"
                />
              </form>
            ) : (
              <span className="truncate font-mono">{node.name}</span>
            )}
          </div>

          <div
            className="hidden group-hover:flex items-center gap-0.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {isFolder && canEdit && (
              <button
                type="button"
                title="New file in folder"
                onClick={() => {
                  setCreating({ type: "FILE", parentId: node.id });
                  setExpanded((prev) => ({ ...prev, [node.id]: true }));
                }}
                className="p-0.5"
              >
                <FilePlus className="w-3 h-3" />
              </button>
            )}
            {!isFolder && (
              <button type="button" title="Download file" onClick={() => handleDownload(node)} className="p-0.5">
                <Download className="w-3 h-3" />
              </button>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  title="Rename"
                  onClick={() => {
                    setRenamingId(node.id);
                    setRenameValue(node.name);
                  }}
                  className="p-0.5"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  title="Delete"
                  onClick={() => handleDelete(node)}
                  className="p-0.5 hover:text-[var(--error)]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>

        {isFolder && isExpanded && (
          <div>
            {creating?.parentId === node.id && (
              <form
                onSubmit={handleCreate}
                style={{ paddingLeft: `${24 + depth * 14}px` }}
                className="pr-2 py-1"
              >
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onBlur={() => setCreating(null)}
                  placeholder={creating.type === "FOLDER" ? "folder-name" : "file.js"}
                  className="w-full bg-[var(--surface)] border-2 border-[var(--border)] rounded px-1.5 py-0.5 text-xs outline-none font-mono"
                />
              </form>
            )}
            {children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-[var(--surface)]">
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-blue)]/30 flex items-center justify-between">
        <span className="font-display text-xs uppercase">Files</span>
        {canEdit && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="New File"
              onClick={() => setCreating({ type: "FILE", parentId: null })}
              className="p-1 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-yellow)]"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="New Folder"
              onClick={() => setCreating({ type: "FOLDER", parentId: null })}
              className="p-1 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-yellow)]"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="p-2 border-b border-[var(--border)]/20">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter files..."
            className="w-full rounded border-2 border-[var(--border)] bg-[var(--background)] pl-7 pr-2 py-1 text-xs focus:bg-[var(--surface)] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {creating?.parentId === null && (
          <form onSubmit={handleCreate} className="px-2 py-1">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onBlur={() => setCreating(null)}
              placeholder={creating.type === "FOLDER" ? "folder-name" : "filename.js"}
              className="w-full bg-[var(--surface)] border-2 border-[var(--border)] rounded px-2 py-1 text-xs outline-none font-mono"
            />
          </form>
        )}

        {filteredFiles
          ? filteredFiles.map((f) => renderNode(f, 0))
          : (childrenMap.get("root") || []).map((node) => renderNode(node, 0))}
      </div>
    </div>
  );
}
