import { useState } from "react";
import { Play, Sparkles, Users, Check } from "lucide-react";
import { BrutalistBadge, BrutalistButton } from "../../components/ui/Brutalist.jsx";

export function InteractiveDemoPreview() {
  const [tab, setTab] = useState("collab");
  const [acceptedFix, setAcceptedFix] = useState(false);

  return (
    <section className="max-w-6xl mx-auto px-6 py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <BrutalistBadge variant="purple" className="mb-2">
            Interactive Product Preview (Simulated Demo)
          </BrutalistBadge>
          <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
            SEE CODEMATE IN ACTION
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <BrutalistButton
            size="sm"
            variant={tab === "collab" ? "yellow" : "surface"}
            onClick={() => setTab("collab")}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Live Collaboration</span>
          </BrutalistButton>
          <BrutalistButton
            size="sm"
            variant={tab === "ai" ? "pink" : "surface"}
            onClick={() => setTab("ai")}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Mate Fix</span>
          </BrutalistButton>
          <BrutalistButton
            size="sm"
            variant={tab === "run" ? "green" : "surface"}
            onClick={() => setTab("run")}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Code</span>
          </BrutalistButton>
        </div>
      </div>

      <div className="brutalist-card overflow-hidden">
        {/* Browser Frame Chrome */}
        <div className="h-10 border-b-2 border-[var(--border)] bg-[var(--brand-yellow)] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[var(--brand-orange)] border border-[var(--border)]" />
            <span className="w-3 h-3 rounded-full bg-[var(--brand-green)] border border-[var(--border)]" />
            <span className="w-3 h-3 rounded-full bg-[var(--brand-blue)] border border-[var(--border)]" />
            <span className="ml-2 font-mono text-xs font-bold">
              codemate.app/workspace/two-sum-pair
            </span>
          </div>
          <span className="text-xs font-semibold hidden sm:inline">
            Simulated Preview
          </span>
        </div>

        <div className="grid lg:grid-cols-12 bg-[var(--surface)]">
          {/* Code Area */}
          <div className="lg:col-span-8 p-5 border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--border)] font-mono text-xs sm:text-sm leading-6">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border)]/20">
              <span className="font-bold">solution.js</span>
              <div className="flex items-center gap-2">
                <BrutalistBadge variant="blue">Alice (Owner)</BrutalistBadge>
                <BrutalistBadge variant="green">Sam (Editor)</BrutalistBadge>
              </div>
            </div>

            <pre className="overflow-x-auto text-[var(--ink)]">
              <code>
                {"function twoSum(nums, target) {\n"}
                {"  const seen = new Map();\n"}
                {tab === "ai" && !acceptedFix ? (
                  <span className="bg-[var(--brand-pink)]/50 px-1 rounded">
                    {"  for (let i = 0; i <= nums.length; i++) {  // ← Bug: off-by-one"}
                  </span>
                ) : (
                  <span className="bg-[var(--brand-green)]/45 px-1 rounded">
                    {"  for (let i = 0; i < nums.length; i++) {"}
                  </span>
                )}
                {"\n"}
                {"    const need = target - nums[i];\n"}
                {"    if (seen.has(need)) return [seen.get(need), i];"}
                {tab === "collab" && (
                  <span className="ml-1 inline-block bg-[var(--brand-blue)] border border-[var(--border)] px-1 text-[10px] font-bold rounded">
                    Sam typing
                  </span>
                )}
                {"\n    seen.set(nums[i], i);\n  }\n}"}
              </code>
            </pre>

            {tab === "run" && (
              <div className="mt-4 rounded-lg border-2 border-[var(--border)] bg-[var(--background)] p-3">
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-[var(--success)]">COMPLETED · 14 ms</span>
                  <span>Node.js</span>
                </div>
                <div className="text-xs text-[var(--ink)]">Output: [0, 1]</div>
              </div>
            )}
          </div>

          {/* Right AI Mate / Collab Panel */}
          <div className="lg:col-span-4 p-5 bg-[var(--brand-purple)]/20 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-sm">AI Mate</span>
                <BrutalistBadge variant="yellow">Context: solution.js</BrutalistBadge>
              </div>

              {tab === "collab" && (
                <p className="text-sm text-[var(--ink)] leading-relaxed">
                  Both cursors synchronize over Yjs CRDTs without overwriting each
                  other. Rename files, switch tabs, or invite a viewer in one click.
                </p>
              )}

              {tab === "ai" && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-semibold">
                    Found an off-by-one loop condition (`i &lt;= nums.length`).
                  </p>
                  <div className="rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] p-2.5 font-mono text-xs">
                    <div className="text-[var(--error)]">- i &lt;= nums.length</div>
                    <div className="text-[var(--success)]">+ i &lt; nums.length</div>
                  </div>
                  <BrutalistButton
                    size="sm"
                    variant={acceptedFix ? "green" : "primary"}
                    onClick={() => setAcceptedFix((v) => !v)}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{acceptedFix ? "Applied via Yjs" : "Approve & Apply Fix"}</span>
                  </BrutalistButton>
                </div>
              )}

              {tab === "run" && (
                <p className="text-sm text-[var(--ink)] leading-relaxed">
                  Execute JavaScript, Python, Java, C, or C++ in an isolated sandbox
                  and share stdout, stderr, and compile errors with your crew.
                </p>
              )}
            </div>

            <div className="text-xs text-[var(--muted)] border-t border-[var(--border)]/20 pt-3">
              Simulated preview of the workspace editor &amp; AI diff approval flow.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
