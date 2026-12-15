import type { MonthSummary } from "../schema";
import type { Dfc } from "../caixa/dfc";
import type { Ponta } from "../pontasDoMes";
import type {
  MedidasDoEvo, MedidasDoExtrato, MedidasDoLancamentoEvo, TravaDoEvo, TravaDoExtrato, TravaDoLancamentoEvo,
} from "../fechamentoCronograma";

/**
 * O SNAPSHOT DO FECHAMENTO — os números que o portal do investidor lê.
 *
 * 🔴 POR QUE ISTO SE GRAVA, E NÃO SE CALCULA NA HORA. O investidor não pode calcular o caixa:
 * `banco_transacoes`/`banco_saldos`/`banco_contas` têm SELECT só para admin (medido em 15/09/2026).
 * E o número que ele vê não pode mudar depois do fechamento (decisão 2026-09-15_1626: o portal só
 * mostra meses fechados). Logo, quando o admin FECHA o mês, o servidor calcula uma vez e grava na
 * linha da unidade em `resultado_congelado` (migration 0060); reabrir limpa. É a mesma forma do
 * retrato da dívida (`retratoDivida.server.ts`: existe sse o mês está fechado).
 *
 * ⭐ Este módulo é PURO — recebe o que `calcMonth` e `dfcDoMes` já calcularam e só decide o
 * distribuível. Nenhum número nasce aqui; os dois motores continuam sendo a fonte (§2 do CLAUDE.md).
 *
 * 🔴 «não sei» ≠ «não há» (§3), em cada campo:
 *   - a DRE sempre existe (as entries do mês são o que Lançamentos mostra);
 *   - o CAIXA pode não existir no fechamento — sem conta bancária, sem extrato importado. Aí os
 *     quatro números de caixa ficam `null` e o distribuível fica `null` («—»), NUNCA zero: zero diria
 *     «não há nada a distribuir», que é uma afirmação, e pode ser falsa;
 *   - a RESERVA de 13º/férias pode não estar medida (Salários em branco → `dfc.reserva === null`).
 *     Caixa livre = caixa gerado − reserva; sem a reserva não há caixa livre, e o distribuível
 *     também fica `null`. A tela diz qual dos dois faltou;
 *   - o SALDO na ponta de fechamento é a leitura do dia 1 do mês seguinte (`pontasDoMes`); ponta
 *     `nao-sei` → `null`.
 *
 * ⭐ Distribuível = max(0, min(resultado, caixa gerado − reserva)): o teto do que pode ser pago no
 * mês — nunca negativo (prejuízo ou caixa consumido → zero, que aqui É «não há o que distribuir»).
 * O «distribuído» (o que a gestão de fato transferiu) fica para depois (registro 1621).
 */

export interface Snapshot {
  /** DRE — `calcMonth` do mês, como Lançamentos e Resumo leem. */
  receitaBruta: number;
  receitaLiquida: number;
  despesaTotal: number;
  resultado: number;
  /** DFC — `dfcDoMes` sobre o extrato classificado. `null` = caixa não medido no fechamento. */
  recebimentos: number | null;
  pagamentos: number | null;
  caixaGerado: number | null;
  /** A ponta de fechamento (leitura do dia 1 do mês seguinte). `null` = não lida. */
  saldoFechamento: number | null;
  /** 1/12 de 13º + férias. `null` = Salários em branco (não medida). */
  reserva: number | null;
  /** max(0, min(resultado, caixaGerado − reserva)). `null` = caixa ou reserva não medidos. */
  distribuivel: number | null;
}

/**
 * O que o diálogo «Fechar mês» mostra além do snapshot — o alcance do extrato e o que ficou sem
 * destino (leva 4b). Medido por `previaDoFechamento` (snapshot.server.ts) nas MESMAS linhas do snapshot.
 */
export interface ExtratoDaPrevia extends MedidasDoExtrato {
  /** Linhas do balde operação sem destino: entram no saldo em natureza nenhuma (a tela diz). 0 sem extrato. */
  semDestino: number;
}

