import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AUTH_QUERY_KEY, useAuth } from "../features/auth/useAuth.js";
import { workspacesApi } from "../features/workspaces/workspacesApi.js";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { toast } from "../stores/toastStore.js";

export function JoinInvitePage() {
  const { inviteToken } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useAuth();
  const [guestName, setGuestName] = useState("");

  const { data: invite, isLoading, error } = useQuery({
    queryKey: ["invite", inviteToken],
    queryFn: async () => (await workspacesApi.previewInvite(inviteToken)).data.invitation,
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: (payload) => workspacesApi.acceptInvite(inviteToken, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast({ title: "Joined workspace!", variant: "success" });
      navigate(`/workspace/${res.data.workspaceId}`, { replace: true });
    },
    onError: (err) => toast({ title: "Could not join", description: err.message, variant: "error" }),
  });

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (error || !invite) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex items-center justify-center p-4">
        <div className="brutalist-card max-w-sm w-full p-6 text-center bg-[var(--surface)]">
          <div className="flex justify-center mb-3">
            <ByteMascot pose="confused" size={80} />
          </div>
          <h1 className="font-display text-lg">INVITATION EXPIRED</h1>
          <p className="text-xs text-[var(--muted)] mt-1">
            {error?.message || "This invitation link is no longer active."}
          </p>
          <Link to="/dashboard" className="inline-block mt-4">
            <BrutalistButton variant="yellow">Go to dashboard</BrutalistButton>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex items-center justify-center p-4">
      <div className="brutalist-card max-w-sm w-full p-6 bg-[var(--surface)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 font-display text-sm">
            <ByteMascot pose="welcoming" size={30} />
            <span>CodeMate</span>
          </div>
          <BrutalistBadge variant="purple">{invite.role}</BrutalistBadge>
        </div>

        <h1 className="font-display text-xl">{invite.workspaceName}</h1>
        <p className="text-xs text-[var(--muted)] mt-1">
          You&apos;ve been invited to collaborate ({invite.defaultLanguage}).
        </p>

        {user ? (
          <div className="mt-5">
            <p className="text-xs text-[var(--muted)] mb-3">
              Joining as <span className="font-bold text-[var(--ink)]">{user.displayName}</span>
            </p>
            <BrutalistButton
              variant="primary"
              size="lg"
              className="w-full"
              disabled={acceptMutation.isPending}
              onClick={() => acceptMutation.mutate({})}
            >
              {acceptMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Accept &amp; Open Workspace</span>
            </BrutalistButton>
          </div>
        ) : invite.allowGuest ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              acceptMutation.mutate({ guestName: guestName.trim() || "Guest" });
            }}
            className="mt-5 flex flex-col gap-3"
          >
            <div>
              <label htmlFor="guest-name" className="block text-xs font-bold mb-1">
                Join as guest
              </label>
              <input
                id="guest-name"
                type="text"
                required
                maxLength={40}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Enter your display name"
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
              />
            </div>
            <BrutalistButton type="submit" variant="primary" size="lg" className="w-full" disabled={acceptMutation.isPending}>
              Join as Guest
            </BrutalistButton>
            <div className="text-center text-xs text-[var(--muted)] mt-1">
              Or{" "}
              <Link to={`/login?redirect=/join/${inviteToken}`} className="font-bold text-[var(--ink)] underline">
                sign in
              </Link>{" "}
              with your account
            </div>
          </form>
        ) : (
          <div className="mt-5 flex flex-col gap-2">
            <Link to={`/login?redirect=/join/${inviteToken}`}>
              <BrutalistButton variant="primary" size="lg" className="w-full">
                Sign in to join
              </BrutalistButton>
            </Link>
            <Link to={`/register?redirect=/join/${inviteToken}`}>
              <BrutalistButton variant="surface" size="lg" className="w-full">
                Create an account
              </BrutalistButton>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
