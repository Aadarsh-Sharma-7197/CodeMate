import { useEffect, useState } from "react";
import { Clock, Lock, Unlock, Save } from "lucide-react";
import { workspacesApi } from "../workspaces/workspacesApi.js";
import { BrutalistBadge, BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { toast } from "../../stores/toastStore.js";

function formatRemaining(endsAt) {
  if (!endsAt) return null;
  const diff = Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function InterviewPanel({ workspace, isOwner, onUpdated }) {
  const [problem, setProblem] = useState(workspace.problemStatement || "");
  const [notes, setNotes] = useState(workspace.interviewerNotes || "");
  const [timerMinutes, setTimerMinutes] = useState(45);
  const [remaining, setRemaining] = useState(() => formatRemaining(workspace.sessionEndsAt));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setProblem(workspace.problemStatement || "");
    setNotes(workspace.interviewerNotes || "");
  }, [workspace.problemStatement, workspace.interviewerNotes]);

  useEffect(() => {
    if (!workspace.sessionEndsAt) {
      setRemaining(null);
      return;
    }
    const tick = () => setRemaining(formatRemaining(workspace.sessionEndsAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [workspace.sessionEndsAt]);

  const updateSettings = async (payload, successMsg) => {
    setSaving(true);
    try {
      await workspacesApi.update(workspace.id, payload);
      await onUpdated();
      toast({ title: successMsg, variant: "success" });
    } catch (err) {
      toast({ title: "Update failed", description: err.message, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-y-auto bg-[var(--surface)]">
      <div className="px-3 py-2 border-b-2 border-[var(--border)] bg-[var(--brand-peach)]/40 flex items-center justify-between">
        <span className="font-display text-xs uppercase">Interview Mode</span>
        {remaining !== null && (
          <BrutalistBadge variant="yellow">
            <Clock className="w-3 h-3" />
            <span>{remaining}</span>
          </BrutalistBadge>
        )}
      </div>

      <div className="p-3 flex flex-col gap-4">
        {isOwner && (
          <div className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-2.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Candidate Editing</span>
              <BrutalistButton
                size="sm"
                variant={workspace.editingLocked ? "yellow" : "green"}
                disabled={saving}
                onClick={() =>
                  updateSettings(
                    { editingLocked: !workspace.editingLocked },
                    workspace.editingLocked ? "Editing unlocked" : "Observation mode enabled"
                  )
                }
              >
                {workspace.editingLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>{workspace.editingLocked ? "Locked" : "Unlocked"}</span>
              </BrutalistButton>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">AI Mate Policy</label>
              <select
                value={workspace.aiPolicy || "ENABLED"}
                disabled={saving}
                onChange={(e) =>
                  updateSettings({ aiPolicy: e.target.value }, `AI policy set to ${e.target.value}`)
                }
                className="w-full rounded border-2 border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              >
                <option value="ENABLED">Enabled (Full AI Mate)</option>
                <option value="HINT_ONLY">Hint-Only (No full solutions)</option>
                <option value="EXPLAIN_ONLY">Explain-Only</option>
                <option value="DISABLED">Disabled</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={5}
                max={180}
                value={timerMinutes}
                onChange={(e) => setTimerMinutes(Number(e.target.value))}
                className="w-16 rounded border-2 border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
              />
              <span className="text-xs text-[var(--muted)]">min</span>
              <BrutalistButton
                size="sm"
                variant="blue"
                disabled={saving}
                className="ml-auto"
                onClick={() =>
                  updateSettings(
                    {
                      sessionEndsAt: new Date(Date.now() + timerMinutes * 60 * 1000).toISOString(),
                    },
                    "Session timer started"
                  )
                }
              >
                Start timer
              </BrutalistButton>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold mb-1">Problem Statement</label>
          {isOwner ? (
            <>
              <textarea
                rows={7}
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-2 text-xs font-mono focus:bg-[var(--surface)] focus:outline-none"
              />
              <BrutalistButton
                size="sm"
                variant="primary"
                disabled={saving}
                className="mt-1.5"
                onClick={() => updateSettings({ problemStatement: problem }, "Problem updated")}
              >
                <Save className="w-3 h-3" />
                <span>Save problem</span>
              </BrutalistButton>
            </>
          ) : (
            <div className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-2.5 text-xs whitespace-pre-wrap font-mono">
              {workspace.problemStatement || "No problem statement provided."}
            </div>
          )}
        </div>

        {isOwner && (
          <div>
            <label className="block text-xs font-bold mb-1">
              Interviewer Notes (Private to Owner)
            </label>
            <textarea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Private evaluation notes..."
              className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-2 text-xs focus:bg-[var(--surface)] focus:outline-none"
            />
            <BrutalistButton
              size="sm"
              variant="yellow"
              disabled={saving}
              className="mt-1.5"
              onClick={() => updateSettings({ interviewerNotes: notes }, "Private notes saved")}
            >
              <Save className="w-3 h-3" />
              <span>Save notes</span>
            </BrutalistButton>
          </div>
        )}
      </div>
    </div>
  );
}
