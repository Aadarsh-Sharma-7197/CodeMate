import { cn } from "../../lib/cn.js";

const VARIANT_BG = {
  primary: "bg-[var(--brand-orange)] text-[var(--ink)]",
  yellow: "bg-[var(--brand-yellow)] text-[var(--ink)]",
  pink: "bg-[var(--brand-pink)] text-[var(--ink)]",
  purple: "bg-[var(--brand-purple)] text-[var(--ink)]",
  green: "bg-[var(--brand-green)] text-[var(--ink)]",
  blue: "bg-[var(--brand-blue)] text-[var(--ink)]",
  peach: "bg-[var(--brand-peach)] text-[var(--ink)]",
  surface: "bg-[var(--surface)] text-[var(--ink)]",
  danger: "bg-[var(--error)] text-[var(--surface)]",
};

export function BrutalistButton({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}) {
  const sizeCls =
    size === "sm"
      ? "px-2.5 py-1 text-xs font-semibold"
      : size === "lg"
      ? "px-5 py-2.5 text-sm font-bold"
      : "px-3.5 py-1.5 text-sm font-semibold";

  return (
    <button
      className={cn(
        "brutalist-btn inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        VARIANT_BG[variant] || VARIANT_BG.primary,
        sizeCls,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function BrutalistCard({ className = "", children, ...props }) {
  return (
    <div className={cn("brutalist-card", className)} {...props}>
      {children}
    </div>
  );
}

export function BrutalistBadge({ variant = "yellow", className = "", children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-md border-[1.5px] border-[var(--border)]",
        VARIANT_BG[variant] || VARIANT_BG.yellow,
        className
      )}
    >
      {children}
    </span>
  );
}
