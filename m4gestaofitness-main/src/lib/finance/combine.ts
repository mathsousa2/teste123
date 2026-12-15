import type { Database } from "@/integrations/supabase/types";
import type { EntriesMap } from "./schema";

export type Extra = Database["public"]["Tables"]["extras"]["Row"];
export type ExtraKind = "locacao" | "investimento" | "financiamento" | "despesa" | "entrada" | "iptu" | "fixa";

export const KIND_LABEL: Record<ExtraKind, string> = {
  locacao: "Locação",
  investimento: "Investimento",
  financiamento: "Financiamento",
  despesa: "Despesa extra",
  entrada: "Entrada extra",
  iptu: "IPTU",
  fixa: "Despesa fixa",
};

// Tipos que se aplicam diretamente a uma linha do DRE (row_id é uma row real).
const ROW_KINDS: ReadonlyArray<string> = ["locacao", "investimento", "financiamento", "iptu"];
// Tipos que se aplicam ao nível do GRUPO (row_id armazena o id do grupo).
const GROUP_KINDS: ReadonlyArray<string> = ["despesa", "entrada"];

/**
 * Tipos que contam PARCELA — valor da parcela × total, com «parcela atual»
 * derivando o início. É a ficha do tipo, não `if (kind)` espalhado (§2).
 */
export const KINDS_PARCELADOS: ReadonlyArray<string> = ["investimento", "financiamento"];
export const ehParcelado = (kind: string): boolean => KINDS_PARCELADOS.includes(kind);

/**
 * Faixa de valor por NÚMERO DE PARCELA: «a partir da parcela `desde`, o valor
 * passa a ser `valor`». Mora em `meta.faixas`.
 *
 * 🔴 Por que `faixas` e não o `steps` da locação, sendo a mesma ideia: o
 * `steps` é chaveado por {year, month} e este por número de parcela. Chave
 * diferente no mesmo nome seria uma bomba, porque neste projeto o `kind` MUDA
 * — o próprio APORTE ACADEMIA ARICANDUVA nasceu `financiamento` e virou
 * `investimento` (`meta.era_kind`). Uma locação reclassificada carregaria
 * `steps` que o leitor de parcela interpretaria como número de parcela.
 * Nome distinto torna isso impossível em vez de improvável.
 */
export interface FaixaParcela {
  desde: number;
  valor: number;
}

/** Faixas declaradas, ordenadas. `null` = cadastro de valor único. */
export function lerFaixas(e: Extra): FaixaParcela[] | null {
  if (!ehParcelado(e.kind)) return null;
  const meta = (e.meta ?? {}) as Record<string, unknown>;
  const bruto = meta.faixas;
  if (!Array.isArray(bruto) || bruto.length === 0) return null;
  const out = bruto
    .map((f) => ({ desde: Number((f as FaixaParcela).desde), valor: Number((f as FaixaParcela).valor) }))
    .filter((f) => Number.isFinite(f.desde) && Number.isFinite(f.valor));
  return out.length ? out.sort((a, b) => a.desde - b.desde) : null;
}

export function effectiveMonthlyValue(e: Extra, year: number, month: number): number {
  const base = Number(e.monthly_value);
  const meta = (e.meta ?? {}) as Record<string, unknown>;

  if (e.kind === "locacao") {
    const steps = meta.steps as Array<{ year: number; month: number; value: number }> | undefined;
    if (!Array.isArray(steps) || steps.length === 0) return base;
    const ymNow = year * 12 + month;
    let val = base;
    let bestYm = -Infinity;
    for (const s of steps) {
      const sYm = Number(s.year) * 12 + Number(s.month);
      if (sYm <= ymNow && sYm >= bestYm) { bestYm = sYm; val = Number(s.value); }
    }
    return val;
  }

  // Parcelado com faixas: o mês vira número de parcela, e a faixa vigente manda.
  const faixas = lerFaixas(e);
  if (!faixas) return base;
  const idx = installmentIndex(e, year, month);
  if (idx == null) return base;
  let val = base;
  let melhor = -Infinity;
  for (const f of faixas) {
    if (f.desde <= idx && f.desde >= melhor) { melhor = f.desde; val = f.valor; }
  }
  return val;
}

