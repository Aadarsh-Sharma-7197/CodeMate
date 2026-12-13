import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AUTH_QUERY_KEY, useAuth } from "../features/auth/useAuth.js";
import { apiRequest } from "../services/apiClient.js";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistButton } from "../components/ui/Brutalist.jsx";
import { toast } from "../stores/toastStore.js";

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || "");

  const { data: prefs, isLoading } = useQuery({
    queryKey: ["user", "preferences"],
    queryFn: async () => (await apiRequest("/users/me/preferences")).data.preferences,
  });

  const [formPrefs, setFormPrefs] = useState({
    theme: "codemate-dark",
    fontSize: 14,
    tabSize: 2,
    wordWrap: false,
    minimapEnabled: false,
  });

  useEffect(() => {
    if (prefs) setFormPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (user?.displayName) setDisplayName(user.displayName);
  }, [user?.displayName]);

  const profileMutation = useMutation({
    mutationFn: (payload) => apiRequest("/users/me", { method: "PATCH", body: payload }),
    onSuccess: (res) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, res.data.user);
      toast({ title: "Profile updated", variant: "success" });
    },
    onError: (err) => toast({ title: "Update failed", description: err.message, variant: "error" }),
  });

  const prefsMutation = useMutation({
    mutationFn: (payload) => apiRequest("/users/me/preferences", { method: "PATCH", body: payload }),
    onSuccess: (res) => {
      queryClient.setQueryData(["user", "preferences"], res.data.preferences);
      toast({ title: "Editor preferences saved", variant: "success" });
    },
    onError: (err) => toast({ title: "Save failed", description: err.message, variant: "error" }),
  });

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)]">
      <header className="border-b-2 border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/dashboard" className="brutalist-btn bg-[var(--brand-yellow)] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to workspaces</span>
          </Link>
          <div className="flex items-center gap-2 font-display text-base">
            <ByteMascot pose="coding" size={28} />
            <span>SETTINGS</span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-6">
        {!user?.isGuest && (
          <section className="brutalist-card p-6 bg-[var(--surface)]">
            <h2 className="font-display text-lg">PROFILE</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Username: <span className="font-mono font-bold text-[var(--ink)]">{user?.username}</span>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                profileMutation.mutate({ displayName });
              }}
              className="mt-4 flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1 w-full">
                <label htmlFor="displayName" className="block text-xs font-bold mb-1">
                  Display name
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
                />
              </div>
              <BrutalistButton type="submit" disabled={profileMutation.isPending} variant="primary">
                Save profile
              </BrutalistButton>
            </form>
          </section>
        )}

        <section className="brutalist-card p-6 bg-[var(--surface)]">
          <h2 className="font-display text-lg">EDITOR PREFERENCES</h2>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            Choose your personal Monaco Editor theme (light or dark) and formatting settings.
          </p>

          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin mt-4" />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                prefsMutation.mutate(formPrefs);
              }}
              className="mt-4 grid sm:grid-cols-2 gap-4"
            >
              <div>
                <label htmlFor="pref-theme" className="block text-xs font-bold mb-1">
                  Editor Theme
                </label>
                <select
                  id="pref-theme"
                  value={formPrefs.theme}
                  onChange={(e) => setFormPrefs((p) => ({ ...p, theme: e.target.value }))}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                >
                  <option value="codemate-light">CodeMate Light</option>
                  <option value="codemate-dark">CodeMate Dark</option>
                  <option value="vs-dark">VS Dark</option>
                  <option value="hc-black">High Contrast</option>
                </select>
              </div>

              <div>
                <label htmlFor="pref-font" className="block text-xs font-bold mb-1">
                  Font size (px)
                </label>
                <input
                  id="pref-font"
                  type="number"
                  min={10}
                  max={28}
                  value={formPrefs.fontSize}
                  onChange={(e) => setFormPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pref-tab" className="block text-xs font-bold mb-1">
                  Tab size
                </label>
                <select
                  id="pref-tab"
                  value={formPrefs.tabSize}
                  onChange={(e) => setFormPrefs((p) => ({ ...p, tabSize: Number(e.target.value) }))}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                  <option value={8}>8 spaces</option>
                </select>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPrefs.wordWrap}
                    onChange={(e) => setFormPrefs((p) => ({ ...p, wordWrap: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  <span>Word wrap</span>
                </label>
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPrefs.minimapEnabled}
                    onChange={(e) => setFormPrefs((p) => ({ ...p, minimapEnabled: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  <span>Show minimap</span>
                </label>
              </div>

              <div className="sm:col-span-2 flex justify-end mt-2">
                <BrutalistButton type="submit" disabled={prefsMutation.isPending} variant="green">
                  Save preferences
                </BrutalistButton>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
