// Simulador de amortização antecipada de financiamentos.
// Função pura, client/server safe.
//
// Ideia: amortizar antecipadamente é COMPRAR PARCELAS FUTURAS PELO VALOR PRESENTE.
// `saldo_atual` de cada parcela é quanto o banco cobra para eliminá-la na data de
// apuração do contrato (`saldo_devedor_em`). Conforme o tempo passa sobra menos
// desconto, então o custo cresce à taxa do contrato: custo = saldo_atual * (1+i)^t,
// onde t = meses entre `saldo_devedor_em` e o mês simulado.

export type OrdemAtaque = "maior_desconto" | "maior_taxa" | "menor_saldo" | "mais_distante";

/**
 * FONTE ÚNICA das estratégias de ataque.
 * Simulador, diálogo de amortização em lote, bloco "Por que essa ordem" e o campo
 * `explicacao` das ferramentas do Orion leem daqui. Ninguém escreve rótulo à mão.
 */
export interface EstrategiaInfo {
  value: OrdemAtaque;
  /** rótulo curto, para botão */
  label: string;
  /** o objetivo, em minúsculas, para usar dentro de frase ("com o objetivo de …") */
  objetivo: string;
  /** frase curta que explica o critério */
  frase: string;
  /** o MECANISMO em meia frase ("comprando sempre a parcela …") — nunca vira rótulo */
  mecanismo: string;
  /** explicação longa, em parágrafos ("Por que essa ordem" e `explicacao` do Orion) */
  paragrafos: string[];
}

export const ESTRATEGIAS: EstrategiaInfo[] = [
  {
    value: "mais_distante",
    label: "Quitar mais rápido",
    objetivo: "quitar mais rápido",
    frase:
      "Compra sempre a parcela de vencimento mais distante — é ela que define o mês da quitação. Menor prazo possível.",
    mecanismo:
      "comprando sempre a parcela de vencimento mais distante, que é a que define o mês em que a dívida zera",
    paragrafos: [
      "O mês em que a dívida zera é definido pela parcela mais distante que ainda estiver viva. Enquanto sobrar uma parcela de maio de 2030, você não quita antes de maio de 2030 — não importa quantas parcelas de 2027 já tenham sido pagas.",
      "Por isso o plano compra sempre a parcela de vencimento mais distante que couber no valor do mês, seja de qual contrato for. Os contratos não são quitados um a um: as parcelas do fim de todos eles vão sendo raspadas ao mesmo tempo, e cada contrato morre quando sua última parcela é comprada.",
      "É também por isso que quase todos terminam juntos, no fim do plano.",
    ],
  },
  {
    value: "maior_desconto",
    label: "Economizar mais",
    objetivo: "economizar mais",
    frase: "Compra a parcela com o maior desconto por real gasto. Máxima economia total.",
    mecanismo: "comprando sempre a parcela com o maior desconto de juros por real gasto",
    paragrafos: [
      "Comprar uma parcela futura hoje custa menos do que ela vale, porque o banco devolve os juros que ainda não correram. O tamanho desse desconto é (1 + taxa) elevado ao número de meses que faltam, menos 1.",
      "O plano compra sempre a parcela com o maior desconto por real gasto. Como o expoente é o prazo, o tempo que falta pesa tanto quanto a taxa: uma parcela distante de um contrato barato pode render mais do que uma parcela próxima de um contrato caro.",
      "O resultado é a maior economia total possível com o dinheiro disponível — mas os contratos podem morrer em ordens pouco intuitivas.",
    ],
  },
  {
    value: "maior_taxa",
    label: "Aliviar a parcela",
    objetivo: "aliviar a parcela",
    frase: "Quita contratos inteiros mais cedo, então a parcela mensal cai ao longo do caminho.",
    mecanismo:
      "atacando o contrato de maior taxa até ele morrer, para a parcela mensal cair a cada quitação",
    paragrafos: [
      "Aqui o plano ataca o contrato de maior taxa até ele morrer, e só então passa para o próximo.",
      "Como cada contrato é eliminado inteiro antes do seguinte, a parcela mensal cai a cada quitação — é o único critério em que o alívio no caixa aparece ao longo do caminho, e não só no fim.",
      "Em troca, o prazo final costuma ser maior do que no critério de quitar mais rápido, porque parcelas muito distantes de contratos baratos ficam vivas até o final.",
    ],
  },
  {
    value: "menor_saldo",
    label: "Eliminar contratos primeiro",
    objetivo: "eliminar contratos primeiro",
    frase: "Elimina primeiro os contratos de menor saldo — a lista de contratos encurta rápido.",
    mecanismo: "quitando primeiro os contratos de menor saldo, no método da bola de neve",
    paragrafos: [
      "O plano elimina primeiro os contratos de menor saldo, do menor para o maior.",
      "É o método da bola de neve: cada contrato que some libera a parcela dele e dá fôlego (e ânimo) para o próximo. A lista de contratos encurta rápido.",
      "Financeiramente não é o mais eficiente — nem no prazo, nem na economia —, mas é o mais fácil de sustentar por muitos meses.",
    ],
  },
];

export const ESTRATEGIA: Record<OrdemAtaque, EstrategiaInfo> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e]),
) as Record<OrdemAtaque, EstrategiaInfo>;

/**
 * CRITÉRIO PADRÃO (fallback estático) — decisão do dono do negócio.
 * O padrão REAL é dinâmico: `escolherEstrategiaPadrao()` roda os quatro critérios e
 * escolhe o que QUITA NO MENOR PRAZO; havendo empate no mês de quitação, vence o de
 * MENOR SAÍDA TOTAL. Esta constante é só o fallback quando não dá para simular.
 */
export const ESTRATEGIA_PADRAO: OrdemAtaque = "mais_distante";

/**
 * REINVESTIMENTO PADRÃO — decisão do dono do negócio.
 * No silêncio, as parcelas liberadas pelos contratos quitados voltam para o ataque.
 * Simulador, conta inversa, plano vigente, lote, export e Orion leem daqui.
 */
export const REINVESTIR_PADRAO = true;

/** Normaliza o reinvestimento vindo de fora (IA, banco, URL). Ausente → padrão. */
export function reinvestirOuPadrao(v: unknown): boolean {
  if (v === true || v === false) return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return REINVESTIR_PADRAO;
}

/** Normaliza um critério vindo de fora (IA, banco, URL). Vazio/inválido → padrão. */
export function ordemOuPadrao(v: unknown): OrdemAtaque {
  const s = String(v ?? "");
  return (ESTRATEGIAS.some((e) => e.value === s) ? s : ESTRATEGIA_PADRAO) as OrdemAtaque;
}

/**
 * Uma frase dizendo qual critério foi usado e por quê (nunca caixa-preta).
 * RÓTULO = objetivo; MECANISMO vem depois, em meia frase. Nunca o inverso.
 */
export function fraseCriterio(ordem: OrdemAtaque, explicito: boolean): string {
  const e = ESTRATEGIA[ordem];
  const pedido = explicito ? "que você pediu, " : "";
  return `Usei ${pedido}"${e.label}" — ${e.mecanismo}.`;
}

/**
 * Empate no prazo: quantos critérios quitam no mesmo mês vencedor, e em que mês.
 * Serve para a frase não se contradizer ("menor prazo" + um rótulo que descreve
 * outro objetivo): quando há empate, quem explica a escolha é a saída total.
 */
export interface EmpateDePrazo {
  /** quantos critérios (>= 2) quitaram no mesmo mês */
  quantos: number;
  /** rótulo do mês da quitação, ex. "julho/2028" */
  mes: string;
}

