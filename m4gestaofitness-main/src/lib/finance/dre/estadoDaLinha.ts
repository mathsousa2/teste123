import type { CustomRowRef, DreGroup, EntriesMap } from "../schema";

/**
 * Os três estados de uma linha da DRE no mês — §3 do CLAUDE.md: «não sei» ≠ «não há».
 *
 *   valor      → há número: digitado, importado do EVO, do cadastro ou do cronograma
 *   nao_tem    → alguém afirmou que a linha não existe neste mês. Gravado em `monthly_entries`
 *                como `value = 0` com `origem = 'nao_tem'`; digitar um valor desfaz. Só vale com a
 *                LINHA presente e em zero: `origem` sem linha (o mapa de origens ainda velho depois
 *                de «Limpar mês») não inventa resposta, e `origem` com número diferente de zero é
 *                valor — o número está lá. (Até a leva 2e, `duplicatePreviousMonth` copiava `value`
 *                sem tocar `origem` e podia produzir esse par; hoje copia por `origemAoCopiar`.)
 *   em_branco  → ninguém respondeu: nenhuma linha em `monthly_entries`, nem cadastro, nem sintética.
 *                Um zero gravado À MÃO também é em branco — o `MoneyInput` grava 0 quando o campo é
 *                apagado, e a tela sempre tratou esse zero como ausência (`displayVal`, `combineEntries`).
 *                Um zero que veio de uma FONTE (`origem = 'evo'`) é resposta: o EVO mediu zero.
 *
 * Linha travada (cadastro, cronograma, `calculada`) conta como respondida: o número não é pergunta
 * para quem digita. Decidido em 15/09/2026 (leva 2b da DRE por natureza).
 */
export type EstadoDaLinha = "valor" | "nao_tem" | "em_branco";

/** `monthly_entries.origem` de quem afirmou «não tem» */
export const ORIGEM_NAO_TEM = "nao_tem";
/** `monthly_entries.origem` de um valor digitado na tela */
export const ORIGEM_MANUAL = "manual";

export interface EntradaDaLinha {
  /** o número gravado; `undefined`/`null` = nenhuma linha em `monthly_entries` */
  valor: number | null | undefined;
  /** `monthly_entries.origem`: 'manual' · 'evo' · 'evo_ajustado' · 'nao_tem' · null */
  origem?: string | null;
  /** cadastro, cronograma ou `calculada` — o valor não se digita */
  travada?: boolean;
}

export function estadoDaLinha({ valor, origem, travada }: EntradaDaLinha): EstadoDaLinha {
  if (travada) return "valor";
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "em_branco";
  if (valor !== 0) return "valor";
  if (origem === ORIGEM_NAO_TEM) return "nao_tem";
  return origem && origem !== ORIGEM_MANUAL ? "valor" : "em_branco";
}

/**
 * A `origem` que uma linha COPIADA do mês anterior recebe (`duplicatePreviousMonth`, leva 2e).
 *
 * 🔴 POR QUÊ. Até 16/09/2026 a cópia levava `value` e deixava `origem` nula: um «não tem» do mês
 * anterior chegava como `0` sem origem — que `estadoDaLinha` lê como EM BRANCO, apagando a resposta —
 * e um valor do EVO chegava como número sem origem, indistinguível de digitado. A cópia é ESTIMATIVA de
 * quem copiou, não medição do EVO deste mês: por isso qualquer origem que não seja «não tem» (`evo`,
 * `evo_ajustado`, `manual`, nula) vira `manual`, sem `origem_ref`/`valor_origem` — o rastro do EVO só
 * faz sentido com origem do EVO (o mesmo que `upsertEntry` faz ao digitar). O «não tem» é afirmação
 * sobre a linha, e se copia como afirmação: `nao_tem` com `value = 0`.
 *
 * ⚠️ Consequência declarada (revisão da leva 2e): um ZERO medido pelo EVO no mês anterior (`origem =
 * 'evo'`, `value = 0` — que `estadoDaLinha` lê como valor: «o EVO mediu zero») chega ao mês copiado
 * como `manual` 0, que `estadoDaLinha` lê como EM BRANCO. É de propósito: a cópia é estimativa, e um
 * zero estimado não é resposta — o mês novo continua a perguntar. A resposta que se preserva na cópia é
 * só o «não tem».
 */
