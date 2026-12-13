import { useState } from "react";
import { DiffEditor } from "@monaco-editor/react";
import { Check, X, AlertTriangle } from "lucide-react";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { aiApi } from "./aiApi.js";
import { toast } from "../../stores/toastStore.js";

export function AiDiffModal({
  proposal,
  currentFileContent,
  language,
  canEdit,
  onClose,
  onApplyViaYjs,
  onResolved,
}) {
  const [submitting, setSubmitting] = useState(false);

  if (!proposal) return null;

  const isStale = !currentFileContent.includes(proposal.originalText);
  const proposedFullContent = isStale
    ? currentFileContent
    : currentFileContent.replace(proposal.originalText, proposal.replacementText);

  const handleAccept = async () => {
    if (!canEdit || isStale || submitting) return;
    setSubmitting(true);
    try {
      await aiApi.resolveProposal(proposal.id, "ACCEPTED");
      const applied = onApplyViaYjs(
        proposal.fileId,
        proposal.originalText,
        proposal.replacementText
      );
      if (!applied) {
        toast({
          title: "Open the target file first",
          description: "Switch to the target file tab to apply this collaborative edit.",
          variant: "warning",
        });
        return;
      }
      onResolved(proposal.id, "ACCEPTED");
      toast({ title: "AI edit applied via Yjs", variant: "success" });
      onClose();
    } catch (err) {
      toast({ title: "Could not apply edit", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    setSubmitting(true);
    try {
      await aiApi.resolveProposal(proposal.id, "REJECTED");
      onResolved(proposal.id, "REJECTED");
      toast({ title: "Suggestion rejected", variant: "info" });
      onClose();
    } catch (err) {
      toast({ title: "Failed to reject", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="brutalist-card w-full max-w-5xl bg-[var(--surface)] flex flex-col h-[82vh] overflow-hidden">
        <div className="px-4 py-3 border-b-2 border-[var(--border)] bg-[var(--brand-purple)]/30 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base">REVIEW AI PROPOSED CHANGE</h2>
            <p className="text-xs text-[var(--muted)]">{proposal.summary}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[var(--background)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {isStale && (
          <div className="px-4 py-2.5 bg-[var(--brand-yellow)] border-b-2 border-[var(--border)] flex items-center gap-2 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              This file was modified while the suggestion was pending. Reject and regenerate to avoid overwriting collaborators&apos; changes.
            </span>
          </div>
        )}

        <div className="flex-1 min-h-0">
          <DiffEditor
            height="100%"
            language={language || "javascript"}
            original={currentFileContent}
            modified={proposedFullContent}
            theme="vs"
            options={{
              readOnly: true,
              renderSideBySide: true,
              automaticLayout: true,
              fontSize: 13,
              fontFamily: "var(--font-mono)",
            }}
          />
        </div>

        <div className="px-4 py-3 border-t-2 border-[var(--border)] bg-[var(--background)] flex items-center justify-end gap-2">
          <BrutalistButton variant="surface" onClick={handleReject} disabled={submitting}>
            <X className="w-3.5 h-3.5" />
            <span>Reject</span>
          </BrutalistButton>
          {canEdit && (
            <BrutalistButton
              variant="green"
              onClick={handleAccept}
              disabled={submitting || isStale}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Accept &amp; Sync</span>
            </BrutalistButton>
          )}
        </div>
      </div>
    </div>
  );
}
