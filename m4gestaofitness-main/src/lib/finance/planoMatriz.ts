// Detalhe por contrato do plano de amortização: a matriz contrato × mês e o
// resumo compacto por mês. Tudo derivado do `SimResult` — nada é recalculado
// aqui além de somas de agrupamento.
import type { SimResult, SimMes } from "@/lib/finance/amortizacaoSim";
import { MONTHS } from "@/lib/finance/schema";

export interface MatrizCelula {
  parcelas: number;
  valor: number;
  desconto: number;
  /** o contrato morre neste mês */
  quita: boolean;
}

export interface MatrizContrato {
  id: string;
  label: string;
  parcelas: number;
  valor: number;
  desconto: number;
  quitadoKey: string | null;
  quitadoLabel: string | null;
}

export interface PlanoMatriz {
  meses: { key: string; year: number; month: number; label: string }[];
  contratos: MatrizContrato[];
  /** contratoId -> mesKey -> célula */
  celulas: Record<string, Record<string, MatrizCelula>>;
  totaisPorMes: Record<string, { parcelas: number; valor: number }>;
  totalParcelas: number;
  totalValor: number;
}

export const mesLabelCurto = (y: number, m: number) => `${MONTHS[m]}/${String(y).slice(2)}`;
export const mesLabelLongo = (y: number, m: number) => `${MONTHS[m]}/${y}`;

/** Resumo compacto de um mês: quantas parcelas de cada contrato. */
export function contratosDoMes(m: SimMes): { id: string; label: string; parcelas: number; valor: number; desconto: number }[] {
  const map = new Map<string, { id: string; label: string; parcelas: number; valor: number; desconto: number }>();
  for (const c of m.compras) {
    const cur = map.get(c.contratoId) ?? { id: c.contratoId, label: c.label, parcelas: 0, valor: 0, desconto: 0 };
    cur.parcelas += 1;
    cur.valor += c.custo;
    cur.desconto += c.desconto;
    map.set(c.contratoId, cur);
  }
  return [...map.values()].sort((a, b) => b.valor - a.valor);
}

/** `Aricanduva 370K ×5 · Total Health ×4` */
export function resumoCompacto(m: SimMes, limite = 4): string {
  const itens = contratosDoMes(m);
  if (!itens.length) return "—";
  const mostra = itens.slice(0, limite).map((i) => `${i.label} ×${i.parcelas}`);
  if (itens.length > limite) mostra.push(`+${itens.length - limite}`);
  return mostra.join(" · ");
}

export interface GrupoContrato {
  id: string;
  label: string;
  compras: SimMes["compras"];
  parcelas: number;
  custo: number;
  desconto: number;
  /** "Quitar as parcelas 56 a 60" / "Quitar as parcelas 12, 15 e 20" */
  pedido: string | null;
}

/**
 * Agrupa as compras de um mês por contrato — a lista é um documento de execução
 * e a amortização é pedida ao banco um contrato por vez.
 * Grupos ordenados pelo gasto (maior primeiro); parcelas por vencimento crescente.
 */
export function agruparPorContrato(m: SimMes | null | undefined): GrupoContrato[] {
  const map = new Map<string, GrupoContrato>();
  for (const c of m?.compras ?? []) {
    const g =
      map.get(c.contratoId) ??
      { id: c.contratoId, label: c.label, compras: [], parcelas: 0, custo: 0, desconto: 0, pedido: null };
    g.compras.push(c);
    g.parcelas += 1;
    g.custo += c.custo;
    g.desconto += c.desconto;
    map.set(c.contratoId, g);
  }
  const grupos = [...map.values()];
  for (const g of grupos) {
    g.compras.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    g.pedido = fraseDoPedido(g.compras.map((c) => c.nro));
  }
  return grupos.sort((a, b) => b.custo - a.custo);
}

/** Frase pronta para o gerente do banco, a partir dos números das parcelas. */
export function fraseDoPedido(nros: (number | null | undefined)[]): string | null {
  const ns = nros.filter((n): n is number => typeof n === "number").sort((a, b) => a - b);
  if (!ns.length) return null;
  if (ns.length === 1) return `Quitar a parcela ${ns[0]}`;
  const consecutivas = ns.every((n, i) => i === 0 || n === ns[i - 1]! + 1);
  if (consecutivas) return `Quitar as parcelas ${ns[0]} a ${ns[ns.length - 1]}`;
  const ult = ns[ns.length - 1];
  return `Quitar as parcelas ${ns.slice(0, -1).join(", ")} e ${ult}`;
}

export function montarMatriz(sim: SimResult): PlanoMatriz {
  const meses = sim.meses
    .filter((m) => m.compras.length > 0)
    .map((m) => ({ key: m.key, year: m.year, month: m.month, label: mesLabelCurto(m.year, m.month) }));

  const celulas: Record<string, Record<string, MatrizCelula>> = {};
  const contratos = new Map<string, MatrizContrato>();
  const totaisPorMes: Record<string, { parcelas: number; valor: number }> = {};
  let totalParcelas = 0;
  let totalValor = 0;

  for (const m of sim.meses) {
    if (!m.compras.length) continue;
    totaisPorMes[m.key] = { parcelas: 0, valor: 0 };
    for (const c of m.compras) {
      const cont =
        contratos.get(c.contratoId) ??
        { id: c.contratoId, label: c.label, parcelas: 0, valor: 0, desconto: 0, quitadoKey: null, quitadoLabel: null };
      cont.parcelas += 1;
      cont.valor += c.custo;
      cont.desconto += c.desconto;
      contratos.set(c.contratoId, cont);

      const linha = (celulas[c.contratoId] ??= {});
      const cel = (linha[m.key] ??= { parcelas: 0, valor: 0, desconto: 0, quita: false });
      cel.parcelas += 1;
      cel.valor += c.custo;
      cel.desconto += c.desconto;

      totaisPorMes[m.key]!.parcelas += 1;
      totaisPorMes[m.key]!.valor += c.custo;
      totalParcelas += 1;
      totalValor += c.custo;
    }
    for (const q of m.quitados) {
      const cont = contratos.get(q.id);
      if (cont) {
        cont.quitadoKey = m.key;
        cont.quitadoLabel = mesLabelLongo(m.year, m.month);
      }
      const cel = celulas[q.id]?.[m.key];
      if (cel) cel.quita = true;
    }
  }

  return {
    meses,
    contratos: [...contratos.values()].sort((a, b) => b.valor - a.valor),
    celulas,
    totaisPorMes,
    totalParcelas,
    totalValor,
  };
}

/** `5 · R$ 24,8k` */
export function celulaCompacta(c: MatrizCelula): string {
  const v = c.valor;
  const curto =
    v >= 1_000_000
      ? `R$ ${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}M`
      : v >= 1000
        ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`
        : `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
  return `${c.parcelas} · ${curto}`;
}
