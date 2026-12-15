import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: string;
  /** classes extras para o valor (cor, por exemplo) */
  valueClassName?: string;
};

/**
 * Linha de indicadores monetários.
 * Em telas estreitas empilha (rótulo à esquerda, valor à direita, um por linha).
 * A partir de `sm` vira `display: contents` e os itens ocupam as colunas do
 * grid do pai — nunca sobrepõem, porque cada valor tem célula própria e trunca.
 */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <div className={cn("mt-2 divide-y divide-border/40 sm:mt-0 sm:contents", className)}>
      {stats.map((s) => (
        <div
          key={s.label}
          className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3 py-1.5 sm:block sm:py-0"
        >
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.label}</div>
          <div
            title={s.value}
            className={cn(
              "min-w-0 truncate text-right font-mono text-sm tabular-nums sm:text-left",
              s.valueClassName,
            )}
          >
            {s.value}
          </div>
        </div>
      ))}
    </div>
  );
}