const cent = (v: number) => Math.round(v * 100) / 100;

export interface ParcelaCalculada {
  n: number;
  year: number;
  month: number;
  valor: number;
}

/**
 * Uma entrada por parcela, 1..`installments_total`. Vazio quando o cadastro
 * não é parcelado ou não declarou total.
 *
 * ⭐ O valor sai de `effectiveMonthlyValue`, nunca de multiplicação: assim
 * existe UM lugar que decide quanto vale uma parcela, e o total, o saldo e o
 * DRE não podem discordar entre si (§2).
 */
export function parcelasDoExtra(e: Extra): ParcelaCalculada[] {
  const total = e.installments_total ?? 0;
  if (!ehParcelado(e.kind) || total < 1) return [];
  const out: ParcelaCalculada[] = [];
  const ymStart = e.start_year * 12 + e.start_month;
  for (let n = 1; n <= total; n++) {
    const ym = ymStart + n - 1;
    const year = Math.floor(ym / 12);
    const month = ((ym % 12) + 12) % 12;
    out.push({ n, year, month, valor: effectiveMonthlyValue(e, year, month) });
  }
  return out;
}

/** Soma de TODAS as parcelas. Zero quando não há parcela declarada. */
export function totalParcelado(e: Extra): number {
  return cent(parcelasDoExtra(e).reduce((s, p) => s + p.valor, 0));
}

/**
 * Saldo: soma das parcelas cujo mês ainda não passou — a do mês corrente
 * conta como aberta, que é o que o `restantes` desta tela sempre significou.
 *
 * 🔴 Substitui `restantes × valor_da_parcela`. Com faixa, aquela conta cobra
 * a parcela cheia por uma que é de resíduo.
 */
export function saldoParcelado(e: Extra, year: number, month: number): number {
  const ymNow = year * 12 + month;
  return cent(
    parcelasDoExtra(e)
      .filter((p) => p.year * 12 + p.month >= ymNow)
      .reduce((s, p) => s + p.valor, 0),
  );
}

/**
 * Por que uma faixa não fecha. Lista vazia = fecha.
 *
 * 🔴 Existe para que a tela possa dizer a FRASE em vez de imprimir um total
 * que ela não soube somar — «não sei» ≠ «não há» (§3). Quem chama tem de
 * recusar a gravação enquanto isto devolver alguma coisa.
 */
export function conferirFaixas(faixas: FaixaParcela[], total: number): string[] {
  const p: string[] = [];
  if (faixas.length === 0) return ["Sem faixa nenhuma — o cadastro não saberia quanto vale a parcela."];
  const ord = [...faixas].sort((a, b) => a.desde - b.desde);
  if (ord[0].desde !== 1) {
    p.push("A primeira faixa tem de começar na parcela 1 — senão as parcelas anteriores ficam sem valor.");
  }
  const vistos = new Set<number>();
  for (const f of ord) {
    if (!Number.isInteger(f.desde) || f.desde < 1) {
      p.push(`«${f.desde}» não é número de parcela.`);
    } else if (f.desde > total) {
      p.push(`A faixa da parcela ${f.desde} está fora do contrato: ele tem ${total} parcela(s).`);
    }
    if (!(f.valor > 0)) p.push(`A faixa da parcela ${f.desde} está sem valor.`);
    if (vistos.has(f.desde)) p.push(`Duas faixas começam na parcela ${f.desde}.`);
    vistos.add(f.desde);
  }
  return p;
}

export function isActiveInMonth(e: Extra, year: number, month: number): boolean {
  const ymStart = e.start_year * 12 + e.start_month;
  const ymNow = year * 12 + month;
  if (ymNow < ymStart) return false;
  if (e.end_year !== null && e.end_month !== null) {
    const ymEnd = e.end_year * 12 + e.end_month;
    if (ymNow > ymEnd) return false;
  }
  if (e.installments_total) {
    const idx = ymNow - ymStart;
    if (idx >= e.installments_total) return false;
  }
  return true;
}

export function installmentIndex(e: Extra, year: number, month: number): number | null {
  if (!e.installments_total) return null;
  return year * 12 + month - (e.start_year * 12 + e.start_month) + 1;
}