/** Uma frase com as DUAS premissas implícitas (reinvestimento + critério). */
export function frasePremissas(
  ordem: OrdemAtaque,
  criterioExplicito: boolean,
  reinvestir: boolean,
  reinvestirExplicito = false,
  empate: EmpateDePrazo | null = null,
): string {
  const rein = reinvestir
    ? `Assumi que as parcelas que forem sendo liberadas voltam para a amortização`
    : `${reinvestirExplicito ? "Como você pediu, não" : "Não"} usei as parcelas liberadas para amortizar`;
  if (criterioExplicito) {
    return `${rein}, e usei o critério que você pediu, "${ESTRATEGIA[ordem].label}".`;
  }
  // Sem empate a frase curta basta. COM empate, o rótulo sozinho se contradiz
  // ("Eliminar contratos primeiro" não soa como "menor prazo"): então dizemos
  // que houve empate no mês e que esse critério ganhou por ser o mais barato.
  if (empate && empate.quantos > 1) {
    return `${rein}. Neste aporte, ${empate.quantos} critérios quitam em ${empate.mes} — usei "${ESTRATEGIA[ordem].label}" porque é o mais barato entre eles.`;
  }
  return `${rein}, e usei o critério que quita no menor prazo ("${ESTRATEGIA[ordem].label}").`;
}

/** Modo de orçamento mensal da simulação. */
export type ModoSim = "valor_fixo" | "teto_saida" | "escalonado";

/** Faixa do modo escalonado: vale A PARTIR deste mês até a faixa seguinte. */
export interface FaixaSim {
  year: number;
  /** 0-indexed */
  month: number;
  valor: number;
}

/** Aporte pontual: entra só naquele mês, somado ao orçamento vigente. */
export interface AporteSim {
  year: number;
  /** 0-indexed */
  month: number;
  valor: number;
}

export interface SimContrato {
  id: string;
  label: string;
  /** número do contrato no banco — usado para resolver o contrato por texto livre */
  nro_contrato?: string | null;
  titular: string;
  taxa_am: number | null;
  saldo_devedor_em: string | null;
  /** total de parcelas do contrato (para exibir "39 de 48") */
  prazo_meses?: number | null;
  /**
   * CAPITALIZAÇÃO RETIDA — dinheiro do dono preso na operação que VOLTA ao caixa
   * quando o contrato é liquidado. Não é ganho: volta de qualquer jeito, no
   * último vencimento se o contrato correr até o fim. Amortizar só ANTECIPA.
   * Por isso ela entra como ENTRADA DE CAIXA no mês da liquidação nos DOIS
   * cenários (com e sem plano) e NUNCA é somada à economia de juros.
   */
  capitalizacao?: number | null;
  /**
   * INÍCIO DA CONTAGEM DA CORREÇÃO do título retido (ISO YYYY-MM-DD):
   * `data_liberacao`, com `data_contratacao` como reserva. O título rende TR
   * desde a contratação, não desde o mês base da simulação — resgatar antes
   * devolve o FACE SECO e perde a correção da vida INTEIRA do título.
   * Sempre por data: `prazo_meses` quebra em contrato com carência.
   */
  inicio?: string | null;
}

export interface SimParcela {
  financiamento_id: string;
  vencimento: string; // ISO YYYY-MM-DD
  valor_parcela: number;
  saldo_atual: number;
  /** número da parcela dentro do contrato */
  nro?: number | null;
}

export interface SimInput {
  contratos: SimContrato[];
  parcelas: SimParcela[];
  /** mês base da projeção (0-indexed, janeiro=0) */
  baseYear: number;
  baseMonth: number;
  /** Modo de orçamento. Padrão: valor_fixo. */
  modo?: ModoSim;
  /** modo=valor_fixo: quanto amortizar por mês. */
  valorMensal: number;
  /** modo=teto_saida: teto total de desembolso mensal (parcelas + amortização). */
  tetoMensal?: number;
  /** modo=escalonado: degraus de capacidade de pagamento ao longo do tempo. */
  faixas?: FaixaSim[];
  /** Aportes pontuais — valem nos TRÊS modos. */
  aportes?: AporteSim[];
  ordem: OrdemAtaque;
  /** As parcelas liberadas pelos contratos quitados voltam para o ataque. */
  reinvestir: boolean;
  /**
   * O TÍTULO RESGATADO volta para o orçamento (no mês seguinte à liquidação).
   * Decisão financeira DIFERENTE da parcela liberada: a parcela é fluxo que
   * deixa de sair; o título é um montante caindo de uma vez, que os sócios
   * podem querer distribuir. Ausente → segue `reinvestir` (comportamento antigo).
   */
  reinvestirCapitalizacao?: boolean;
  /** trava de segurança do laço */
  maxMeses?: number;
}

/** Uma parcela comprada em um mês do plano — a lista executável. */
export interface SimCompra {
  contratoId: string;
  label: string;
  nro: number | null;
  prazoMeses: number | null;
  vencimento: string;
  custo: number;
  valorParcela: number;
  /** economia obtida nessa compra (valor de face − custo hoje) */
  desconto: number;
}

export interface SimMes {
  year: number;
  /** 0-indexed */
  month: number;
  key: string; // `${year}-${month}`
  parcelas: number; // parcelas que venceram (despesa normal do mês)
  amortizacao: number; // saída extra de caixa
  saldoDevedor: number; // ao fim do mês
  /** parcelas compradas neste mês, na ordem em que foram compradas */
  compras: SimCompra[];
  /** orçamento que sobrou sem comprar nenhuma parcela */
  sobra: number;
  /** dinheiro disponível para amortizar no mês (faixa/valor/teto + aportes + sobra) */
  orcamento: number;
  /** aportes pontuais que entraram neste mês */
  aporte: number;
  /** contratos que morreram neste mês (com a capitalização retida que cada um devolve) */
  quitados: { id: string; label: string; capitalizacao: number }[];
  /** capitalização retida devolvida ao caixa neste mês (ENTRADA, não é economia) */
  capitalizacao: number;
}

/** Uma devolução de capitalização retida dentro de um cenário. */
export interface SimCapitalizacao {
  id: string;
  label: string;
  valor: number;
  year: number;
  /** 0-indexed */
  month: number;
}

export interface SimQuitacao {
  id: string;
  label: string;
  titular: string;
  taxa_am: number | null;
  parcela: number;
  saldoHoje: number;
  quitadoYear: number | null;
  quitadoMonth: number | null;
  /** soma das parcelas mensais que continuam vivas depois desta quitação */
  parcelaDepois: number;
}

export interface SimResult {
  meses: SimMes[];
  totalPago: number;
  totalAmortizado: number;
  /** tudo que entrou como orçamento ao longo do plano (mensal/teto + aportes) */
  totalAportado: number;
  /** soma só dos aportes pontuais */
  totalAportesPontuais: number;
  fimYear: number | null;
  fimMonth: number | null;
  picoSaida: number;
  picoYear: number | null;
  picoMonth: number | null;
  saidaPrimeiroMes: number;
  saidaMedia: number;
  quitacoes: SimQuitacao[];
  /** despesa de parcela eliminada por mês (`${y}-${m}` -> valor) */
  parcelasEliminadas: Record<string, number>;
  /** devoluções de capitalização retida, na ordem em que acontecem */
  capitalizacoes: SimCapitalizacao[];
  /** soma das capitalizações devolvidas — ENTRADA de caixa, jamais "economia" */
  capitalizacaoTotal: number;
}

const n = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);

function ymOf(iso: string): { y: number; m: number } {
  const [y, m] = iso.slice(0, 10).split("-");
  return { y: Number(y), m: Number(m) - 1 };
}

function diffMeses(from: { y: number; m: number }, to: { y: number; m: number }) {
  return (to.y - from.y) * 12 + (to.m - from.m);
}

// A taxa implícita e o preço de comprar uma parcela moram no módulo de baixo
// (`amortizacaoCalc`), para que prévia e gravação usem exatamente o mesmo cálculo.
// Reexportado aqui porque metade do código já importa daqui.
import { taxaImplicitaMensal, custoDaParcela } from "./amortizacaoCalc";
import { MONTHS_FULL } from "./schema";
export { taxaImplicitaMensal, TAXA_IMPLICITA_MAX, custoDaParcela } from "./amortizacaoCalc";

