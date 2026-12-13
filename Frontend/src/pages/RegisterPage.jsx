import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../features/auth/useAuth.js";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { toast } from "../stores/toastStore.js";

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";
  const { register, isRegistering } = useAuth();

  const [form, setForm] = useState({
    username: "",
    displayName: "",
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await register(form);
      toast({ title: "Account created!", variant: "success" });
      navigate(redirect, { replace: true });
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      setError(detailMsg || err.message || "Registration failed");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl brutalist-card overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-5 bg-[var(--brand-green)] border-b-2 md:border-b-0 md:border-r-2 border-[var(--border)] p-6 flex flex-col justify-between">
          <Link to="/" className="inline-flex items-center gap-2 font-display text-base">
            <ByteMascot pose="coding" size={30} />
            <span>CodeMate</span>
          </Link>

          <div className="my-6">
            <ByteMascot pose="celebrating" size={96} className="mb-4" />
            <BrutalistBadge variant="surface" className="mb-2">
              Meet your coding crew
            </BrutalistBadge>
            <h2 className="font-display text-2xl leading-tight">
              EVERY GREAT PROJECT STARTS SOMEWHERE.
            </h2>
            <p className="text-xs mt-2 leading-relaxed">
              Spin up a shared workspace, invite your team, and ship faster with AI Mate.
            </p>
          </div>

          <span className="font-mono text-[11px] font-semibold">
            Free to start · Multi-file IDE
          </span>
        </div>

        <div className="md:col-span-7 bg-[var(--surface)] p-6 sm:p-8 flex flex-col justify-center">
          <h1 className="font-display text-2xl">CREATE ACCOUNT</h1>
          <p className="text-xs text-[var(--muted)] mt-1">
            Set up your developer profile in seconds.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border-2 border-[var(--border)] bg-[var(--brand-pink)] px-3 py-2 text-xs font-semibold"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <div>
              <label htmlFor="username" className="block text-xs font-bold mb-1">
                Username
              </label>
              <input
                id="username"
                type="text"
                required
                value={form.username}
                onChange={handleChange("username")}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
                placeholder="alice_dev"
              />
            </div>

            <div>
              <label htmlFor="displayName" className="block text-xs font-bold mb-1">
                Display name
              </label>
              <input
                id="displayName"
                type="text"
                required
                value={form.displayName}
                onChange={handleChange("displayName")}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
                placeholder="Alice Dev"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-bold mb-1">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={handleChange("email")}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
                placeholder="alice@example.com"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-bold mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={form.password}
                  onChange={handleChange("password")}
                  className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 pr-9 text-sm focus:bg-[var(--surface)] focus:outline-none"
                  placeholder="At least 8 characters"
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

            <BrutalistButton type="submit" disabled={isRegistering} variant="primary" size="lg" className="w-full mt-1">
              {isRegistering && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isRegistering ? "Creating account..." : "Create account"}</span>
            </BrutalistButton>
          </form>

          <p className="text-xs text-[var(--muted)] mt-4 text-center">
            Already have an account?{" "}
            <Link to="/login" className="font-bold text-[var(--ink)] underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