export function extrasByRowForMonth(
  extras: Extra[],
  year: number,
  month: number,
  unitId?: string | null,
): { totals: Record<string, number>; items: Extra[]; synthetic: Extra[]; fixed: Record<string, number> } {
  const totals: Record<string, number> = {};
  const fixed: Record<string, number> = {};
  // Despesa fixa nunca soma duas vigências no mesmo mês: vence a de início mais
  // recente (empate resolvido pelo maior id, só para ser determinístico).
  const fixedPick: Record<string, { start: number; id: string; value: number }> = {};
  const items: Extra[] = [];
  const syntheticItems: Extra[] = [];
  for (const e of extras) {
    const meta = (e.meta ?? {}) as Record<string, unknown>;
    const payerId = e.kind === "financiamento" ? (meta.paid_by_unit_id as string | undefined) : undefined;
    const effUnit = payerId || e.unit_id;
    if (unitId && effUnit !== unitId) continue;
    if (!isActiveInMonth(e, year, month)) continue;
    const value = effectiveMonthlyValue(e, year, month);
    // Linhas sintéticas do cronograma de financiamento: somam no DRE, mas não
    // aparecem como itens editáveis (não existem na tabela `extras`).
    const synthetic = meta.synthetic === true;
    if (e.kind === "fixa") {
      const start = e.start_year * 12 + e.start_month;
      const cur = fixedPick[e.row_id];
      if (!cur || start > cur.start || (start === cur.start && String(e.id) > cur.id)) {
        fixedPick[e.row_id] = { start, id: String(e.id), value };
      }
    } else if (ROW_KINDS.includes(e.kind)) {
      totals[e.row_id] = (totals[e.row_id] || 0) + value;
      (synthetic ? syntheticItems : items).push(e);
    } else if (GROUP_KINDS.includes(e.kind)) {
      // row_id armazena o id do grupo; usamos chave sintética __g_<groupId>
      const key = `__g_${e.row_id}`;
      totals[key] = (totals[key] || 0) + value;
      (synthetic ? syntheticItems : items).push(e);
    }

  }
  for (const rowId in fixedPick) fixed[rowId] = fixedPick[rowId].value;
  return { totals, items, synthetic: syntheticItems, fixed };
}

/** Lista despesa/entrada extras ativas no mês, agrupadas por group_id. */
export function extrasByGroupForMonth(
  extras: Extra[],
  year: number,
  month: number,
  unitId?: string | null,
): Record<string, Extra[]> {
  const out: Record<string, Extra[]> = {};
  for (const e of extras) {
    if (unitId && e.unit_id !== unitId) continue;
    if (!GROUP_KINDS.includes(e.kind)) continue;
    if (!isActiveInMonth(e, year, month)) continue;
    (out[e.row_id] ??= []).push(e);
  }
  return out;
}

export function combineEntries(
  direct: EntriesMap,
  extrasMap: Record<string, number>,
  fixed?: Record<string, number>,
): EntriesMap {
  const out: EntriesMap = { ...direct };
  for (const k in extrasMap) out[k] = (out[k] || 0) + extrasMap[k];
  if (fixed) {
    for (const k in fixed) {
      if (!(k in direct) || direct[k] === 0) out[k] = (out[k] || 0) + fixed[k];
    }
  }
  return out;
}

export interface IptuReminder {
  needed: boolean;
  lastYear: number | null;
  lastYearItems: Extra[];
}

export function iptuReminder(extras: Extra[], unitId: string, currentYear: number): IptuReminder {
  const items = extras.filter((e) => e.kind === "iptu" && e.unit_id === unitId);
  if (items.length === 0) return { needed: false, lastYear: null, lastYearItems: [] };
  const yearOf = (e: Extra): number => {
    const meta = (e.meta ?? {}) as Record<string, unknown>;
    const ano = meta.ano;
    return typeof ano === "number" ? ano : e.start_year;
  };
  const years = items.map(yearOf);
  const hasCurrent = years.includes(currentYear);
  const past = years.filter((y) => y < currentYear);
  if (hasCurrent || past.length === 0) return { needed: false, lastYear: null, lastYearItems: [] };
  const lastYear = Math.max(...past);
  const lastYearItems = items.filter((e) => yearOf(e) === lastYear);
  return { needed: true, lastYear, lastYearItems };
}
