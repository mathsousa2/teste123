import { SCHEMA, type DreGroup, type DreRow, type EntriesMap, type MonthSummary, type Papel } from "../schema";

/**
 * A escada da DRE por natureza como a TELA a mostra: os grupos numerados, a faixa de subtotal que
 * fecha depois do último grupo de cada papel, a soma atravessada dos terceiros (PJ) e o apoio dos
 * cartões. Tudo por PAPEL, nunca por id de grupo (§2 do CLAUDE.md) — a mesma regra que
 * `export-data.ts` aplica na planilha (`SUBTOTAL_APOS_PAPEL`); os rótulos diferem porque lá é
 * planilha e aqui é tela («= Receita Líquida», «= EBIT (resultado operacional)»).
 */
export type CampoDaEscada = Exclude<keyof MonthSummary, "byGroup">;

export interface FaixaDaEscada {
  nome: string;
  campo: CampoDaEscada;
  /** faixa-chave: nome maior, valor em text-xl */
  chave?: boolean;
  /** imprime «% da receita líquida» ao lado do nome */
  comBase?: boolean;
  /** cor do valor: sempre positiva, pelo sinal, ou a do texto */
  tom: "positive" | "sinal" | "neutro";
  /** logo abaixo vem a faixa «Serviços contratados de terceiros (PJ)» */
  terceiros?: boolean;
}

export const FAIXA_APOS_PAPEL: Partial<Record<Papel, FaixaDaEscada>> = {
  deducao: { nome: "= Receita Líquida", campo: "receitaLiquida", tom: "neutro" },
  variavel: { nome: "= Margem de Contribuição", campo: "margemContribuicao", chave: true, comBase: true, tom: "positive" },
  fixo: { nome: "= EBITDA", campo: "ebitda", chave: true, comBase: true, tom: "sinal", terceiros: true },
  da: { nome: "= EBIT (resultado operacional)", campo: "ebit", comBase: true, tom: "neutro" },
  financeiro: { nome: "= Resultado Líquido", campo: "resultado", chave: true, comBase: true, tom: "sinal" },
};

/** a faixa que fecha DEPOIS deste grupo — só no último grupo do papel; `receita` e `caixa` nunca têm */
export function faixaDepoisDe(g: DreGroup, grupos: readonly DreGroup[] = SCHEMA): FaixaDaEscada | null {
  const f = FAIXA_APOS_PAPEL[g.papel];
  if (!f) return null;
  let ultimo: DreGroup | undefined;
  for (const x of grupos) if (x.papel === g.papel) ultimo = x;
  return ultimo?.id === g.id ? f : null;
}

/** «01» … «10» para os grupos de resultado, na ordem do SCHEMA; `null` para `caixa` */
export function numeroDoGrupo(g: DreGroup, grupos: readonly DreGroup[] = SCHEMA): string | null {
  if (g.papel === "caixa") return null;
  const i = grupos.filter((x) => x.papel !== "caixa").findIndex((x) => x.id === g.id);
  return i < 0 ? null : String(i + 1).padStart(2, "0");
}

/** o que o grupo `caixa` diz de si no cabeçalho */
export const LEGENDA_CAIXA = "movimenta caixa, não movimenta resultado";

/** a cor do valor de uma faixa — `undefined` = a cor do texto */
export function tomDoValor(f: Pick<FaixaDaEscada, "tom">, valor: number): "positive" | "negative" | undefined {
  if (f.tom === "positive") return "positive";
  if (f.tom === "sinal") return valor >= 0 ? "positive" : "negative";
  return undefined;
}

/** «12,3%», ou «—» quando não há base — zero por cima de nada não é zero por cento (§3) */
export function pctDe(n: number, base: number): string {
  if (!(base > 0)) return "—";
  return `${((n / base) * 100).toFixed(1).replace(".", ",")}%`;
}

/** as linhas do grupo que existem neste mês (`onlyMonths` respeitado) */
export function linhasDoMes(g: DreGroup, month: number): DreRow[] {
  return g.rows.filter((r) => r.onlyMonths === undefined || r.onlyMonths.includes(month));
}

/**
 * Serviços contratados de terceiros (PJ): as linhas `terceiro` do SCHEMA — todas em grupos de papel
 * `fixo` — com o valor do mês. `n` conta as linhas, com ou sem valor; `total` soma o que há.
 */
export function terceirosDoMes(entries: EntriesMap, month: number, grupos: readonly DreGroup[] = SCHEMA): { n: number; total: number } {
  let n = 0, total = 0;
  for (const g of grupos) {
    for (const r of linhasDoMes(g, month)) {
      if (!r.terceiro) continue;
      n += 1;
      total += entries[r.id] || 0;
    }
  }
  return { n, total };
}

/**
 * Quantos alunos pagam a estrutura: o ponto de equilíbrio dividido pela receita líquida por aluno,
 * arredondado para cima. `null` quando falta o dado — sem alunos ativos ou sem receita não há conta.
 */
export function alunosNoPontoDeEquilibrio(pontoEquilibrio: number, receitaLiquida: number, ativos: number): number | null {
  if (!(ativos > 0) || !(receitaLiquida > 0) || !(pontoEquilibrio > 0)) return null;
  return Math.ceil(pontoEquilibrio / (receitaLiquida / ativos));
}

/** sub-rótulo («ENCARGOS», «SISTEMAS»…): imprime quando `sub` muda em relação à linha anterior */
export function comSubRotulo<T extends { sub?: string }>(rows: readonly T[]): { row: T; subNovo: string | null }[] {
  return rows.map((row, i) => ({
    row,
    subNovo: row.sub && row.sub !== rows[i - 1]?.sub ? row.sub : null,
  }));
}