export function simularAmortizacao(input: SimInput): SimResult {
  const {
    contratos,
    parcelas,
    baseYear,
    baseMonth,
    valorMensal,
    ordem,
    reinvestir,
    modo = "valor_fixo",
    tetoMensal = 0,
    faixas = [],
    aportes = [],
    maxMeses = 720,
  } = input;
  // Interruptor próprio do título resgatado. Quem não passa nada continua com o
  // comportamento antigo: a capitalização segue as parcelas liberadas.
  const reinvestirCap = input.reinvestirCapitalizacao ?? reinvestir;

  // faixas ordenadas por data — a vigente é a última que já começou
  const faixasOrd = faixas
    .filter((f) => Number.isFinite(f.year) && Number.isFinite(f.month))
    .slice()
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  const valorDaFaixa = (ym: { y: number; m: number }) => {
    const abs = ym.y * 12 + ym.m;
    let v = valorMensal;
    for (const f of faixasOrd) {
      if (f.year * 12 + f.month <= abs) v = n(f.valor);
      else break;
    }
    return v;
  };
  const aporteDoMes = (ym: { y: number; m: number }) =>
    aportes.reduce((s, a) => (a.year === ym.y && a.month === ym.m ? s + n(a.valor) : s), 0);

  const byId = new Map(contratos.map((c) => [c.id, c]));
  const capitalizacaoDe = (id: string) => Math.max(0, n(byId.get(id)?.capitalizacao));
  const taxa = (id: string) => n(byId.get(id)?.taxa_am) / 100;
  const refDe = (id: string) => {
    const s = byId.get(id)?.saldo_devedor_em;
    return s ? ymOf(s) : { y: baseYear, m: baseMonth };
  };

  // parcelas em aberto por contrato, ordenadas por vencimento
  const abertas = new Map<string, SimParcela[]>();
  for (const p of parcelas) {
    const arr = abertas.get(p.financiamento_id) ?? [];
    arr.push(p);
    abertas.set(p.financiamento_id, arr);
  }
  for (const arr of abertas.values()) arr.sort((a, b) => a.vencimento.localeCompare(b.vencimento));

  // parcela mensal "original" de cada contrato (primeira em aberto)
  const parcelaMensal = new Map<string, number>();
  for (const [id, arr] of abertas) parcelaMensal.set(id, n(arr[0]?.valor_parcela));
  const parcelaTotalOriginal = [...parcelaMensal.values()].reduce((s, v) => s + v, 0);

  const saldoHojePorContrato = new Map<string, number>();
  for (const [id, arr] of abertas) {
    saldoHojePorContrato.set(
      id,
      arr.reduce((s, p) => s + n(p.saldo_atual), 0),
    );
  }

  // taxa de desconto usada na PROJEÇÃO: a implícita no cronograma, calculada uma
  // única vez por contrato (cai para a `taxa_am` cadastrada nos casos de fallback).
  const taxaProjecao = new Map<string, number>();
  for (const [id, arr] of abertas) {
    taxaProjecao.set(id, taxaImplicitaMensal(arr, byId.get(id)?.taxa_am ?? null));
  }

  const custoDe = (p: SimParcela, ym: { y: number; m: number }) => {
    const i = taxaProjecao.get(p.financiamento_id) ?? taxa(p.financiamento_id);
    const t = diffMeses(refDe(p.financiamento_id), ym);
    return custoDaParcela(p.saldo_atual, i, t);
  };

  const meses: SimMes[] = [];
  const parcelasEliminadas: Record<string, number> = {};
  const quitadoEm = new Map<string, { y: number; m: number }>();
  let totalPago = 0;
  let totalAmortizado = 0;
  let totalAportado = 0;
  let totalAportesPontuais = 0;
  let picoSaida = 0;
  let picoEm: { y: number; m: number } | null = null;
  let sobra = 0;
  const capitalizacoes: SimCapitalizacao[] = [];
  /** capitalização devolvida que ainda não entrou no orçamento (entra no mês seguinte) */
  let capitalizacaoPendente = 0;
  let fim: { y: number; m: number } | null = null;

  const restantes = () => [...abertas.values()].reduce((s, a) => s + a.length, 0);

  for (let k = 0; k < maxMeses; k++) {
    if (restantes() === 0) break;
    const abs = baseMonth + k;
    const ym = { y: baseYear + Math.floor(abs / 12), m: ((abs % 12) + 12) % 12 };
    const tag = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`;

    // a) parcelas que vencem no mês
    let parcelasMes = 0;
    // Contratos que acabaram NESTE mês pagando a última parcela: o dinheiro dessa
    // parcela já saiu agora, então a folga só existe a partir do mês seguinte.
    const expirouNesteMes = new Set<string>();
    const quitadosMes: { id: string; label: string; capitalizacao: number }[] = [];
    let capitalizacaoMes = 0;
    const marcaQuitado = (id: string) => {
      if (quitadoEm.has(id)) return;
      quitadoEm.set(id, ym);
      // O contrato foi liquidado: a capitalização retida volta ao caixa AGORA.
      // Vale nos dois cenários — com plano ela só chega antes.
      const cap = capitalizacaoDe(id);
      quitadosMes.push({ id, label: byId.get(id)?.label ?? id, capitalizacao: cap });
      if (cap > 0) {
        capitalizacaoMes += cap;
        capitalizacoes.push({
          id,
          label: byId.get(id)?.label ?? id,
          valor: cap,
          year: ym.y,
          month: ym.m,
        });
      }
    };
    for (const [id, arr] of abertas) {
      let i = 0;
      while (i < arr.length && arr[i].vencimento.slice(0, 7) <= tag) {
        parcelasMes += n(arr[i].valor_parcela);
        i++;
      }
      if (i > 0) {
        arr.splice(0, i);
        if (arr.length === 0) {
          expirouNesteMes.add(id);
          marcaQuitado(id);
        }
      }
    }
    totalPago += parcelasMes;

    // b) orçamento do mês: base do modo + aportes pontuais + sobra do mês anterior
    const aporteMes = aporteDoMes(ym);
    const base =
      modo === "teto_saida"
        ? Math.max(0, tetoMensal - parcelasMes)
        : modo === "escalonado"
          ? valorDaFaixa(ym)
          : valorMensal;
    let orcamento = base + aporteMes + (modo === "teto_saida" ? 0 : sobra);
    let entrouNoMes = base + aporteMes;
    // RECICLAGEM DA CAPITALIZAÇÃO — DEFASAGEM DE UM MÊS, DE PROPÓSITO.
    // O título resgatado só entra no orçamento do mês SEGUINTE ao da quitação
    // (`capitalizacaoPendente` é somado no fim do laço, lido aqui na volta):
    // o resgate não é instantâneo — o contrato precisa ser liquidado antes de o
    // título voltar. Um mês é a hipótese conservadora. NÃO "otimize" para o
    // próprio mês `t`: isso passa a comprar parcela com dinheiro que ainda não
    // está na conta. Interruptor PRÓPRIO (`reinvestirCapitalizacao`): dá para
    // reinvestir a parcela liberada e distribuir o título, e vice-versa.
    if (reinvestirCap && capitalizacaoPendente > 0) {
      orcamento += capitalizacaoPendente;
      entrouNoMes += capitalizacaoPendente;
    }
    capitalizacaoPendente = 0;
    if (modo !== "teto_saida" && reinvestir) {
      let vivos = 0;
      for (const [id, arr] of abertas) {
        if (arr.length > 0 || expirouNesteMes.has(id)) vivos += n(parcelaMensal.get(id));
      }
      const liberado = Math.max(0, parcelaTotalOriginal - vivos);
      orcamento += liberado;
      entrouNoMes += liberado;
    }
    const orcamentoMes = orcamento;
    totalAportado += entrouNoMes;
    totalAportesPontuais += aporteMes;

    // c) compra de parcelas futuras
    let gasto = 0;
    const compras: SimCompra[] = [];
    if (orcamento > 0) {
      for (;;) {
        // candidata de cada contrato = a parcela MAIS distante em aberto (maior desconto)
        const cands = [...abertas.entries()]
          .filter(([, arr]) => arr.length > 0)
          .map(([id, arr]) => {
            const p = arr[arr.length - 1];
            const custo = custoDe(p, ym);
            return {
              id,
              arr,
              p,
              custo,
              // retorno por real gasto: valor da parcela / custo de quitá-la hoje
              retorno: custo > 0 ? n(p.valor_parcela) / custo - 1 : 0,
              // ORDENAR pela MESMA taxa com que se PRECIFICA (a implícita no
              // cronograma, com fallback para a cadastrada) — era incoerente
              // descontar por uma taxa e escolher o contrato por outra.
              taxa: taxaProjecao.get(id) ?? taxa(id),
              saldo: arr.reduce((s2, q) => s2 + n(q.saldo_atual), 0),
            };
          });
        if (!cands.length) break;
        cands.sort((a, b) => {
          if (ordem === "mais_distante") {
            const cmp = b.p.vencimento.localeCompare(a.p.vencimento);
            if (cmp !== 0) return cmp;
            if (b.taxa !== a.taxa) return b.taxa - a.taxa;
          } else if (ordem === "maior_taxa") {
            if (b.taxa !== a.taxa) return b.taxa - a.taxa;
          } else if (ordem === "menor_saldo") {
            if (a.saldo !== b.saldo) return a.saldo - b.saldo;
          } else {
            if (b.retorno !== a.retorno) return b.retorno - a.retorno;
          }
          // desempate útil antes do arbitrário: vencimento mais distante
          const venc = b.p.vencimento.localeCompare(a.p.vencimento);
          if (venc !== 0) return venc;
          return a.id.localeCompare(b.id);
        });
        // se a do topo não cabe, tenta a próxima que caiba; se nenhuma couber, para.
        const escolhido = cands.find((c) => c.custo <= orcamento);
        if (!escolhido) break;
        orcamento -= escolhido.custo;
        gasto += escolhido.custo;
        escolhido.arr.pop();
        compras.push({
          contratoId: escolhido.id,
          label: byId.get(escolhido.id)?.label ?? escolhido.id,
          nro: escolhido.p.nro ?? null,
          prazoMeses: byId.get(escolhido.id)?.prazo_meses ?? null,
          vencimento: escolhido.p.vencimento,
          custo: escolhido.custo,
          valorParcela: n(escolhido.p.valor_parcela),
          desconto: n(escolhido.p.valor_parcela) - escolhido.custo,
        });
        const kk = ymOf(escolhido.p.vencimento);
        const key = `${kk.y}-${kk.m}`;
        parcelasEliminadas[key] = (parcelasEliminadas[key] ?? 0) + n(escolhido.p.valor_parcela);
        if (escolhido.arr.length === 0) marcaQuitado(escolhido.id);
      }
    }

    totalPago += gasto;
    totalAmortizado += gasto;
    const sobraMes = Math.max(0, orcamento);
    sobra = modo === "teto_saida" ? 0 : sobraMes;

    // e) saldo devedor ao fim do mês
    let saldo = 0;
    for (const arr of abertas.values()) for (const p of arr) saldo += custoDe(p, ym);

    meses.push({
      year: ym.y,
      month: ym.m,
      key: `${ym.y}-${ym.m}`,
      parcelas: parcelasMes,
      amortizacao: gasto,
      saldoDevedor: saldo,
      compras,
      sobra: sobraMes,
      orcamento: orcamentoMes,
      aporte: aporteMes,
      quitados: quitadosMes,
      capitalizacao: capitalizacaoMes,
    });
    capitalizacaoPendente += capitalizacaoMes;

    if (parcelasMes + gasto > picoSaida) {
      picoSaida = parcelasMes + gasto;
      picoEm = ym;
    }
    if (restantes() === 0) {
      fim = ym;
      break;
    }
  }

  const quitacoes: SimQuitacao[] = contratos
    .filter((c) => parcelaMensal.has(c.id))
    .map((c) => {
      const q = quitadoEm.get(c.id) ?? null;
      return {
        id: c.id,
        label: c.label,
        titular: c.titular,
        taxa_am: c.taxa_am,
        parcela: n(parcelaMensal.get(c.id)),
        saldoHoje: n(saldoHojePorContrato.get(c.id)),
        quitadoYear: q?.y ?? null,
        quitadoMonth: q?.m ?? null,
        parcelaDepois: 0,
      };
    })
    .sort((a, b) => {
      const av = a.quitadoYear === null ? Infinity : a.quitadoYear * 12 + (a.quitadoMonth ?? 0);
      const bv = b.quitadoYear === null ? Infinity : b.quitadoYear * 12 + (b.quitadoMonth ?? 0);
      return av - bv;
    });

  // parcela mensal que sobra depois de cada quitação (linha do tempo de alívio do caixa)
  for (const q of quitacoes) {
    const qv = q.quitadoYear === null ? Infinity : q.quitadoYear * 12 + (q.quitadoMonth ?? 0);
    q.parcelaDepois = quitacoes.reduce((s2, o) => {
      const ov = o.quitadoYear === null ? Infinity : o.quitadoYear * 12 + (o.quitadoMonth ?? 0);
      return ov > qv ? s2 + o.parcela : s2;
    }, 0);
  }

  const saidas = meses.map((m) => m.parcelas + m.amortizacao);

  return {
    meses,
    totalPago,
    totalAmortizado,
    totalAportado,
    totalAportesPontuais,
    fimYear: fim?.y ?? null,
    fimMonth: fim?.m ?? null,
    picoSaida,
    picoYear: picoEm?.y ?? null,
    picoMonth: picoEm?.m ?? null,
    saidaPrimeiroMes: saidas[0] ?? 0,
    saidaMedia: saidas.length ? saidas.reduce((a, b) => a + b, 0) / saidas.length : 0,
    quitacoes,
    parcelasEliminadas,
    capitalizacoes,
    capitalizacaoTotal: capitalizacoes.reduce((s2, c) => s2 + c.valor, 0),
  };
}

// ===========================================================================
// EFEITO DOS APORTES PONTUAIS — "o que muda por causa do aporte?"
//
// Sem matemática nova: roda a MESMA simulação duas vezes, com e sem os aportes,
// e devolve a diferença. Fonte única para a tela e para o Orion.
// ===========================================================================

export interface EfeitoAportes {
  /** soma dos aportes pontuais considerados */
  total: number;
  /** quitação COM os aportes */
  fimYear: number | null;
  fimMonth: number | null;
  /** quitação com o MESMO cenário, mas sem os aportes */
  fimSemYear: number | null;
  fimSemMonth: number | null;
  /** meses de antecipação atribuíveis só aos aportes */
  mesesAntes: number;
  /** economia adicional (total pago sem os aportes − total pago com eles) */
  economiaExtra: number;
}

/**
 * Diferença que os aportes pontuais fazem dentro de um cenário já montado.
 * Devolve `null` quando não há aporte com valor.
 */
export function efeitoDosAportes(input: SimInput): EfeitoAportes | null {
  const aportes = (input.aportes ?? []).filter((a) => n(a.valor) > 0);
  if (!aportes.length) return null;
  const clone = () => input.parcelas.map((p) => ({ ...p }));
  const com = simularAmortizacao({ ...input, parcelas: clone(), aportes });
  const sem = simularAmortizacao({ ...input, parcelas: clone(), aportes: [] });
  const mesesAntes =
    com.fimYear !== null && sem.fimYear !== null
      ? sem.fimYear * 12 + (sem.fimMonth ?? 0) - (com.fimYear * 12 + (com.fimMonth ?? 0))
      : 0;
  return {
    total: aportes.reduce((s, a) => s + n(a.valor), 0),
    fimYear: com.fimYear,
    fimMonth: com.fimMonth,
    fimSemYear: sem.fimYear,
    fimSemMonth: sem.fimMonth,
    mesesAntes,
    economiaExtra: sem.totalPago - com.totalPago,
  };
}

// ===========================================================================
// CAPITALIZAÇÃO RETIDA ANTECIPADA — a linha própria, nunca dentro da economia.
//
// A capitalização volta de qualquer jeito: no último vencimento se o contrato
// correr até o fim, antes se for quitado antes. O benefício do plano é o VALOR
// DO TEMPO — ter o dinheiro X meses antes. Por isso comparamos o mês da
// devolução nos dois cenários e reportamos a ANTECIPAÇÃO, jamais um "ganho".
// ===========================================================================

export interface ItemCapitalizacaoAntecipada {
  id: string;
  label: string;
  valor: number;
  /** mês da devolução COM o plano */
  comYear: number;
  comMonth: number;
  /** mês da devolução SEM amortizar (null se o cenário base não quita) */
  semYear: number | null;
  semMonth: number | null;
  /** quantos meses antes o dinheiro volta por causa do plano (0 se não muda) */
  mesesAntes: number;
}

export interface CapitalizacaoAntecipada {
  /** soma das capitalizações devolvidas no cenário COM plano */
  total: number;
  /** só a parte que efetivamente chega antes (mesesAntes > 0) */
  totalAntecipado: number;
  /** maior antecipação em meses entre os contratos */
  maxMesesAntes: number;
  itens: ItemCapitalizacaoAntecipada[];
}

/**
 * Compara as devoluções de capitalização dos dois cenários.
 * Devolve `null` quando nenhum contrato tem capitalização retida.
 */
export function capitalizacaoAntecipada(
  com: SimResult,
  sem: SimResult | null | undefined,
): CapitalizacaoAntecipada | null {
  if (!com.capitalizacoes.length) return null;
  const semPorId = new Map((sem?.capitalizacoes ?? []).map((c) => [c.id, c]));
  const itens: ItemCapitalizacaoAntecipada[] = com.capitalizacoes.map((c) => {
    const base = semPorId.get(c.id) ?? null;
    const mesesAntes = base
      ? Math.max(0, base.year * 12 + base.month - (c.year * 12 + c.month))
      : 0;
    return {
      id: c.id,
      label: c.label,
      valor: c.valor,
      comYear: c.year,
      comMonth: c.month,
      semYear: base?.year ?? null,
      semMonth: base?.month ?? null,
      mesesAntes,
    };
  });
  return {
    total: itens.reduce((s, i) => s + i.valor, 0),
    totalAntecipado: itens.reduce((s, i) => (i.mesesAntes > 0 ? s + i.valor : s), 0),
    maxMesesAntes: itens.reduce((s, i) => Math.max(s, i.mesesAntes), 0),
    itens,
  };
}

const brlCap = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

/**
 * A frase da LINHA PRÓPRIA. Nunca some com a economia de juros — é dinheiro que
 * já era do dono e apenas volta mais cedo.
 */
export function fraseCapitalizacaoAntecipada(c: CapitalizacaoAntecipada | null): string | null {
  if (!c || c.total <= 0) return null;
  if (c.totalAntecipado <= 0 || c.maxMesesAntes <= 0) {
    return `Capitalização retida: ${brlCap(c.total)} voltam ao caixa na liquidação — o plano não muda esse mês.`;
  }
  // NUNCA o máximo sozinho: cada título volta com uma antecipação diferente e
  // um número só, aplicado ao total, contradiz as linhas de detalhe logo abaixo.
  const distintos = [
    ...new Set(c.itens.filter((i) => i.mesesAntes > 0).map((i) => i.mesesAntes)),
  ].sort((a, b) => a - b);
  const trecho = `${listaMeses(distintos)} ${distintos.length === 1 && distintos[0] === 1 ? "mês" : "meses"} antes`;
  return `Capitalização antecipada: ${brlCap(c.totalAntecipado)}, ${trecho}. Não é economia — é dinheiro seu que volta mais cedo.`;
}

/**
 * A frase que diz que o resgate NÃO é só informação: ele volta para o ataque.
 * Sai com o mesmo interruptor das parcelas liberadas.
 */
export const FRASE_RECICLAGEM_CAPITALIZACAO =
  "Esse dinheiro entra no plano: cada título resgatado volta para o orçamento de amortização no mês seguinte ao da quitação do contrato.";

export const FRASE_SEM_RECICLAGEM_CAPITALIZACAO =
  "Com o reinvestimento da capitalização desmarcado, esse dinheiro não volta para a amortização — fica no caixa.";

/**
 * O que o cabeçalho do cenário (tela, PDF e planilha) diz sobre reinvestimento.
 * São duas escolhas independentes: menciona só o que está ligado, e nada quando
 * as duas estão desligadas.
 */
export function fraseReinvestimentoCenario(
  reinvestirParcelas: boolean,
  reinvestirCapitalizacao: boolean,
): string {
  if (reinvestirParcelas && reinvestirCapitalizacao)
    return "Reinvestindo as parcelas liberadas pelos contratos já quitados e a capitalização resgatada";
  if (reinvestirParcelas) return "Reinvestindo as parcelas liberadas pelos contratos já quitados";
  if (reinvestirCapitalizacao) return "Reinvestindo a capitalização resgatada";
  return "Sem reinvestir as parcelas liberadas nem a capitalização resgatada";
}

/**
 * O rótulo da coluna "Contratos quitados" de qualquer export: a entrada de caixa
 * nasce ao lado da causa, para ninguém ler o mês seguinte como tabela errada.
 */
export function rotuloQuitados(m: SimMes): string {
  return m.quitados
    .map((q) =>
      q.capitalizacao > 0
        ? `${q.label} (capitalização ${brlCap(q.capitalizacao)} volta ao caixa; entra no plano no mês seguinte)`
        : q.label,
    )
    .join(", ");
}

// ===========================================================================
// A CONTA INVERSA — "quero quitar até tal data: quanto por mês?"
//
// Não há matemática nova aqui: o valor mensal é achado por BUSCA BINÁRIA sobre
// `simularAmortizacao`. Mais dinheiro nunca atrasa a quitação, então a função
// "mês de quitação x orçamento" é monótona e a busca converge.
// ===========================================================================

/** Alvo da conta inversa: em N meses, ou até um mês de calendário. */
export type AlvoPrazo = { meses: number } | { year: number; month: number };

export interface AporteParaPrazoInput {
  contratos: SimContrato[];
  parcelas: SimParcela[];
  baseYear: number;
  /** 0-indexed */
  baseMonth: number;
  alvo: AlvoPrazo;
  /** Padrão `ESTRATEGIA_PADRAO`: é o critério que exige o MENOR aporte para um prazo. */
  estrategia?: OrdemAtaque;
  /** Padrão `REINVESTIR_PADRAO` (ligado): parcelas liberadas voltam para o ataque. */
  reinvestir?: boolean;
  /** Padrão: segue `reinvestir` — o título resgatado volta (ou não) ao orçamento. */
  reinvestirCapitalizacao?: boolean;
  /** Aportes pontuais entram como dinheiro já dado — a busca resolve só o mensal. */
  aportes?: AporteSim[];
  maxMeses?: number;
}

export type AporteParaPrazoResult =
  | { status: "alvo_invalido"; mensagem: string }
  | { status: "impossivel"; mensagem: string; alvoYear: number; alvoMonth: number }
  | {
      /** o cronograma natural já quita antes do alvo — não precisa amortizar */
      status: "ja_quita";
      valorMensal: 0;
      estrategia: OrdemAtaque;
      alvoYear: number;
      alvoMonth: number;
      fimYear: number | null;
      fimMonth: number | null;
      sim: SimResult;
      semAmort: SimResult;
      saidaTotalNoPeriodo: number;
      economia: number;
    }
  | {
      status: "ok";
      /** valor mensal necessário, já arredondado para cima em múltiplos de R$500 */
      valorMensal: number;
      estrategia: OrdemAtaque;
      alvoYear: number;
      alvoMonth: number;
      fimYear: number | null;
      fimMonth: number | null;
      sim: SimResult;
      semAmort: SimResult;
      /** parcelas + amortização somadas até a quitação */
      saidaTotalNoPeriodo: number;
      economia: number;
    };

/** Passo do arredondamento para cima do valor mensal devolvido. */
const PASSO_REDONDO = 500;
/** Precisão da busca binária (R$). */
const PRECISAO = 100;
/** Máximo de passos da varredura descendente que aproxima o valor do mínimo real. */
const PASSOS_DESCIDA = 6;

const absMes = (y: number, m: number) => y * 12 + m;

/** Converte o alvo em mês absoluto de QUITAÇÃO (inclusive). `meses` conta o mês base. */
function alvoAbsoluto(alvo: AlvoPrazo, baseYear: number, baseMonth: number): number {
  const base = absMes(baseYear, baseMonth);
  if ("meses" in alvo) return base + Math.round(alvo.meses) - 1;
  return absMes(alvo.year, alvo.month);
}

function saidaAte(sim: SimResult): number {
  return sim.meses.reduce((s, m) => s + m.parcelas + m.amortizacao, 0);
}

export function aporteParaPrazo(input: AporteParaPrazoInput): AporteParaPrazoResult {
  const {
    contratos,
    parcelas,
    baseYear,
    baseMonth,
    alvo,
    estrategia = ESTRATEGIA_PADRAO,
    reinvestir = REINVESTIR_PADRAO,
    aportes = [],
    maxMeses = 720,
  } = input;

  const base = absMes(baseYear, baseMonth);
  const alvoAbs = alvoAbsoluto(alvo, baseYear, baseMonth);
  const alvoYear = Math.floor(alvoAbs / 12);
  const alvoMonth = ((alvoAbs % 12) + 12) % 12;

  if (!Number.isFinite(alvoAbs) || alvoAbs <= base) {
    return {
      status: "alvo_invalido",
      mensagem:
        alvoAbs < base
          ? "o prazo pedido já passou — escolha um mês futuro."
          : "o prazo pedido é o mês atual — não dá para quitar dentro do próprio mês base. Escolha pelo menos o mês seguinte.",
    };
  }
  if (!parcelas.length) {
    return { status: "alvo_invalido", mensagem: "não há parcelas em aberto para quitar." };
  }

  const rodar = (valorMensal: number) =>
    simularAmortizacao({
      contratos,
      parcelas: parcelas.map((p) => ({ ...p })),
      baseYear,
      baseMonth,
      modo: "valor_fixo",
      valorMensal,
      aportes,
      ordem: estrategia,
      reinvestir,
      reinvestirCapitalizacao: input.reinvestirCapitalizacao ?? reinvestir,
      maxMeses,
    });

  const fimAbs = (s: SimResult) =>
    s.fimYear === null ? Infinity : absMes(s.fimYear, s.fimMonth ?? 0);

  // Referência sem amortizar nenhum real (mesma referência usada na tela).
  const semAmort = simularAmortizacao({
    contratos,
    parcelas: parcelas.map((p) => ({ ...p })),
    baseYear,
    baseMonth,
    valorMensal: 0,
    ordem: "maior_desconto",
    reinvestir: false,
    maxMeses,
  });

  // Limite inferior: 0 (mas com os aportes pontuais que o usuário já informou).
  const zero = rodar(0);
  if (fimAbs(zero) <= alvoAbs) {
    return {
      status: "ja_quita",
      valorMensal: 0,
      estrategia,
      alvoYear,
      alvoMonth,
      fimYear: zero.fimYear,
      fimMonth: zero.fimMonth,
      sim: zero,
      semAmort,
      saidaTotalNoPeriodo: saidaAte(zero),
      economia: semAmort.totalPago - zero.totalPago,
    };
  }

  // Limite superior: comprar tudo hoje — acima disso não existe resposta melhor.
  let hi = parcelas.reduce((s, p) => s + (Number.isFinite(p.saldo_atual) ? p.saldo_atual : 0), 0);
  const teto = rodar(hi);
  if (fimAbs(teto) > alvoAbs) {
    return {
      status: "impossivel",
      alvoYear,
      alvoMonth,
      mensagem: "nem comprando todas as parcelas de uma vez a dívida zera até esse mês.",
    };
  }

  let lo = 0;
  while (hi - lo > PRECISAO) {
    const mid = (lo + hi) / 2;
    if (fimAbs(rodar(mid)) <= alvoAbs) hi = mid;
    else lo = mid;
  }

  // Arredonda para cima em múltiplos de R$500 e CONFIRMA rodando de novo.
  let valorMensal = Math.ceil(hi / PASSO_REDONDO) * PASSO_REDONDO;
  let sim = rodar(valorMensal);
  for (let i = 0; i < 10 && fimAbs(sim) > alvoAbs; i++) {
    valorMensal += PASSO_REDONDO;
    sim = rodar(valorMensal);
  }
  if (fimAbs(sim) > alvoAbs) {
    return {
      status: "impossivel",
      alvoYear,
      alvoMonth,
      mensagem: "não consegui achar um valor mensal que feche esse prazo.",
    };
  }

  // A monotonicidade não vale em granularidade fina: existem "bolsos" em que um
  // valor um pouco maior escorrega para o mês seguinte. A busca binária pode ter
  // parado na borda alta de um bolso, então desce de R$500 em R$500 enquanto o
  // passo abaixo AINDA quitar dentro do alvo (confirmando com uma simulação real).
  for (let i = 0; i < PASSOS_DESCIDA && valorMensal - PASSO_REDONDO >= 0; i++) {
    const candidato = valorMensal - PASSO_REDONDO;
    const simCand = rodar(candidato);
    if (fimAbs(simCand) > alvoAbs) break;
    valorMensal = candidato;
    sim = simCand;
  }

  return {
    status: "ok",
    valorMensal,
    estrategia,
    alvoYear,
    alvoMonth,
    fimYear: sim.fimYear,
    fimMonth: sim.fimMonth,
    sim,
    semAmort,
    saidaTotalNoPeriodo: saidaAte(sim),
    economia: semAmort.totalPago - sim.totalPago,
  };
}

/** Prazos vizinhos padrão da tabela de sensibilidade. */
export const PRAZOS_SENSIBILIDADE = [12, 18, 24, 30, 36];

export interface LinhaSensibilidade {
  meses: number;
  valorMensal: number | null;
  saidaTotal: number | null;
  economia: number | null;
  fimYear: number | null;
  fimMonth: number | null;
  /** true quando o cronograma natural já quita nesse prazo (aporte zero) */
  jaQuita: boolean;
  /** true quando nem comprando tudo dá */
  impossivel: boolean;
}

/**
 * Aporte necessário para alguns prazos vizinhos. É a tabela que mostra que o
 * custo de antecipar é muito não linear.
 */
export function sensibilidadeDePrazo(
  input: Omit<AporteParaPrazoInput, "alvo">,
  prazos: number[] = PRAZOS_SENSIBILIDADE,
): LinhaSensibilidade[] {
  return prazos.map((meses) => {
    const r = aporteParaPrazo({ ...input, alvo: { meses } });
    if (r.status === "ok" || r.status === "ja_quita") {
      return {
        meses,
        valorMensal: r.valorMensal,
        saidaTotal: r.saidaTotalNoPeriodo,
        economia: r.economia,
        fimYear: r.fimYear,
        fimMonth: r.fimMonth,
        jaQuita: r.status === "ja_quita",
        impossivel: false,
      };
    }
    return {
      meses,
      valorMensal: null,
      saidaTotal: null,
      economia: null,
      fimYear: null,
      fimMonth: null,
      jaQuita: false,
      impossivel: r.status === "impossivel",
    };
  });
}

// ===========================================================================
// PADRÃO DINÂMICO DE CRITÉRIO — decisão do dono do negócio.
//
// "O mais rápido possível": roda os quatro critérios com o mesmo orçamento e
// escolhe o que QUITA NO MENOR PRAZO. Havendo empate no mês de quitação (o que
// acontece com frequência quando o reinvestimento está ligado), vence o de
// MENOR SAÍDA TOTAL — não adianta terminar no mesmo dia gastando mais.
// ===========================================================================

export interface CandidatoPadrao {
  ordem: OrdemAtaque;
  fimYear: number | null;
  fimMonth: number | null;
  /** meses até a quitação (Infinity se não quita dentro do horizonte) */
  fimAbs: number;
  /** parcelas + amortização somadas até a quitação */
  saidaTotal: number;
  /** capitalização retida devolvida ao caixa dentro do horizonte simulado */
  capitalizacao: number;
  /** saída líquida = saída total − capitalização devolvida */
  saidaLiquida: number;
}

export interface EscolhaPadrao {
  ordem: OrdemAtaque;
  /** houve empate no mês de quitação e o desempate foi por saída total */
  empateNoPrazo: boolean;
  /** quantos critérios quitaram no mês vencedor (1 = sem empate) */
  quantosEmpataram: number;
  /** mês da quitação vencedora (null quando nenhum critério quita) */
  fimYear: number | null;
  fimMonth: number | null;
  candidatos: CandidatoPadrao[];
}

/**
 * Escolhe o critério padrão rodando os quatro. Use SEMPRE que o usuário não
 * tiver pedido um critério específico.
 */
export function escolherEstrategiaPadrao(input: Omit<SimInput, "ordem">): EscolhaPadrao {
  const candidatos: CandidatoPadrao[] = ESTRATEGIAS.map((e) => {
    const r = simularAmortizacao({
      ...input,
      parcelas: input.parcelas.map((p) => ({ ...p })),
      ordem: e.value,
    });
    const saidaTotal = r.meses.reduce((s, m) => s + m.parcelas + m.amortizacao, 0);
    const capitalizacao = r.capitalizacaoTotal ?? 0;
    return {
      ordem: e.value,
      fimYear: r.fimYear,
      fimMonth: r.fimMonth,
      fimAbs: r.fimYear === null ? Infinity : r.fimYear * 12 + (r.fimMonth ?? 0),
      saidaTotal,
      capitalizacao,
      saidaLiquida: saidaTotal - capitalizacao,
    };
  });

  const menorFim = Math.min(...candidatos.map((c) => c.fimAbs));
  const empatados = candidatos.filter((c) => c.fimAbs === menorFim);
  const vencedor = empatados.reduce((a, b) => (b.saidaTotal < a.saidaTotal ? b : a));

  return {
    ordem: Number.isFinite(menorFim) ? vencedor.ordem : ESTRATEGIA_PADRAO,
    empateNoPrazo: empatados.length > 1,
    quantosEmpataram: Number.isFinite(menorFim) ? empatados.length : 0,
    fimYear: Number.isFinite(menorFim) ? vencedor.fimYear : null,
    fimMonth: Number.isFinite(menorFim) ? vencedor.fimMonth : null,

    candidatos,
  };
}

// ===========================================================================
// RESUMO DA TELA DE QUITAÇÃO — leitura do resultado, não conta nova.
//
// A tela de quitação NÃO calcula nada: ela chama `simularAmortizacao` duas
// vezes (sem aporte e com aporte) e pede este resumo. Tudo o que ela mostra
// sai daqui — inclusive a escada de liberação de caixa, que é só a lista de
// quitações do cenário com aporte, em ordem, com o acumulado das parcelas.
// ===========================================================================

/** Um degrau da escada: o mês em que um contrato morre e a parcela que libera. */
export interface DegrauLiberacao {
  id: string;
  label: string;
  year: number;
  /** 0-indexed */
  month: number;
  /** "Julho de 2028" */
  mesLabel: string;
  /** parcela mensal que deixa de sair a partir daqui */
  parcelaLiberada: number;
  /** soma das parcelas liberadas até este degrau, inclusive */
  acumuladoLiberado: number;
  /** último degrau — a dívida inteira acabou aqui */
  ultimo: boolean;
}

// ===========================================================================
// CAPITALIZAÇÃO E TR — a regra completa do título retido.
//
// Resgate ANTECIPADO (contrato quitado antes do prazo): o título volta pelo
// VALOR DE FACE, sem correção nenhuma.
// Fim do PRAZO ORIGINAL: o título volta CORRIGIDO PELA TR.
//
// Logo, quitar antes custa a correção que o título teria acumulado até o
// vencimento original. Isso é uma perda NOMINAL — em valor presente, receber o
// principal inteiro meses antes costuma valer mais do que a correção.
// ===========================================================================

/**
 * TR mensal usada para projetar a correção do título retido.
 *
 * De onde veio: média dos últimos doze meses, acumulado de 2,02% no período
 * (≈ 0,17% ao mês). NÃO É FIXA — a TR ficou exatamente zero de 2017 a 2021.
 * Projetá-la constante é PREMISSA, não fato: se a TR voltar a zero, a perda
 * nominal desta tela é zero; se subir, é maior.
 */
export const TR_MENSAL_PREMISSA = 0.0017;

export interface ItemCapitalizacaoTR {
  id: string;
  label: string;
  /** valor de face do título retido */
  face: number;
  /** mês em que o título volta COM o plano (resgate antecipado, sem correção) */
  comYear: number;
  comMonth: number;
  /** mês do vencimento original (título volta corrigido pela TR) */
  semYear: number | null;
  semMonth: number | null;
  /** meses do mês base até o vencimento original (horizonte de desconto) */
  mesesAteVencimento: number;
  /**
   * Meses da CONTRATAÇÃO (liberação) até o vencimento original — a vida
   * inteira do título. É este o expoente da correção perdida, não os meses
   * que faltam a partir de hoje.
   */
  mesesCorrecao: number;
  /** meses de antecipação do resgate */
  mesesAntes: number;
  /** correção da TR de que se abre mão ao resgatar antes (valor positivo) */
  correcaoPerdida: number;
  /** taxa mensal usada para descontar este título até o MÊS BASE */
  taxaDesconto: number;
  /**
   * Valor presente NO MÊS BASE da simulação: face descontado do mês de
   * quitação DESTE contrato até o mês base. Não é o mês de quitação geral.
   */
  vpAntecipado: number;
  /**
   * Valor presente NO MÊS BASE: valor corrigido pela TR descontado do
   * vencimento original até o mês base.
   */
  vpNoVencimento: number;
}

export interface CapitalizacaoTR {
  /** soma dos valores de face dos títulos retidos */
  face: number;
  /** soma das correções da TR de que se abre mão (valor POSITIVO) */
  correcaoPerdida: number;
  /**
   * Vantagem de receber antes, medida EM VALOR PRESENTE DO MÊS BASE da
   * simulação (não do mês de quitação). Positivo = quitar sai na frente.
   * A base é `baseYear`/`baseMonth`; trocar a base muda o número.
   */
  vantagemVPNoMesBase: number;
  /** ano do mês base do desconto */
  baseYear: number;
  /** mês base do desconto (0-indexed) */
  baseMonth: number;
  /** mês base por extenso, para a frase da tela ("Agosto de 2026") */
  baseLabel: string;
  itens: ItemCapitalizacaoTR[];
}

/**
 * Compara os dois cenários e mede o efeito da TR sobre os títulos retidos.
 * Nenhum número novo de amortização: só lê os meses de devolução que o motor
 * já produziu e aplica a regra do título.
 *
 * O desconto a valor presente usa a taxa do próprio contrato (a cadastrada,
 * com a implícita como reserva) — é o custo do dinheiro daquele contrato.
 */
/** Mês absoluto (ano*12 + mês 0-indexado) de uma data ISO; `null` se ausente. */
function mesAbsDeIso(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  if (!m) return null;
  return Number(m[1]) * 12 + (Number(m[2]) - 1);
}

export function capitalizacaoTR(args: {
  com: SimResult;
  sem: SimResult;
  contratos: SimContrato[];
  parcelas?: SimParcela[];
  baseYear: number;
  /** 0-indexed */
  baseMonth: number;
  trMensal?: number;
}): CapitalizacaoTR | null {
  const { com, sem, contratos, parcelas = [], baseYear, baseMonth } = args;
  const tr = args.trMensal ?? TR_MENSAL_PREMISSA;
  if (!com.capitalizacoes.length) return null;

  const byId = new Map(contratos.map((c) => [c.id, c]));
  const parcelasDe = (id: string) => parcelas.filter((p) => p.financiamento_id === id);
  const semPorId = new Map(sem.capitalizacoes.map((c) => [c.id, c]));
  const baseAbs = baseYear * 12 + baseMonth;

  const itens: ItemCapitalizacaoTR[] = com.capitalizacoes.map((c) => {
    const orig = semPorId.get(c.id) ?? null;
    const comAbs = c.year * 12 + c.month;
    const semAbs = orig ? orig.year * 12 + orig.month : comAbs;
    const mesesAteVencimento = Math.max(0, semAbs - baseAbs);
    const mesesAntes = Math.max(0, semAbs - comAbs);
    // A correção corre desde a contratação/liberação do contrato. Sem data
    // cadastrada, cai para o mês base (o comportamento antigo, conservador).
    const inicioAbs = mesAbsDeIso(byId.get(c.id)?.inicio) ?? baseAbs;
    const mesesCorrecao = Math.max(0, semAbs - Math.min(inicioAbs, semAbs));
    const correcaoPerdida = c.valor * (Math.pow(1 + tr, mesesCorrecao) - 1);

    // Desconto pela MESMA taxa que o motor usa para precificar a quitação
    // (a implícita do cronograma, com a cadastrada como reserva). Usar a
    // cadastrada aqui divergiria do resto da tela.
    const d = taxaImplicitaMensal(parcelasDe(c.id), byId.get(c.id)?.taxa_am);
    // Ambos os valores presentes são trazidos ao MÊS BASE da simulação.
    const tCom = Math.max(0, comAbs - baseAbs);
    const vpAntecipado = c.valor / Math.pow(1 + d, tCom);
    const vpNoVencimento = (c.valor + correcaoPerdida) / Math.pow(1 + d, mesesAteVencimento);

    return {
      id: c.id,
      label: c.label,
      face: c.valor,
      comYear: c.year,
      comMonth: c.month,
      semYear: orig?.year ?? null,
      semMonth: orig?.month ?? null,
      mesesAteVencimento,
      mesesCorrecao,
      mesesAntes,
      correcaoPerdida,
      taxaDesconto: d,
      vpAntecipado,
      vpNoVencimento,
    };
  });

  const face = itens.reduce((s, i) => s + i.face, 0);
  if (face <= 0) return null;

  return {
    face,
    correcaoPerdida: itens.reduce((s, i) => s + i.correcaoPerdida, 0),
    vantagemVPNoMesBase: itens.reduce((s, i) => s + i.vpAntecipado - i.vpNoVencimento, 0),
    baseYear,
    baseMonth,
    baseLabel: MES_EXTENSO(baseYear, baseMonth),
    itens,
  };
}

export interface ResumoQuitacao {
  /** aporte mensal da premissa */
  aporteMensal: number;
  /** contratos em aberto considerados na simulação */
  contratosAbertos: number;
  /** quitação COM aporte */
  fimYear: number | null;
  fimMonth: number | null;
  fimLabel: string;
  /** quitação SEM aporte (a linha de base do cronograma contratado) */
  fimSemYear: number | null;
  fimSemMonth: number | null;
  fimSemLabel: string;
  /** meses de antecipação em relação ao cronograma */
  mesesAntes: number;
  /** meses simulados até a quitação com aporte */
  mesesAteFim: number;
  /** desembolso total sem aporte (barra de cima) */
  desembolsoSemAporte: number;
  /** desembolso total com aporte (barra de baixo) */
  desembolsoComAporte: number;
  /** diferença entre os dois desembolsos */
  jurosEvitados: number;
  /** aporte mensal × meses até a quitação */
  aporteTotal: number;
  /**
   * ECONOMIA LÍQUIDA ÷ aporte total NO PERÍODO INTEIRO (não é taxa ao ano).
   * O numerador é o mesmo número que aparece em destaque na tela e no PDF —
   * sem capitalização retida, economia líquida = juros evitados e nada muda.
   */
  retornoSobreAporte: number;
  escada: DegrauLiberacao[];
  /**
   * Correção da TR de que se abre mão ao resgatar os títulos antes do prazo.
   * NEGATIVO (é uma perda nominal). `null` quando não há título retido.
   */
  capitalizacaoNaoCorrigida: number | null;
  /** juros evitados + capitalização não corrigida */
  economiaLiquida: number | null;
  /**
   * Vantagem de receber o principal antes, em VALOR PRESENTE DO MÊS BASE da
   * simulação (`baseYear`/`baseMonth`) — NÃO do mês de quitação. A base é
   * parte da definição do número: trocá-la muda o valor.
   */
  vantagemVPNoMesBase: number | null;
  /** a frase que impede a leitura errada do sinal negativo */
  notaCapitalizacao: string | null;
}

const MES_EXTENSO = (y: number | null, m: number | null) =>
  y === null || m === null ? "—" : `${MONTHS_FULL[((m % 12) + 12) % 12]} de ${y}`;

/**
 * Monta o resumo da tela a partir dos DOIS resultados do motor.
 * Não recalcula parcela, saldo nem juros — só lê e soma o que o motor devolveu.
 */
export function resumoQuitacao(args: {
  /** cenário sem aporte (aporte mensal zero) */
  base: SimResult;
  /** cenário com o aporte da premissa */
  com: SimResult;
  aporteMensal: number;
  /** contratos e mês base — só necessários para a linha da capitalização/TR */
  contratos?: SimContrato[];
  parcelas?: SimParcela[];
  baseYear?: number;
  /** 0-indexed */
  baseMonth?: number;
}): ResumoQuitacao {
  const { base, com, aporteMensal } = args;

  const fimAbs = com.fimYear === null ? null : com.fimYear * 12 + (com.fimMonth ?? 0);
  const baseAbs = base.fimYear === null ? null : base.fimYear * 12 + (base.fimMonth ?? 0);
  const mesesAntes = fimAbs !== null && baseAbs !== null ? baseAbs - fimAbs : 0;
  const mesesAteFim = com.meses.length;

  const quitadas = com.quitacoes.filter((q) => q.quitadoYear !== null);
  let acumulado = 0;
  const escada: DegrauLiberacao[] = quitadas.map((q, i) => {
    acumulado += n(q.parcela);
    return {
      id: q.id,
      label: q.label,
      year: q.quitadoYear as number,
      month: q.quitadoMonth ?? 0,
      mesLabel: MES_EXTENSO(q.quitadoYear, q.quitadoMonth ?? 0),
      parcelaLiberada: n(q.parcela),
      acumuladoLiberado: acumulado,
      ultimo: i === quitadas.length - 1,
    };
  });

  const aporteTotal = aporteMensal * mesesAteFim;
  const jurosEvitados = base.totalPago - com.totalPago;

  const tr =
    args.contratos && args.baseYear !== undefined && args.baseMonth !== undefined
      ? capitalizacaoTR({
          com,
          sem: base,
          contratos: args.contratos,
          parcelas: args.parcelas,
          baseYear: args.baseYear,
          baseMonth: args.baseMonth,
        })
      : null;

  const capitalizacaoNaoCorrigida = tr ? -tr.correcaoPerdida : null;
  const economiaLiquida = tr ? jurosEvitados + capitalizacaoNaoCorrigida! : null;

  return {
    aporteMensal,
    contratosAbertos: com.quitacoes.length,
    fimYear: com.fimYear,
    fimMonth: com.fimMonth,
    fimLabel: MES_EXTENSO(com.fimYear, com.fimMonth),
    fimSemYear: base.fimYear,
    fimSemMonth: base.fimMonth,
    fimSemLabel: MES_EXTENSO(base.fimYear, base.fimMonth),
    mesesAntes,
    mesesAteFim,
    desembolsoSemAporte: base.totalPago,
    desembolsoComAporte: com.totalPago,
    jurosEvitados,
    aporteTotal,
    retornoSobreAporte: aporteTotal > 0 ? (economiaLiquida ?? jurosEvitados) / aporteTotal : 0,
    escada,
    capitalizacaoNaoCorrigida,
    economiaLiquida,
    vantagemVPNoMesBase: tr ? tr.vantagemVPNoMesBase : null,
    notaCapitalizacao: tr ? notaCapitalizacaoTR(tr) : null,
  };
}

/**
 * A frase que vai ao lado da linha negativa. O sinal engana: nominalmente se
 * abre mão da correção, mas em valor presente receber o principal antes vale
 * mais do que a TR projetada.
 */
export function notaCapitalizacaoTR(tr: CapitalizacaoTR): string {
  const meses = tr.itens
    .filter((i) => i.mesesAntes > 0)
    .map((i) => i.mesesAntes)
    .sort((a, b) => a - b);
  const trecho = meses.length ? `${listaMeses(meses)} meses antes` : "antes do prazo";
  return (
    `Nominalmente você abre mão de ${brlCap(tr.correcaoPerdida)} de correção. ` +
    `Em valor presente de ${tr.baseLabel.toLowerCase()}, quitar ainda sai ` +
    `${brlCap(tr.vantagemVPNoMesBase)} na frente: ` +
    `receber o principal inteiro ${trecho} vale mais que a TR projetada.`
  );
}

/**
 * Meses SEMPRE em algarismo — a frase mistura este trecho com outros números
 * do documento ("14 e 22 meses antes"), e extenso ao lado de algarismo na
 * mesma linha é o defeito que este helper existe para não repetir.
 */
function listaMeses(meses: number[]): string {
  const t = meses.map((m) => String(m));
  if (t.length === 1) return t[0]!;
  return `${t.slice(0, -1).join(", ")} e ${t.at(-1)}`;
}
