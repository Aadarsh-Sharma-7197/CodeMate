import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../features/auth/useAuth.js";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { toast } from "../stores/toastStore.js";

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";
  const { login, isLoggingIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await login({ identifier, password });
      toast({ title: "Welcome back!", variant: "success" });
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid credentials");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl brutalist-card overflow-hidden grid md:grid-cols-12">
        {/* Illustrated Side Panel */}
        <div className="md:col-span-5 bg-[var(--brand-yellow)] border-b-2 md:border-b-0 md:border-r-2 border-[var(--border)] p-6 flex flex-col justify-between">
          <Link to="/" className="inline-flex items-center gap-2 font-display text-base">
            <ByteMascot pose="welcoming" size={30} />
            <span>CodeMate</span>
          </Link>

          <div className="my-6 flex flex-col items-start">
            <ByteMascot pose="welcoming" size={96} className="mb-4" />
            <BrutalistBadge variant="surface" className="mb-2">
              Better code. Together.
            </BrutalistBadge>
            <h2 className="font-display text-2xl leading-tight">
              HEY, CODING BUDDY!
            </h2>
            <p className="text-xs mt-2 leading-relaxed">
              Your workspaces, live cursors, and AI Mate are waiting right where you left them.
            </p>
          </div>

          <span className="font-mono text-[11px] font-semibold">
            CRDT Sync · Sandboxed Run
          </span>
        </div>

        {/* Form */}
        <div className="md:col-span-7 bg-[var(--surface)] p-6 sm:p-8 flex flex-col justify-center">
          <h1 className="font-display text-2xl">SIGN IN</h1>
          <p className="text-xs text-[var(--muted)] mt-1">
            Enter your email or username to continue.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border-2 border-[var(--border)] bg-[var(--brand-pink)] px-3 py-2 text-xs font-semibold"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <div>
              <label htmlFor="identifier" className="block text-xs font-bold mb-1">
                Email or username
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
                placeholder="alice@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 pr-9 text-sm focus:bg-[var(--surface)] focus:outline-none"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <BrutalistButton type="submit" disabled={isLoggingIn} variant="primary" size="lg" className="w-full mt-1">
              {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isLoggingIn ? "Signing in..." : "Sign in"}</span>
            </BrutalistButton>
          </form>

          <p className="text-xs text-[var(--muted)] mt-5 text-center">
            New to CodeMate?{" "}
            <Link to="/register" className="font-bold text-[var(--ink)] underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