export function origemAoCopiar(origem: string | null | undefined): typeof ORIGEM_NAO_TEM | typeof ORIGEM_MANUAL {
  return origem === ORIGEM_NAO_TEM ? ORIGEM_NAO_TEM : ORIGEM_MANUAL;
}

/**
 * Os editores especiais gravam a linha vizinha junto (Vendas grava `taxas`; Royalties grava `fpp`).
 * Se a vizinha está em «não tem» e o editor só devolveu zero para ela, nada mudou — gravar o zero
 * como 'manual' apagaria o «não tem» por um clique noutra linha. Um valor diferente de zero é
 * afirmação nova e grava sempre.
 */
export function gravaVizinha(estado: EstadoDaLinha | undefined, valor: number): boolean {
  return !(estado === "nao_tem" && valor === 0);
}

/** resposta dada = valor numérico OU «não tem» */
export function respondida(estado: EstadoDaLinha): boolean {
  return estado !== "em_branco";
}

export interface ContagemDeRespostas {
  total: number;
  respondidas: number;
  faltam: number;
  naoTem: number;
}

export function contarRespostas(estados: Iterable<EstadoDaLinha>): ContagemDeRespostas {
  let total = 0, respondidas = 0, naoTem = 0;
  for (const e of estados) {
    total += 1;
    if (respondida(e)) respondidas += 1;
    if (e === "nao_tem") naoTem += 1;
  }
  return { total, respondidas, faltam: total - respondidas, naoTem };
}

export interface EntradasDoMes {
  grupos: readonly DreGroup[];
  month: number;
  /** o que está em `monthly_entries` (chave presente = linha existe, mesmo com 0) */
  direct: EntriesMap;
  /** soma dos cadastros por linha (`extrasByRowForMonth().totals`) — > 0 trava a linha */
  extrasMap: Record<string, number>;
  /** despesa fixa por linha (`extrasByRowForMonth().fixed`) — presente trava a linha */
  fixedMap: Record<string, number>;
  /** `origem` por linha (o que `getEntriesOrigem` devolve) */
  origens: Record<string, { origem: string }>;
  /** custom rows JÁ filtradas pelo mês (`activeCustomRows`) */
  customRows: readonly Pick<CustomRowRef, "id" | "group_id">[];
}

/**
 * O estado de cada linha que a tela mostra no mês: as do SCHEMA visíveis (`onlyMonths` respeitado)
 * e as custom rows ativas. É deste mapa que saem a régua «N de T respostas dadas», a bolinha e o
 * «sem resposta» de cada grupo — uma conta só, feita uma vez.
 */
export function estadosDoMes(a: EntradasDoMes): Record<string, EstadoDaLinha> {
  const out: Record<string, EstadoDaLinha> = {};
  const entrada = (id: string, travada: boolean): EstadoDaLinha =>
    estadoDaLinha({
      valor: id in a.direct ? a.direct[id] : undefined,
      origem: a.origens[id]?.origem ?? null,
      travada,
    });
  for (const g of a.grupos) {
    for (const r of g.rows) {
      if (r.onlyMonths !== undefined && !r.onlyMonths.includes(a.month)) continue;
      const travada = r.calculada === true || (a.extrasMap[r.id] || 0) > 0 || a.fixedMap[r.id] != null;
      out[r.id] = entrada(r.id, travada);
    }
    for (const cr of a.customRows) {
      if (cr.group_id === g.id) out[cr.id] = entrada(cr.id, false);
    }
  }
  return out;
}