/** A prévia É o fechamento: `setMonthClose` grava `snapshot`; o diálogo mostra tudo antes do clique. */
export interface PreviaDoFechamento {
  snapshot: Snapshot;
  extrato: ExtratoDaPrevia;
  /** O EVO do mês (leva 2d): a chave e a corrida completa por competência — medido por `previaDoFechamento`. */
  evo: MedidasDoEvo;
  /** As duas linhas do «Substituir» diante da corrida (leva 2e, trava f) — medido por `previaDoFechamento`. */
  lancamento: MedidasDoLancamentoEvo;
  /**
   * As travas (d), (e) e (f) já decididas sobre `extrato`, `evo` e `lancamento` — `setMonthClose` barra
   * por elas; o diálogo as mostra antes. Campos nomeados, não uma lista: cada uma tem a sua régua.
   */
  trava: { extrato: TravaDoExtrato; evo: TravaDoEvo; lancamento: TravaDoLancamentoEvo };
}

/** A linha de `resultado_congelado` como o banco a devolve (colunas da 0060). */
export interface SnapshotRow {
  receita_bruta: number | string | null;
  receita_liquida: number | string | null;
  despesa_total: number | string | null;
  resultado: number | string | null;
  recebimentos: number | string | null;
  pagamentos: number | string | null;
  caixa_gerado: number | string | null;
  saldo_fechamento: number | string | null;
  reserva: number | string | null;
  distribuivel: number | string | null;
  snapshot_em: string | null;
}

const cent = (n: number) => Math.round(n * 100) / 100;

/**
 * O distribuível, sozinho, para o teste poder cravar os três estados: número, zero e «não sei».
 * `caixaGerado` ou `reserva` nulos → `null`.
 */
export function distribuivelDe(
  resultado: number,
  caixaGerado: number | null,
  reserva: number | null,
): number | null {
  if (caixaGerado === null || reserva === null) return null;
  const caixaLivre = caixaGerado - reserva;
  return cent(Math.max(0, Math.min(resultado, caixaLivre)));
}

export interface EntradaDoSnapshot {
  summary: Pick<MonthSummary, "receitaBruta" | "receitaLiquida" | "despesaTotal" | "resultado">;
  /** `null` = a DFC não pôde ser calculada (sem conta, sem extrato). */
  dfc: Pick<Dfc, "recebimentos" | "pagamentos" | "caixaGerado" | "reserva"> | null;
  /** A ponta de fechamento, quando o caixa foi lido. */
  ponta?: Ponta | null;
}

export function snapshotDoMes(e: EntradaDoSnapshot): Snapshot {
  const resultado = cent(e.summary.resultado);
  const caixaGerado = e.dfc ? cent(e.dfc.caixaGerado) : null;
  const reserva = e.dfc ? (e.dfc.reserva === null ? null : cent(e.dfc.reserva)) : null;
  const ponta = e.ponta ?? null;
  return {
    receitaBruta: cent(e.summary.receitaBruta),
    receitaLiquida: cent(e.summary.receitaLiquida),
    despesaTotal: cent(e.summary.despesaTotal),
    resultado,
    recebimentos: e.dfc ? cent(e.dfc.recebimentos.total) : null,
    pagamentos: e.dfc ? cent(e.dfc.pagamentos.total) : null,
    caixaGerado,
    saldoFechamento: ponta && ponta.estado !== "nao-sei" ? cent(ponta.valor) : null,
    reserva,
    distribuivel: distribuivelDe(resultado, caixaGerado, reserva),
  };
}

const num = (v: number | string | null | undefined): number | null =>
  v === null || v === undefined ? null : Number(v);

/**
 * A linha do banco → `Snapshot`. `null` quando a linha não tem snapshot (`snapshot_em` nulo):
 * mês fechado ANTES do registro do caixa — a DRE continua saindo das entries, o caixa é «não medido».
 */
export function snapshotDaLinha(row: Partial<SnapshotRow> | null | undefined): Snapshot | null {
  if (!row || !row.snapshot_em) return null;
  return {
    receitaBruta: num(row.receita_bruta) ?? 0,
    receitaLiquida: num(row.receita_liquida) ?? 0,
    despesaTotal: num(row.despesa_total) ?? 0,
    resultado: num(row.resultado) ?? 0,
    recebimentos: num(row.recebimentos),
    pagamentos: num(row.pagamentos),
    caixaGerado: num(row.caixa_gerado),
    saldoFechamento: num(row.saldo_fechamento),
    reserva: num(row.reserva),
    distribuivel: num(row.distribuivel),
  };
}

