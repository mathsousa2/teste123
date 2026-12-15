// Custo de entrada de um financiamento: o que o banco cobrou só para liberar o
// crédito, antes de qualquer juro correr. É a diferença entre o valor financiado
// e o valor que efetivamente caiu na conta.
import { fmtBRL } from "@/lib/finance/schema";

const n = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : Number(v) || 0);

export interface ContratoCustos {
  valor_liberado?: number | null;
  valor_financiado?: number | null;
  valor_iof?: number | null;
  valor_tac?: number | null;
  premio_seguro?: number | null;
  juros_ajuste_carencia?: number | null;
}

export interface CustoEntrada {
  liberado: number;
  financiado: number;
  iof: number;
  tac: number;
  seguro: number;
  /** Natureza diferente do IOF/TAC — nunca somar silenciosamente. */
  jurosCarencia: number;
  /** financiado − liberado */
  total: number;
  /** % sobre o liberado */
  pctSobreLiberado: number;
  /** Componentes > 0, já nomeados. */
  componentes: { rotulo: string; valor: number }[];
}

export function custoEntrada(c: ContratoCustos): CustoEntrada {
  const liberado = n(c.valor_liberado);
  const financiado = n(c.valor_financiado);
  const iof = n(c.valor_iof);
  const tac = n(c.valor_tac);
  const seguro = n(c.premio_seguro);
  const jurosCarencia = n(c.juros_ajuste_carencia);
  const total = financiado - liberado;
  const componentes = [
    { rotulo: "IOF", valor: iof },
    { rotulo: "TAC", valor: tac },
    { rotulo: "seguro", valor: seguro },
    { rotulo: "juros de carência", valor: jurosCarencia },
  ].filter((x) => x.valor > 0);
  return {
    liberado, financiado, iof, tac, seguro, jurosCarencia, total,
    pctSobreLiberado: liberado > 0 ? (total / liberado) * 100 : 0,
    componentes,
  };
}

/** `Financiado R$ 832.069,63 · IOF R$ 14.861,63 · custo de entrada R$ 16.851,63 (2,1% do liberado)` */
export function custoEntradaTexto(c: ContratoCustos): string | null {
  const e = custoEntrada(c);
  if (e.financiado <= 0 && e.total <= 0) return null;
  const partes = [`Financiado ${fmtBRL(e.financiado)}`];
  for (const comp of e.componentes) partes.push(`${comp.rotulo} ${fmtBRL(comp.valor)}`);
  if (e.total > 0) {
    const pct = e.pctSobreLiberado.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    partes.push(`custo de entrada ${fmtBRL(e.total)}${e.liberado > 0 ? ` (${pct}% do liberado)` : ""}`);
  }
  return partes.join(" · ");
}
