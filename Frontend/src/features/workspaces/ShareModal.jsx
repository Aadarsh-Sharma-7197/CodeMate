import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, Trash2, X } from "lucide-react";
import { workspacesApi } from "./workspacesApi.js";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";
import { toast } from "../../stores/toastStore.js";

export function ShareModal({ isOpen, onClose, workspaceId, isOwner }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState("EDITOR");
  const [allowGuest, setAllowGuest] = useState(false);
  const [expiresInHours, setExpiresInHours] = useState(72);
  const [latestLink, setLatestLink] = useState("");

  const { data: members = [] } = useQuery({
    queryKey: ["workspace", workspaceId, "members"],
    queryFn: async () => (await workspacesApi.listMembers(workspaceId)).data.members,
    enabled: isOpen,
  });

  const { data: invites = [] } = useQuery({
    queryKey: ["workspace", workspaceId, "invites"],
    queryFn: async () => (await workspacesApi.listInvites(workspaceId)).data.invitations,
    enabled: isOpen && isOwner,
  });

  const createInviteMutation = useMutation({
    mutationFn: () =>
      workspacesApi.createInvite(workspaceId, { role, allowGuest, expiresInHours }),
    onSuccess: (res) => {
      const link = `${window.location.origin}/join/${res.data.invitation.token}`;
      setLatestLink(link);
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "invites"] });
      toast({ title: "Invitation link created", variant: "success" });
    },
    onError: (err) => toast({ title: "Failed to create invite", description: err.message, variant: "error" }),
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="brutalist-card w-full max-w-lg bg-[var(--surface)] p-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg">SHARE &amp; MEMBERS</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[var(--background)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {isOwner && (
          <div className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-3.5 mb-5">
            <h3 className="text-xs font-bold uppercase mb-3">Create Invitation Link</h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded border-2 border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="EDITOR">Editor (Read &amp; Write)</option>
                  <option value="VIEWER">Viewer (Read-only)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expires in (hours)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  className="w-full rounded border-2 border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={allowGuest}
                onChange={(e) => setAllowGuest(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Allow guest access (no account required)</span>
            </label>

            <BrutalistButton
              type="button"
              variant="primary"
              className="w-full"
              onClick={() => createInviteMutation.mutate()}
              disabled={createInviteMutation.isPending}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Generate Invite Link</span>
            </BrutalistButton>

            {latestLink && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] p-2">
                <input
                  readOnly
                  value={latestLink}
                  className="flex-1 bg-transparent text-xs font-mono outline-none"
                />
                <BrutalistButton
                  size="sm"
                  variant="yellow"
                  onClick={async () => {
                    await navigator.clipboard.writeText(latestLink);
                    toast({ title: "Invite link copied", variant: "success" });
                  }}
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </BrutalistButton>
              </div>
            )}
          </div>
        )}

        <div>
          <h3 className="text-xs font-bold uppercase mb-2">Members ({members.length})</h3>
          <div className="flex flex-col gap-1.5">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold">{m.displayName}</span>
                  <span className="text-[var(--muted)] ml-2 font-mono">@{m.username}</span>
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && m.role !== "OWNER" ? (
                    <>
                      <select
                        value={m.role}
                        onChange={async (e) => {
                          await workspacesApi.updateMemberRole(workspaceId, m.id, e.target.value);
                          queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "members"] });
                        }}
                        className="rounded border-2 border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-xs font-semibold"
                      >
                        <option value="EDITOR">EDITOR</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          await workspacesApi.removeMember(workspaceId, m.id);
                          queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "members"] });
                        }}
                        className="text-[var(--muted)] hover:text-[var(--error)]"
                        title="Remove member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="font-mono font-bold">{m.role}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {isOwner && invites.some((i) => !i.revokedAt) && (
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase mb-2">Active Invitations</h3>
            <div className="flex flex-col gap-1.5">
              {invites
                .filter((i) => !i.revokedAt)
                .map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold">
                      {inv.role} {inv.allowGuest ? "· Guest allowed" : ""} · Uses: {inv.useCount}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await workspacesApi.revokeInvite(workspaceId, inv.id);
                        queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "invites"] });
                      }}
                      className="text-[var(--error)] font-bold hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
