import type { ContagemDeRespostas } from "@/lib/finance/dre/estadoDaLinha";
import { cn } from "@/lib/utils";

/** «N de T respostas dadas», com a barra — em branco não é zero. */
export function ReguaRespostas({ contagem }: { contagem: ContagemDeRespostas }) {
  const { total, respondidas, faltam } = contagem;
  const completo = total > 0 && faltam === 0;
  const largura = total > 0 ? (respondidas / total) * 100 : 0;
  return (
    <div className="flex items-center gap-3 text-[11px] text-muted-foreground" data-testid="regua-respostas">
      <span className="font-mono tabular-nums">{respondidas} de {total} respostas dadas</span>
      <span className="h-1 w-56 max-w-[40vw] rounded bg-muted overflow-hidden">
        <span className={cn("block h-full", completo ? "bg-positive" : "bg-warning")} style={{ width: `${largura}%` }} />
      </span>
      <span>{completo ? "completo" : `faltam ${faltam} — em branco não é zero`}</span>
    </div>
  );
}