/** As colunas da 0060 como o `update` as grava (número, nunca string). */
export type SnapshotColunas = {
  [K in keyof SnapshotRow]: K extends "snapshot_em" ? string | null : number | null;
};

/** As colunas da 0060 como `update`/`insert` — a MESMA lista que `SNAPSHOT_VAZIO` zera (`reopenMonth`). */
export function colunasDoSnapshot(s: Snapshot, em: string): SnapshotColunas {
  return {
    receita_bruta: s.receitaBruta,
    receita_liquida: s.receitaLiquida,
    despesa_total: s.despesaTotal,
    resultado: s.resultado,
    recebimentos: s.recebimentos,
    pagamentos: s.pagamentos,
    caixa_gerado: s.caixaGerado,
    saldo_fechamento: s.saldoFechamento,
    reserva: s.reserva,
    distribuivel: s.distribuivel,
    snapshot_em: em,
  };
}

export const SNAPSHOT_VAZIO: SnapshotColunas = {
  receita_bruta: null,
  receita_liquida: null,
  despesa_total: null,
  resultado: null,
  recebimentos: null,
  pagamentos: null,
  caixa_gerado: null,
  saldo_fechamento: null,
  reserva: null,
  distribuivel: null,
  snapshot_em: null,
};

/**
 * Soma de snapshots (Período/Anual no portal). Os quatro números da DRE somam sempre; os de caixa
 * somam só se TODOS os meses têm caixa — um mês «não medido» torna a soma «não medida» (§3: meia
 * contagem é contagem errada). O distribuível do período é a SOMA dos distribuíveis mensais, não
 * o distribuível da soma: o teto é por mês (o que não pôde ser pago em maio não volta em junho).
 * `mesesSemCaixa` e `mesesSemReserva` dizem quantos ficaram de fora, para a tela dizer qual dos dois
 * faltou — e em quantos meses.
 */
export function somarSnapshots(
  lista: readonly Snapshot[],
): Snapshot & { meses: number; mesesSemCaixa: number; mesesSemReserva: number } {
  const out = {
    receitaBruta: 0, receitaLiquida: 0, despesaTotal: 0, resultado: 0,
    recebimentos: 0, pagamentos: 0, caixaGerado: 0, saldoFechamento: null as number | null,
    reserva: 0, distribuivel: 0,
  };
  let semCaixa = 0;
  let semReserva = 0;
  let semDistribuivel = 0;
  for (const s of lista) {
    out.receitaBruta += s.receitaBruta;
    out.receitaLiquida += s.receitaLiquida;
    out.despesaTotal += s.despesaTotal;
    out.resultado += s.resultado;
    if (s.recebimentos === null || s.pagamentos === null || s.caixaGerado === null) semCaixa += 1;
    else { out.recebimentos += s.recebimentos; out.pagamentos += s.pagamentos; out.caixaGerado += s.caixaGerado; }
    if (s.reserva === null) semReserva += 1; else out.reserva += s.reserva;
    if (s.distribuivel === null) semDistribuivel += 1; else out.distribuivel += s.distribuivel;
    // o saldo é posição, não fluxo: o do período é o do ÚLTIMO mês
    out.saldoFechamento = s.saldoFechamento;
  }
  const n = lista.length;
  return {
    receitaBruta: cent(out.receitaBruta),
    receitaLiquida: cent(out.receitaLiquida),
    despesaTotal: cent(out.despesaTotal),
    resultado: cent(out.resultado),
    recebimentos: n === 0 || semCaixa > 0 ? null : cent(out.recebimentos),
    pagamentos: n === 0 || semCaixa > 0 ? null : cent(out.pagamentos),
    caixaGerado: n === 0 || semCaixa > 0 ? null : cent(out.caixaGerado),
    saldoFechamento: out.saldoFechamento,
    reserva: n === 0 || semReserva > 0 ? null : cent(out.reserva),
    distribuivel: n === 0 || semDistribuivel > 0 ? null : cent(out.distribuivel),
    meses: n,
    mesesSemCaixa: semCaixa,
    mesesSemReserva: semReserva,
  };
}
