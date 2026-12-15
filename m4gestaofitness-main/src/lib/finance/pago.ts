/**
 * O LADO PAGO da dívida — a metade da história que faltava.
 *
 * Módulo puro (sem banco, sem IA): recebe as linhas de `financiamento_parcelas`
 * e acumula o que JÁ SAIU DO CAIXA. Serve à tela e ao Orion pelo mesmo cálculo.
 *
 * REGRA INEGOCIÁVEL: só `status = "paga"` conta.
 * `quitada_antecipado` NÃO conta — amortizar é comprar parcela futura pelo valor
 * presente; aquele `valor_parcela` nunca saiu do caixa. O dinheiro real da
 * antecipação está em `financiamento_amortizacoes.valor_pago` (já somado como
 * `jaAmortizado`). Contar os dois é contar duas vezes.
 */

export interface ParcelaPagavel {
  status: string | null;
  amortizacao: unknown;
  encargos_remuneratorios: unknown;
  encargos_moratorios: unknown;
  total_pago: unknown;
}

export interface PagoAteAqui {
  /** principal devolvido ao banco nas parcelas já pagas */
  pagoPrincipal: number;
  /** encargos remuneratórios (juros) das mesmas parcelas */
  pagoJuros: number;
  /** encargos moratórios (atraso) das mesmas parcelas */
  pagoMora: number;
  /** total efetivamente debitado nessas parcelas */
  pagoTotal: number;
  /** quantidade de parcelas pagas */
  parcelasPagas: number;
}

export const PAGO_ZERO: PagoAteAqui = {
  pagoPrincipal: 0, pagoJuros: 0, pagoMora: 0, pagoTotal: 0, parcelasPagas: 0,
};

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** Só parcelas com `status = "paga"`. Ver o cabeçalho para o porquê. */
export function ehParcelaPaga(status: string | null | undefined): boolean {
  return status === "paga";
}

export function acumularPago(rows: readonly ParcelaPagavel[]): PagoAteAqui {
  const out: PagoAteAqui = { ...PAGO_ZERO };
  for (const p of rows) {
    if (!ehParcelaPaga(p.status)) continue;
    out.parcelasPagas += 1;
    out.pagoPrincipal += n(p.amortizacao);
    out.pagoJuros += n(p.encargos_remuneratorios);
    out.pagoMora += n(p.encargos_moratorios);
    out.pagoTotal += n(p.total_pago);
  }
  return out;
}

/** Quanto de tudo que já saiu do caixa foi juro (0..100). */
export function percentualDeJuroPago(p: PagoAteAqui): number {
  return p.pagoTotal > 0 ? (p.pagoJuros / p.pagoTotal) * 100 : 0;
}

/** Quanto do compromisso total já foi pago (0..100). */
export function percentualDoCompromisso(p: PagoAteAqui, aPagarTotal: number): number {
  const universo = p.pagoTotal + aPagarTotal;
  return universo > 0 ? (p.pagoTotal / universo) * 100 : 0;
}
