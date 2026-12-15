/* ------------------------------------------------------------------ *
 * A competência do EVO — o que a leva 2a da DRE por natureza mudou.   *
 *                                                                      *
 * Até 15/09/2026 o importador varria /api/v1/receivables por           *
 * `receivingDate` e só guardava `received`. Medido em 15/09 (registro  *
 * 2026-09-15_1412): `receivingDate` é PREVISÃO de liquidação (há       *
 * «received» com data futura no dump) e a competência de verdade é     *
 * `competenceDate` — «o mês a que o recebimento se refere». Regime A:   *
 * Vendas do mês = tudo o que o mês vendeu, cancelado fora; o que ainda  *
 * não caiu é inadimplência (dedução), não «fora do faturamento».        *
 *                                                                      *
 * Fica fora de evo.functions.ts para ser testado sem rede e sem banco. *
 * ------------------------------------------------------------------ */

import { destinoDaForma, type LinhaFaturamento } from "./evoFormas";

/**
 * O EVO devolve hora LOCAL sem fuso («2026-08-19T12:24:48»). Guardar isso em
 * `timestamptz` sem dizer o fuso faz o Postgres ler como UTC — e a linha das
 * 00:00 de um dia cai no dia anterior quando se converte para São Paulo
 * (medido em 15/09, registro 1504). O Brasil não tem horário de verão desde
 * 2019: o fuso é fixo, −03:00.
 */
export const FUSO_EVO = "-03:00";

export function paraTimestampSp(s: unknown): string | null {
  if (typeof s !== "string" || s.length === 0) return null;
  // já tem fuso (Z ou ±hh:mm) → fica como está
  if (/(Z|[+-]\d{2}:\d{2})$/.test(s)) return s;
  // hora local sem fuso → carimba São Paulo
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return `${s}${FUSO_EVO}`;
  // só a data → meia-noite de São Paulo
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T00:00:00${FUSO_EVO}`;
  return s;
}

/**
 * A janela do mês para a API (datas civis, `start`/`end` inclusivos, que é
 * como o EVO filtra) e para o banco (`iniIso`/`fimIso`, instantes UTC que
 * correspondem à meia-noite de São Paulo — [ini, fim)).
 */
export function janelaCompetencia(year: number, month0: number) {
  const mm = String(month0 + 1).padStart(2, "0");
  const ultimo = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const start = `${year}-${mm}-01`;
  const end = `${year}-${mm}-${String(ultimo).padStart(2, "0")}`;
  const iniIso = new Date(`${year}-${mm}-01T00:00:00${FUSO_EVO}`).toISOString();
  const y2 = month0 === 11 ? year + 1 : year;
  const m2 = String((month0 + 1) % 12 + 1).padStart(2, "0");
  const fimIso = new Date(`${y2}-${m2}-01T00:00:00${FUSO_EVO}`).toISOString();
  return { start, end, iniIso, fimIso };
}

/** O que a agregação lê de cada linha do dump (as colunas, não o `raw`). */
export interface LinhaDoDump {
  payment_type: string | null;
  amount: number | null;
  amount_paid: number | null;
  status: string | null;
  /** `raw->>'cancellationDate'` — o EVO não estorna: cancelar gera um «Balance due» irmão */
  cancellation_date?: string | null;
}

export interface GrupoPorForma {
  paymentType: string;
  count: number;
  gross: number;
  /** quantos deste grupo estão cancelados (já fora dos totais) */
  cancelados: number;
}

export interface AgregadoDoMes {
  /** por forma de pagamento, cancelados FORA */
  byType: Map<string, GrupoPorForma>;
  /** receita bruta por linha (cancelados fora; recebidos e não recebidos dentro) */
  lineTotals: Record<LinhaFaturamento, number>;
  /** o que é venda do mês e ainda não caiu — a dedução «Inadimplência do mês» */
  inadimplencia: number;
  /** bruto − pago dos recebidos que viram faturamento — a estimativa do EVO (2 %), até o extrato dizer a real */
  totalFees: number;
  /** cancelados do mês: fora de tudo, mas contados para a tela */
  cancelados: { count: number; gross: number; pago: number };
  /** linhas que entraram nos totais (não canceladas) */
  count: number;
}

const ehCancelada = (r: LinhaDoDump) =>
  r.cancellation_date != null || (r.status ?? "").toLowerCase() === "canceled" || (r.status ?? "").toLowerCase() === "cancelled";

const ehRecebida = (r: LinhaDoDump) => (r.status ?? "").toLowerCase() === "received";

/**
 * Regime A (competência). Para cada recebível cuja competência cai no mês:
 *   · cancelado → fora de tudo (contado à parte);
 *   · forma com destino de LINHA → soma bruta na linha; se não recebido, soma
 *     também em `inadimplencia`; se recebido, a taxa (bruto − pago) em `totalFees`;
 *   · forma «fora» ou desconhecida → só no `byType`, para a tela.
 */
export function agregarDump(rows: LinhaDoDump[]): AgregadoDoMes {
  const byType = new Map<string, GrupoPorForma>();
  const lineTotals: Record<LinhaFaturamento, number> = { vendas: 0, gympass: 0, totalpass: 0 };
  let inadimplencia = 0;
  let totalFees = 0;
  const cancelados = { count: 0, gross: 0, pago: 0 };
  let count = 0;

  for (const r of rows) {
    const pt = String(r.payment_type ?? "—");
    const gross = Number(r.amount ?? 0) || 0;
    const paid = Number(r.amount_paid ?? 0) || 0;
    const g = byType.get(pt) ?? { paymentType: pt, count: 0, gross: 0, cancelados: 0 };
    byType.set(pt, g);

    if (ehCancelada(r)) {
      g.cancelados += 1;
      cancelados.count += 1;
      cancelados.gross += gross;
      cancelados.pago += paid;
      continue;
    }

    count += 1;
    g.count += 1;
    g.gross += gross;

    const destino = destinoDaForma(pt);
    if (destino.tipo !== "linha") continue;
    lineTotals[destino.linha] += gross;
    if (ehRecebida(r)) {
      // ⚠️ A taxa é `bruto − pago` da linha, e SÓ para o que vira faturamento.
      totalFees += gross - paid;
    } else {
      inadimplencia += gross;
    }
  }

  return { byType, lineTotals, inadimplencia, totalFees, cancelados, count };
}
