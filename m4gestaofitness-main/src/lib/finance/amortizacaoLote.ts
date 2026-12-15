/**
 * Distribuição de um orçamento único entre VÁRIOS contratos (amortização em lote).
 *
 * Mesmo motor conceitual do simulador da Projeção (`amortizacaoSim.ts`): amortizar é
 * COMPRAR PARCELAS FUTURAS PELO VALOR PRESENTE — a mais distante primeiro, porque é a
 * que tem o maior desconto. O custo de cada parcela é `saldo_atual * (1 + i)^t`, com
 * t = meses entre `saldo_devedor_em` do contrato e a data do pagamento.
 *
 * Aqui o horizonte é UM pagamento só (uma data), então o laço é uma rodada de compras
 * até o orçamento acabar. O resultado é apenas um PONTO DE PARTIDA: o usuário pode
 * editar cada valor na tela.
 *
 * REGRA DE PARADA: a distribuição só termina quando NENHUMA parcela aberta de NENHUM
 * contrato cabe no que restou. Se a candidata do topo da ordenação não couber, segue-se
 * para a próxima candidata — nunca se encerra a distribuição inteira por causa dela.
 */
import {
  mesesEntre,
  taxaImplicitaMensal,
  custoDaParcela,
  type ParcelaCalc,
} from "./amortizacaoCalc";
import { type OrdemAtaque } from "./amortizacaoSim";

export type { OrdemAtaque };

export interface LoteContrato {
  id: string;
  taxa_am: number | null;
  saldo_devedor_em: string | null;
}

export interface DistribuicaoLote {
  /** valor a amortizar por contrato */
  valores: Record<string, number>;
  /** soma efetivamente alocada */
  alocado: number;
  /** quanto do orçamento não coube em nenhuma parcela */
  sobra: number;
  /** custo da parcela aberta mais barata que ainda restou (null se não sobrou nenhuma) */
  menorCustoRestante: number | null;
  /** quantas parcelas foram compradas */
  parcelas: number;
}

const n = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);

export function distribuirOrcamento(params: {
  contratos: LoteContrato[];
  /** parcelas por contrato (todas; as não abertas são ignoradas) */
  parcelasPorContrato: Record<string, ParcelaCalc[]>;
  orcamento: number;
  ordem: OrdemAtaque;
  dataPagamento: string;
}): DistribuicaoLote {
  const out: Record<string, number> = {};
  if (params.orcamento <= 0) {
    return { valores: out, alocado: 0, sobra: 0, menorCustoRestante: null, parcelas: 0 };
  }

  // pilha de parcelas em aberto por contrato (da mais próxima para a mais distante)
  const abertas = new Map<string, ParcelaCalc[]>();
  for (const c of params.contratos) {
    const arr = (params.parcelasPorContrato[c.id] ?? [])
      .filter((p) => p.status === "a_pagar" || p.status === "paga_parcial")
      .sort((a, b) => a.nro - b.nro);
    if (arr.length) abertas.set(c.id, arr);
  }

  // MESMA taxa do simulador: a implícita no cronograma (`taxaImplicitaMensal`),
  // com fallback para a cadastrada. Precificar e ordenar aqui por outra taxa
  // faria o lote comprar a mesma parcela por um valor diferente da Projeção.
  const taxaProjecao = new Map<string, number>();
  for (const c of params.contratos) {
    taxaProjecao.set(c.id, taxaImplicitaMensal(abertas.get(c.id) ?? [], c.taxa_am));
  }

  const meses = new Map<string, number>();
  for (const c of params.contratos) {
    meses.set(c.id, mesesEntre(c.saldo_devedor_em, params.dataPagamento));
  }

  const taxaDe = (id: string) => taxaProjecao.get(id) ?? 0;
  // MESMA função de preço da prévia e da gravação (`custoDaParcela`).
  const custoDe = (id: string, p: ParcelaCalc) =>
    custoDaParcela(p.saldo_atual, taxaDe(id), meses.get(id) ?? 0);

  let restante = params.orcamento;
  let parcelas = 0;
  let menorCustoRestante: number | null = null;

  for (let guard = 0; guard < 100000; guard++) {
    // candidata de cada contrato = a parcela MAIS distante ainda em aberto
    const cands = [...abertas.entries()]
      .filter(([, arr]) => arr.length > 0)
      .map(([id, arr]) => {
        const p = arr[arr.length - 1];
        const custo = custoDe(id, p);
        return {
          id,
          arr,
          p,
          custo,
          retorno: custo > 0 ? n(p.valor_parcela) / custo - 1 : 0,
          taxa: taxaDe(id),
          saldo: arr.reduce((s, q) => s + n(q.saldo_atual), 0),
        };
      });
    if (!cands.length) {
      menorCustoRestante = null;
      break;
    }
    cands.sort((a, b) => {
      if (params.ordem === "mais_distante") {
        const cmp = b.p.vencimento.localeCompare(a.p.vencimento);
        if (cmp !== 0) return cmp;
        if (b.taxa !== a.taxa) return b.taxa - a.taxa;
      } else if (params.ordem === "maior_taxa") {
        if (b.taxa !== a.taxa) return b.taxa - a.taxa;
      } else if (params.ordem === "menor_saldo") {
        if (a.saldo !== b.saldo) return a.saldo - b.saldo;
      } else {
        if (b.retorno !== a.retorno) return b.retorno - a.retorno;
      }
      const venc = b.p.vencimento.localeCompare(a.p.vencimento);
      if (venc !== 0) return venc;
      return a.id.localeCompare(b.id);
    });

    // se a do topo não cabe, tenta a próxima que caiba — só para quando NENHUMA couber
    const escolhido = cands.find((c) => c.custo <= restante + 1e-9);
    if (!escolhido) {
      menorCustoRestante = Math.min(...cands.map((c) => c.custo));
      break;
    }
    restante -= escolhido.custo;
    escolhido.arr.pop();
    parcelas++;
    out[escolhido.id] = (out[escolhido.id] ?? 0) + escolhido.custo;
  }

  // arredonda um centavo PARA CIMA para garantir que a prévia compre as mesmas parcelas
  let alocado = 0;
  for (const k of Object.keys(out)) {
    out[k] = Math.ceil(out[k] * 100) / 100;
    alocado += out[k];
  }
  const sobra = Math.max(0, Math.round((params.orcamento - alocado) * 100) / 100);
  return { valores: out, alocado, sobra, menorCustoRestante, parcelas };
}
