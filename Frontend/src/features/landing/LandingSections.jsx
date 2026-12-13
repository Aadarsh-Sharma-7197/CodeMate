import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ByteMascot } from "../../components/ui/ByteMascot.jsx";
import { BrutalistBadge } from "../../components/ui/Brutalist.jsx";

const FAQ_ITEMS = [
  {
    q: "What is CodeMate?",
    a: "CodeMate is a browser-based collaborative IDE with real-time CRDT multi-file editing, sandboxed code execution, persistent workspaces, and AI Mate—your context-aware coding companion.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Everything runs in your modern web browser, including Monaco Editor, real-time synchronization, and code execution.",
  },
  {
    q: "Can multiple people edit simultaneously?",
    a: "Yes. CodeMate uses Yjs CRDTs over authenticated Socket.IO connections so multiple collaborators can type in the same file at the same time with live cursors and selections.",
  },
  {
    q: "Which programming languages are supported?",
    a: "The editor provides syntax highlighting for JavaScript, TypeScript, Python, Java, C, C++, Go, HTML, CSS, JSON, Markdown, and SQL. Sandboxed execution supports JavaScript, Python, Java, C, and C++.",
  },
  {
    q: "How does AI Mate handle privacy and edit safety?",
    a: "AI conversations are private to you unless you click Share with Workspace. Sensitive files like .env and keys are excluded by default, and AI code edits always require human approval in a diff view.",
  },
  {
    q: "Can I invite someone without an account?",
    a: "Yes. Workspace owners can enable guest access on an invitation link so candidates or teammates can join immediately with a server-issued guest identity.",
  },
];

