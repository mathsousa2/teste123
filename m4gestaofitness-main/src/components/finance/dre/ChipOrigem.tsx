import { cn } from "@/lib/utils";

/**
 * De onde um número pode vir, no app inteiro. A aba «Caixa» (15/09/2026) acrescentou as origens da
 * DFC — `dre`, `cronograma`, `evo_competencia`, `vencimentos`, `sugerido` — em vez de reescrever o
 * chip com as mesmas classes (§2 do CLAUDE.md: campo no mapa, não componente paralelo).
 */
export type OrigemDaLinha =
  | "evo" | "banco" | "cadastro" | "calculado"
  /** o número vem da DRE (`calcMonth` das entries do mês). */
  | "dre"
  /** o cronograma do cadastro de financiamento (juros × principal). */
  | "cronograma"
  /** o dump do EVO por competência, cruzado com a liquidação. */
  | "evo_competencia"
  /** os vencimentos dos cadastros — que ainda não existem. */
  | "vencimentos"
  /** sugestão do app, não medição: a reserva de 13º/férias a 1/12. */
  | "sugerido";

const ROTULO: Record<OrigemDaLinha, string> = {
  evo: "EVO",
  banco: "banco",
  cadastro: "cadastro",
  calculado: "calculado",
  dre: "DRE",
  cronograma: "cronograma",
  evo_competencia: "EVO · competência × liquidação",
  vencimentos: "cadastros · vencimentos",
  sugerido: "sugerido · 1/12",
};

/**
 * De onde veio o número desta linha, ao lado do nome. `ajustado` é o EVO conferido e alterado à mão
 * (`origem = 'evo_ajustado'`): ganha o asterisco e a borda em `--warning/60` (4,77:1 sobre `--card`),
 * a mesma cor do parágrafo «Veio de X e foi ajustado para Y» que a tela imprime sob a linha — é o
 * parágrafo que conta a história; o chip só avisa. A marca antiga usava `sky-400`, cor fora da
 * paleta do M4; saiu em 15/09/2026.
 */
export function ChipOrigem({ origem, ajustado, title }: { origem: OrigemDaLinha; ajustado?: boolean; title?: string }) {
  return (
    <span
      title={title}
      data-origem={origem}
      className={cn(
        "shrink-0 text-[10px] uppercase tracking-wider border rounded px-1.5 py-0.5 leading-4 whitespace-nowrap text-muted-foreground",
        ajustado ? "border-warning/60" : "border-border",
      )}
    >
      {ROTULO[origem]}{ajustado ? "*" : ""}
    </span>
  );
}
