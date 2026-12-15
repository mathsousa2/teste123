import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  accent,
  tone,
  testId,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: string;
  tone?: "default" | "positive" | "negative";
  /** amarra o valor ao rótulo nos testes */
  testId?: string;
}) {
  const toneClass =
    tone === "positive"
      ? "text-positive"
      : tone === "negative"
        ? "text-warning"
        : "text-foreground";
  return (
    <div
      data-testid={testId}
      className={cn(
        "relative min-w-0 rounded-xl border border-border bg-card p-4 overflow-hidden",
        accent && "pl-[17px]",
      )}
    >
      {accent && (
        <span className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: accent }} />
      )}
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div
        title={value}
        className={cn(
          "mt-2 min-w-0 truncate font-display font-semibold text-[clamp(15px,1.7vw,28px)] tabular-nums-mono",
          toneClass,
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
