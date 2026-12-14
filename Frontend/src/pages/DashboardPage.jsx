import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Link2,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "../features/auth/useAuth.js";
import { workspacesApi } from "../features/workspaces/workspacesApi.js";
import { CreateWorkspaceModal } from "../features/workspaces/CreateWorkspaceModal.jsx";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { toast } from "../stores/toastStore.js";

const LANG_ACCENT = {
  javascript: "bg-[var(--brand-yellow)]",
  typescript: "bg-[var(--brand-blue)]",
  python: "bg-[var(--brand-green)]",
  java: "bg-[var(--brand-peach)]",
  c: "bg-[var(--brand-purple)]",
  cpp: "bg-[var(--brand-pink)]",
};

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();

  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("RECENT");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [joinInput, setJoinInput] = useState("");

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => (await workspacesApi.list()).data.workspaces,
  });

  const createMutation = useMutation({
    mutationFn: workspacesApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setIsCreateOpen(false);
      toast({ title: "Workspace created!", variant: "success" });
      navigate(`/workspace/${res.data.workspace.id}`);
    },
    onError: (err) => toast({ title: "Failed to create workspace", description: err.message, variant: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: workspacesApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast({ title: "Workspace deleted", variant: "info" });
    },
    onError: (err) => toast({ title: "Failed to delete workspace", description: err.message, variant: "error" }),
  });

  const leaveMutation = useMutation({
    mutationFn: workspacesApi.leave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast({ title: "Left workspace", variant: "info" });
    },
    onError: (err) => toast({ title: "Failed to leave workspace", description: err.message, variant: "error" }),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces
      .filter((ws) => {
        if (filter === "OWNED" && ws.role !== "OWNER") return false;
        if (filter === "SHARED" && ws.role === "OWNER") return false;
        if (q && !ws.name.toLowerCase().includes(q) && !ws.defaultLanguage.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "NAME") return a.name.localeCompare(b.name);
        return new Date(b.lastOpenedAt || b.updatedAt) - new Date(a.lastOpenedAt || a.updatedAt);
      });
  }, [workspaces, filter, search, sortBy]);

  const handleJoinByToken = (e) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;
    const token = raw.includes("/join/") ? raw.split("/join/").pop().split("?")[0] : raw;
    navigate(`/join/${encodeURIComponent(token)}`);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex flex-col">
      <header className="border-b-2 border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" aria-label="CodeMate home" className="flex items-center gap-2 font-display text-lg">
            <ByteMascot pose="coding" size={32} />
            <span>CodeMate</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <BrutalistBadge variant="blue" className="hidden sm:inline-flex">
              {user?.displayName} {user?.isGuest ? "(Guest)" : ""}
            </BrutalistBadge>
            <Link
              to="/settings"
              className="brutalist-btn bg-[var(--brand-yellow)] p-2"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={async () => {
                try {
                  await logout(() => navigate("/", { replace: true, flushSync: true }));
                } catch (error) {
                  toast({ title: "Couldn't sign out", description: error.message, variant: "error" });
                }
              }}
              className="brutalist-btn bg-[var(--brand-pink)] p-2"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl">
              HEY, {user?.displayName?.toUpperCase() || "CODER"}!
            </h1>
            <p className="text-sm text-[var(--muted)] mt-0.5">
              Open a collaborative session, spin up a workspace, or join via invite link.
            </p>
          </div>

          {!user?.isGuest && (
            <BrutalistButton variant="primary" size="lg" onClick={() => setIsCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>New workspace</span>
            </BrutalistButton>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workspaces by name or language..."
              className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-2 text-sm focus:outline-none"
            />
          </div>

          <form onSubmit={handleJoinByToken} className="flex gap-2">
            <div className="relative">
              <Link2 className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste invite link or token"
                className="rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-2 text-sm w-56 focus:outline-none"
              />
            </div>
            <BrutalistButton type="submit" variant="blue">
              Join
            </BrutalistButton>
          </form>
        </div>

        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2">
            {[
              { id: "ALL", label: "All", bg: "yellow" },
              { id: "OWNED", label: "Owned", bg: "green" },
              { id: "SHARED", label: "Shared", bg: "purple" },
            ].map((tab) => (
              <BrutalistButton
                key={tab.id}
                size="sm"
                variant={filter === tab.id ? tab.bg : "surface"}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </BrutalistButton>
            ))}
          </div>

          <select
            aria-label="Sort workspaces"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold focus:outline-none"
          >
            <option value="RECENT">Recently opened</option>
            <option value="NAME">Name (A-Z)</option>
          </select>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="brutalist-card h-36 bg-[var(--surface)] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="brutalist-card p-10 text-center bg-[var(--surface)] flex flex-col items-center">
            <ByteMascot pose="sleeping" size={88} className="mb-3" />
            <h2 className="font-display text-xl">IT&apos;S A LITTLE QUIET IN HERE.</h2>
            <p className="text-sm text-[var(--muted)] mt-1 max-w-sm">
              {search
                ? "No workspaces matched your search."
                : "Create your first workspace and bring your coding crew together."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((ws) => (
              <div
                key={ws.id}
                className="brutalist-card overflow-hidden flex flex-col justify-between bg-[var(--surface)]"
              >
                <div className={`h-2.5 border-b-2 border-[var(--border)] ${LANG_ACCENT[ws.defaultLanguage] || "bg-[var(--brand-blue)]"}`} />
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/workspace/${ws.id}`}
                        className="font-bold text-base hover:underline truncate flex items-center gap-1"
                      >
                        <span className="truncate">{ws.name}</span>
                        <ArrowUpRight className="w-4 h-4 shrink-0" />
                      </Link>
                      <BrutalistBadge variant={ws.role === "OWNER" ? "yellow" : "purple"}>
                        {ws.role}
                      </BrutalistBadge>
                    </div>

                    <p className="text-xs text-[var(--muted)] mt-1.5 line-clamp-2 min-h-[2rem]">
                      {ws.description || `${ws.mode === "INTERVIEW" ? "Interview" : "Standard"} workspace`}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t-2 border-[var(--border)]/15 text-xs">
                    <div className="flex items-center gap-3 font-mono font-semibold">
                      <span>{ws.defaultLanguage}</span>
                      <span className="flex items-center gap-1 text-[var(--muted)]">
                        <Users className="w-3.5 h-3.5" />
                        {ws.memberCount || 1}
                      </span>
                    </div>

                    {ws.role === "OWNER" ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${ws.name}"? This cannot be undone.`)) {
                            deleteMutation.mutate(ws.id);
                          }
                        }}
                        className="text-[var(--muted)] hover:text-[var(--error)] p-1 rounded"
                        title="Delete workspace"
                        aria-label={`Delete ${ws.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Leave "${ws.name}"?`)) {
                            leaveMutation.mutate(ws.id);
                          }
                        }}
                        className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--error)]"
                      >
                        Leave
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <CreateWorkspaceModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={(payload) => createMutation.mutateAsync(payload)}
        isPending={createMutation.isPending}
      />
    </div>
  );
}
