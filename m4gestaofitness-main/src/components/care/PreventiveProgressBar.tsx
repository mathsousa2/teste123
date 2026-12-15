import {
  PREVENTIVE_STATUS_META,
  preventiveProgressIsUnknown,
  preventiveProgressPct,
  type PreventiveRow,
} from "@/lib/care/preventive";

type Props = {
  row: Pick<PreventiveRow, "days" | "rule" | "status">;
  className?: string;
};

/**
 * Barrinha de progresso da rotina de preventiva.
 * - Altura ~5px, fundo var(--border).
 * - Cor = cor do status (verde/âmbar/vermelho/cinza).
 * - Quando days==null ("a fazer"), usa padrão tracejado.
 */
export function PreventiveProgressBar({ row, className }: Props) {
  const color = PREVENTIVE_STATUS_META[row.status].color;
  const pct = preventiveProgressPct(row);
  const unknown = preventiveProgressIsUnknown(row);
  return (
    <div
      className={className}
      style={{
        height: 5,
        borderRadius: 999,
        background: "var(--border)",
        overflow: "hidden",
        width: "100%",
      }}
      aria-hidden
    >
      <div
        style={{
          width: `${pct}%`,
          height: "100%",
          background: unknown
            ? `repeating-linear-gradient(90deg, ${color} 0 6px, transparent 6px 10px)`
            : color,
          transition: "width 200ms ease",
        }}
      />
    </div>
  );
}
