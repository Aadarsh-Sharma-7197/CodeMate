import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore } from "../../stores/toastStore.js";

const variantStyle = {
  success: "bg-[var(--brand-green)]",
  error: "bg-[var(--brand-pink)]",
  warning: "bg-[var(--brand-yellow)]",
  info: "bg-[var(--brand-blue)]",
};

const iconMap = {
  success: <CheckCircle2 className="w-4 h-4 text-[var(--ink)] shrink-0" />,
  error: <AlertCircle className="w-4 h-4 text-[var(--ink)] shrink-0" />,
  warning: <AlertCircle className="w-4 h-4 text-[var(--ink)] shrink-0" />,
  info: <Info className="w-4 h-4 text-[var(--ink)] shrink-0" />,
};

export function Toaster() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 rounded-lg border-2 border-[var(--border)] shadow-[4px_4px_0_var(--shadow)] px-3.5 py-2.5 ${
            variantStyle[t.variant] || "bg-[var(--surface)]"
          }`}
        >
          <div className="mt-0.5">{iconMap[t.variant] || iconMap.info}</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[var(--ink)]">{t.title}</p>
            {t.description && (
              <p className="text-xs text-[var(--ink)]/80 mt-0.5">{t.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss notification"
            className="text-[var(--ink)] hover:opacity-70 p-0.5 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