export function LandingSections() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <>
      {/* Section 5: Varied Editorial Features */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="font-display text-3xl sm:text-4xl mb-10">
          BUILT FOR CODING CREWS
        </h2>

        <div className="flex flex-col gap-8">
          {/* Feature 1 + 2 Asymmetric Split */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 brutalist-card p-6 bg-[var(--brand-yellow)] flex flex-col justify-between gap-4">
              <div>
                <BrutalistBadge variant="surface" className="mb-3">
                  Real-time CRDTs
                </BrutalistBadge>
                <h3 className="font-display text-2xl">
                  TWO KEYBOARDS. ONE BRAINCELL.
                </h3>
                <p className="text-sm mt-2 leading-relaxed max-w-xl">
                  Edit the same file simultaneously with zero lockouts. Live remote
                  cursors, selection highlights, and automatic reconnection keep
                  everyone in sync.
                </p>
              </div>
              <div className="flex items-center gap-4 pt-2">
                <ByteMascot pose="collaborating" size={68} />
                <span className="font-mono text-xs bg-[var(--surface)] border-2 border-[var(--border)] px-3 py-1.5 rounded-lg">
                  Yjs CRDT · Per-user undo
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 brutalist-card p-6 bg-[var(--brand-pink)] flex flex-col justify-between gap-4">
              <div>
                <BrutalistBadge variant="surface" className="mb-3">
                  AI Mate
                </BrutalistBadge>
                <h3 className="font-display text-2xl">
                  MEET YOUR THIRD TEAMMATE.
                </h3>
                <p className="text-sm mt-2 leading-relaxed">
                  Explain tricky functions, debug runtime errors, and review
                  proposed diffs before a single line touches shared code.
                </p>
              </div>
              <div className="flex justify-end">
                <ByteMascot pose="thinking" size={68} />
              </div>
            </div>
          </div>

          {/* Feature 3 + 4 Reversed Split */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 brutalist-card p-6 bg-[var(--brand-blue)] flex flex-col justify-between gap-4">
              <div>
                <BrutalistBadge variant="surface" className="mb-3">
                  Multi-file workspaces
                </BrutalistBadge>
                <h3 className="font-display text-2xl">
                  MAKE ROOM FOR BIG IDEAS.
                </h3>
                <p className="text-sm mt-2 leading-relaxed">
                  Organize folders, rename files without losing collaborative
                  history, open multiple tabs, and export your project as a ZIP.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 brutalist-card p-6 bg-[var(--brand-green)] flex flex-col justify-between gap-4">
              <div>
                <BrutalistBadge variant="surface" className="mb-3">
                  Sandboxed execution
                </BrutalistBadge>
                <h3 className="font-display text-2xl">
                  WRITE IT. RUN IT. BREAK IT. FIX IT.
                </h3>
                <p className="text-sm mt-2 leading-relaxed max-w-xl">
                  Run JavaScript, Python, Java, C, and C++ through isolated
                  execution adapters with standard input, timing metrics, and
                  shared execution history.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <ByteMascot pose="debugging" size={64} />
                <span className="font-mono text-xs bg-[var(--surface)] border-2 border-[var(--border)] px-3 py-1.5 rounded-lg">
                  Fix with AI → Diff Review
                </span>
              </div>
            </div>
          </div>

          {/* Feature 5 + 6 Full-Width Banner Pair */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="brutalist-card p-6 bg-[var(--surface)]">
              <BrutalistBadge variant="purple" className="mb-3">
                Persistent MongoDB State
              </BrutalistBadge>
              <h3 className="font-display text-xl">
                YOUR CODE ISN&apos;T GOING ANYWHERE.
              </h3>
              <p className="text-sm text-[var(--muted)] mt-2">
                Incremental Yjs updates, compacted snapshots, and named
                checkpoints let you compare versions and restore safely.
              </p>
            </div>

            <div className="brutalist-card p-6 bg-[var(--brand-peach)]">
              <BrutalistBadge variant="surface" className="mb-3">
                Interviews &amp; Mentoring
              </BrutalistBadge>
              <h3 className="font-display text-xl">
                LEARNING IS BETTER TOGETHER.
              </h3>
              <p className="text-sm mt-2">
                Use the Interview template for shared problem statements, session
                timers, read-only observation mode, and configurable AI policies.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: How CodeMate Works */}
      <section id="how-it-works" className="border-t-2 border-b-2 border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="font-display text-3xl mb-10">HOW CODEMATE WORKS</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                num: "01",
                bg: "bg-[var(--brand-yellow)]",
                title: "Create your workspace",
                desc: "Pick a language and mode—Standard IDE or Interview & Mentoring.",
              },
              {
                num: "02",
                bg: "bg-[var(--brand-blue)]",
                title: "Invite your coding crew",
                desc: "Share an expiring link with Editor or Viewer permissions.",
              },
              {
                num: "03",
                bg: "bg-[var(--brand-green)]",
                title: "Build, debug, and ship",
                desc: "Code together, run in a sandbox, and ask AI Mate when stuck.",
              },
            ].map((step) => (
              <div key={step.num} className={`brutalist-card p-6 ${step.bg}`}>
                <span className="font-display text-3xl block mb-3">{step.num}</span>
                <h3 className="font-bold text-lg">{step.title}</h3>
                <p className="text-sm mt-1.5 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: AI Mate Showcase */}
      <section id="ai-mate" className="max-w-6xl mx-auto px-6 py-16">
        <div className="brutalist-card p-6 sm:p-8 bg-[var(--brand-purple)]/35 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <BrutalistBadge variant="purple" className="mb-3">
              AI Mate · Human-in-the-Loop
            </BrutalistBadge>
            <h2 className="font-display text-2xl sm:text-3xl">
              YOUR CODING BUDDY NEVER RUNS OUT OF PATIENCE.
            </h2>
            <p className="text-sm mt-3 leading-relaxed max-w-xl">
              Select code in Monaco to explain complexity, attach execution
              errors to diagnose bugs, or request a review. AI Mate proposes
              structured diffs—you decide what lands in the shared workspace.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-col items-center gap-3">
            <ByteMascot pose="celebrating" size={108} />
            <div className="flex flex-wrap justify-center gap-2">
              <BrutalistBadge variant="surface">Explain code</BrutalistBadge>
              <BrutalistBadge variant="yellow">Fix with AI</BrutalistBadge>
              <BrutalistBadge variant="green">Generate tests</BrutalistBadge>
            </div>
          </div>
        </div>
      </section>

      {/* Section 8 & 9: Use Cases + Under the Hood */}
      <section id="use-cases" className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-2 gap-8">
          <div className="brutalist-card p-6 bg-[var(--surface)]">
            <h2 className="font-display text-2xl mb-4">WHO IT&apos;S FOR</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              {[
                "Pair programming sessions",
                "Technical coding interviews",
                "Student problem solving",
                "Developer mentoring",
                "Weekend side projects",
                "Live bug bashing",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 font-semibold"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="brutalist-card p-6 bg-[var(--brand-yellow)]/45">
            <h2 className="font-display text-2xl mb-4">UNDER THE HOOD</h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              <li>
                <strong>Yjs CRDT Sync:</strong> Conflict-free binary updates over authenticated Socket.IO.
              </li>
              <li>
                <strong>Server-Enforced RBAC:</strong> Viewers are blocked from document mutations at the socket layer.
              </li>
              <li>
                <strong>MongoDB Persistence:</strong> Incremental update logs + compacted snapshots survive restarts.
              </li>
              <li>
                <strong>Sandboxed Execution:</strong> Judge0 CE &amp; Piston adapters isolate untrusted code.
              </li>
              <li>
                <strong>Scoped AI Context:</strong> Excludes <code>.env</code> and secrets by default.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 10: FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-6 py-16">
        <h2 className="font-display text-3xl mb-6">FREQUENTLY ASKED QUESTIONS</h2>
        <div className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="brutalist-card overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4 font-bold text-sm hover:bg-[var(--background)]"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[var(--muted)] border-t border-[var(--border)]/15 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
