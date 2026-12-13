import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { History, RotateCcw, Eye, Plus, X } from "lucide-react";
import { workspaceIdeApi } from "../files/workspaceIdeApi.js";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { toast } from "../../stores/toastStore.js";

export function CheckpointsPanel({ workspaceId, activeFile, canEdit }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [previewData, setPreviewData] = useState(null);

  const { data: checkpoints = [] } = useQuery({
    queryKey: ["checkpoints", workspaceId, activeFile?.id],
    queryFn: async () => {
      if (!activeFile?.id) return [];
      const res = await workspaceIdeApi.listCheckpoints(workspaceId, activeFile.id);
      return res.data.checkpoints;
    },
    enabled: Boolean(activeFile?.id),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      workspaceIdeApi.createCheckpoint(workspaceId, {
        fileId: activeFile.id,
        name: name.trim(),
      }),
    onSuccess: () => {
      setName("");
      queryClient.invalidateQueries({ queryKey: ["checkpoints", workspaceId, activeFile?.id] });
      toast({ title: "Checkpoint saved", variant: "success" });
    },
    onError: (err) => toast({ title: "Failed to save checkpoint", description: err.message, variant: "error" }),
  });

  const restoreMutation = useMutation({
    mutationFn: (cpId) => workspaceIdeApi.restoreCheckpoint(workspaceId, cpId),
    onSuccess: () => {
      setPreviewData(null);
      queryClient.invalidateQueries({ queryKey: ["checkpoints", workspaceId, activeFile?.id] });
      toast({ title: "Checkpoint restored", variant: "success" });
    },
    onError: (err) => toast({ title: "Restore failed", description: err.message, variant: "error" }),
  });

  const handlePreview = async (cpId) => {
    try {
      const res = await workspaceIdeApi.getCheckpoint(workspaceId, cpId);
      setPreviewData(res.data.checkpoint);
    } catch (err) {
      toast({ title: "Could not load preview", description: err.message, variant: "error" });
    }
  };

  return (
    <div className="h-full flex flex-col bg-[var(--surface)]">
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-yellow)]/45 flex items-center gap-1.5">
        <History className="w-3.5 h-3.5" />
        <span className="font-display text-xs uppercase">Checkpoints</span>
      </div>

      {!activeFile ? (
        <p className="p-3 text-xs text-[var(--muted)]">Open a file to view or create checkpoints.</p>
      ) : (
        <>
          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) createMutation.mutate();
              }}
              className="p-2 border-b border-[var(--border)]/20 flex gap-1.5"
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Checkpoint name..."
                className="flex-1 min-w-0 rounded border-2 border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs focus:bg-[var(--surface)] focus:outline-none"
              />
              <BrutalistButton
                type="submit"
                size="sm"
                variant="primary"
                disabled={!name.trim() || createMutation.isPending}
              >
                <Plus className="w-3 h-3" />
                <span>Save</span>
              </BrutalistButton>
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2">
            {checkpoints.length === 0 ? (
              <p className="text-xs text-[var(--muted)] p-2">No checkpoints for {activeFile.name} yet.</p>
            ) : (
              checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-2.5 flex flex-col gap-1.5"
                >
                  <span className="text-xs font-bold truncate">{cp.name}</span>
                  <div className="text-[11px] text-[var(--muted)]">
                    {cp.createdBy?.displayName || "System"} ·{" "}
                    {new Date(cp.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => handlePreview(cp.id)}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--brand-blue)] flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Compare</span>
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Restore "${cp.name}"? Current state will be backed up.`)) {
                            restoreMutation.mutate(cp.id);
                          }
                        }}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--brand-yellow)] flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {previewData && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="brutalist-card w-full max-w-4xl bg-[var(--surface)] flex flex-col max-h-[85vh] overflow-hidden">
            <div className="px-4 py-3 border-b-2 border-[var(--border)] bg-[var(--brand-yellow)] flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm">COMPARE CHECKPOINT: {previewData.name}</h3>
                <p className="text-xs">
                  Saved {new Date(previewData.createdAt).toLocaleString()}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewData(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-px bg-[var(--border)] flex-1 min-h-0 overflow-hidden">
              <div className="bg-[var(--surface)] flex flex-col min-h-0">
                <div className="px-3 py-1.5 bg-[var(--background)] border-b border-[var(--border)] text-xs font-mono font-bold">
                  Checkpoint Version
                </div>
                <pre className="p-3 text-xs font-mono overflow-auto flex-1 whitespace-pre-wrap">
                  {previewData.textPreview}
                </pre>
              </div>
              <div className="bg-[var(--surface)] flex flex-col min-h-0">
                <div className="px-3 py-1.5 bg-[var(--background)] border-b border-[var(--border)] text-xs font-mono font-bold">
                  Current Version
                </div>
                <pre className="p-3 text-xs font-mono overflow-auto flex-1 whitespace-pre-wrap">
                  {previewData.currentText}
                </pre>
              </div>
            </div>

            <div className="px-4 py-3 border-t-2 border-[var(--border)] flex justify-end gap-2 bg-[var(--background)]">
              <BrutalistButton variant="surface" onClick={() => setPreviewData(null)}>
                Close
              </BrutalistButton>
              {canEdit && (
                <BrutalistButton
                  variant="primary"
                  onClick={() => restoreMutation.mutate(previewData.id)}
                  disabled={restoreMutation.isPending}
                >
                  Restore this version
                </BrutalistButton>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
