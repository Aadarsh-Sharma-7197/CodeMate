import { Loader2 } from "lucide-react";

export function RouteFallback() {
  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-[var(--ink)]" />
    </div>
  );
}
