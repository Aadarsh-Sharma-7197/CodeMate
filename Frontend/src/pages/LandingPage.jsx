import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Code2, Link2 } from "lucide-react";
import { ByteMascot } from "../components/ui/ByteMascot.jsx";
import { BrutalistBadge, BrutalistButton } from "../components/ui/Brutalist.jsx";
import { CodingAdventureHero } from "../features/landing/CodingAdventureHero.jsx";
import { InteractiveDemoPreview } from "../features/landing/InteractiveDemoPreview.jsx";
import { LandingSections } from "../features/landing/LandingSections.jsx";
import { useAuth } from "../features/auth/useAuth.js";

const MARQUEE_TEXT =
  "CODE TOGETHER ✦ BUILD SOMETHING GREAT ✦ YOUR AI CODING COMPANION ✦ REAL-TIME CRDT SYNC ✦ BETTER CODE. TOGETHER. ✦ ";

export function LandingPage() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const [inviteInput, setInviteInput] = useState("");
  const startPath = user ? "/dashboard" : "/register";

  const handleQuickJoin = (e) => {
    e.preventDefault();
    const raw = inviteInput.trim();
    if (!raw) return;
    const token = raw.includes("/join/") ? raw.split("/join/").pop().split("?")[0] : raw;
    navigate(`/join/${encodeURIComponent(token)}`);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex flex-col">
      {/* Section 1: Animated Announcement Strip */}
      <div className="border-b-2 border-[var(--border)] bg-[var(--brand-pink)] overflow-hidden py-1.5">
        <div className="flex whitespace-nowrap animate-marquee font-bold text-xs tracking-wide uppercase">
          <span>{MARQUEE_TEXT.repeat(3)}</span>
          <span aria-hidden="true">{MARQUEE_TEXT.repeat(3)}</span>
        </div>
      </div>

      {/* Section 2: Colorful Neo-Brutalist Navigation */}
      <header className="sticky top-0 z-40 border-b-2 border-[var(--border)] bg-[var(--background)]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <ByteMascot pose="welcoming" size={34} />
            <span className="font-display text-lg tracking-tight">CodeMate</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2">
            {[
              { href: "#features", label: "Features", bg: "bg-[var(--brand-peach)]" },
              { href: "#how-it-works", label: "How it works", bg: "bg-[var(--brand-yellow)]" },
              { href: "#ai-mate", label: "AI Mate", bg: "bg-[var(--brand-purple)]" },
              { href: "#use-cases", label: "Use cases", bg: "bg-[var(--brand-green)]" },
              { href: "#faq", label: "FAQ", bg: "bg-[var(--brand-blue)]" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`brutalist-btn ${item.bg} px-3 py-1 text-xs font-bold`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <Link to="/dashboard" className="brutalist-btn bg-[var(--brand-orange)] px-3.5 py-1.5 text-xs font-bold">
                Dashboard
              </Link>
            ) : !isLoading && (
              <>
                <Link to="/login" className="brutalist-btn bg-[var(--surface)] px-3 py-1.5 text-xs font-bold">
                  Login
                </Link>
                <Link to="/register" className="brutalist-btn bg-[var(--brand-orange)] px-3.5 py-1.5 text-xs font-bold">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Section 3: Hero Composition */}
        <section className="max-w-6xl mx-auto px-6 pt-10 pb-10 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 mb-4">
              <BrutalistBadge variant="yellow">CRDT Multi-File IDE</BrutalistBadge>
              <BrutalistBadge variant="green">AI Mate Inside</BrutalistBadge>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.03] tracking-tight">
              GREAT CODE IS A TEAM SPORT.
            </h1>

            <p className="text-base sm:text-lg text-[var(--muted)] mt-4 max-w-xl leading-relaxed">
              Code together in real time, run your programs in a sandbox, and
              solve problems with an AI coding companion — all inside one
              collaborative workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-7">
              <Link to={startPath}>
                <BrutalistButton size="lg" variant="primary">
                  <span>Start Coding</span>
                  <ArrowRight className="w-4 h-4" />
                </BrutalistButton>
              </Link>
              <Link to="/dashboard">
                <BrutalistButton size="lg" variant="yellow">
                  <span>Open Workspaces</span>
                </BrutalistButton>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="brutalist-card p-5 bg-[var(--surface)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-sm">Join a Workspace</span>
                <BrutalistBadge variant="pink">Invite Link</BrutalistBadge>
              </div>
              <p className="text-xs text-[var(--muted)] mb-4">
                Have an invitation token from a teammate or interviewer? Jump right in.
              </p>

              <form onSubmit={handleQuickJoin} className="flex flex-col gap-3">
                <div className="relative">
                  <Link2 className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    placeholder="Paste invite link or token..."
                    className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] pl-9 pr-3 py-2 text-sm focus:outline-none"
                  />
                </div>
                <BrutalistButton type="submit" variant="blue" className="w-full">
                  Join Workspace
                </BrutalistButton>
              </form>

              <div className="mt-4 pt-3 border-t-2 border-[var(--border)]/15 flex items-center justify-between text-xs">
                <span className="font-semibold">CodeMate — Better code. Together.</span>
                <Code2 className="w-4 h-4" />
              </div>
            </div>
          </div>
        </section>

        {/* Animated Coding Adventure Horizon */}
        <CodingAdventureHero />

        {/* Section 4: Interactive Product Preview */}
        <InteractiveDemoPreview />

        {/* Sections 5-10 */}
        <LandingSections />

        {/* Section 11: Final CTA */}
        <section className="border-t-2 border-[var(--border)] bg-[var(--brand-yellow)] py-16">
          <div className="max-w-4xl mx-auto px-6 text-center flex flex-col items-center">
            <ByteMascot pose="celebrating" size={88} className="mb-4" />
            <h2 className="font-display text-3xl sm:text-4xl max-w-xl">
              STOP CODING ALONE. START BUILDING TOGETHER.
            </h2>
            <p className="text-sm sm:text-base mt-3 max-w-md">
              Create your first workspace in seconds or join a teammate&apos;s session.
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              <Link to={startPath}>
                <BrutalistButton size="lg" variant="primary">
                  Start Coding Free
                </BrutalistButton>
              </Link>
              {!user && <Link to="/login">
                <BrutalistButton size="lg" variant="surface">
                  Sign in
                </BrutalistButton>
              </Link>}
            </div>
          </div>
        </section>
      </main>

      {/* Section 12: Footer */}
      <footer className="border-t-2 border-[var(--border)] bg-[var(--surface)] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 font-display text-base">
              <ByteMascot pose="coding" size={28} />
              <span>CodeMate</span>
            </div>
            <p className="text-xs text-[var(--muted)] mt-1">
              Better code. Together. Real-time collaborative browser IDE.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <a href="#features" className="hover:underline">Features</a>
            <a href="#ai-mate" className="hover:underline">AI Mate</a>
            <a href="#faq" className="hover:underline">FAQ</a>
            {user ? (
              <Link to="/dashboard" className="hover:underline">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="hover:underline">Login</Link>
                <Link to="/register" className="hover:underline">Register</Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
