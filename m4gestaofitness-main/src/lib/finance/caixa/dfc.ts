import {
  GROUP_IDS, GRUPOS_DESPESA, ROW_IDS, SCHEMA, calcMonth, groupOf,
  type CustomRowRef, type DreGroup, type EntriesMap, type MonthSummary,
} from "../schema";
import type { Balde } from "../retratoDoMes";
import type { EstadoDaLinha } from "../dre/estadoDaLinha";

/**
 * A DFC DO MÊS — a demonstração de caixa pelo método direto, e a ponte pelo indireto.
 *
 * 🔴 ESTE MÓDULO NÃO CLASSIFICA NADA, como `retratoDoMes.ts`. Entra cada linha do extrato JÁ
 * com o balde (operação · grupo · financiamento · bolso, de `baldeDaLinha`) e com o `rowId` que
 * o motor de reconhecimento deu; aqui só se soma. A NATUREZA de caixa de uma linha é o grupo do
 * SCHEMA a que o `rowId` pertence (`groupOf`) — receita vira Recebimento, despesa vira Pagamento
 * pelo grupo, `caixa` vira Investimento ou Financiamento. Nada se digita (decisão A, 15/09/2026).
 *
 * ⭐ A identidade que este módulo garante, e que o teste congela:
 *
 *     variação do saldo = operacional − investimento − financiamento + grupo líquido
 *                       = retratoDoMes(linhas).caixa
 *
 * É o MESMO número que a Conciliação confere contra as pontas (`conferirMes`). Se a DFC e o
 * retrato divergissem, haveria dois «caixa do mês» no app, e cópia diverge (§2 do CLAUDE.md).
 *
 * 🔴 «EMPRESAS DO GRUPO» NÃO É NEUTRO DE VERDADE, e o mockup dizia que era. Lá, ida e volta
 * eram iguais (R$ 41.000 × R$ 41.000) e o bloco chamava-se «movimentos que não são entrada nem
 * saída». Medido em 13 meses de Rio das Pedras (`retratoDoMes.ts`), o líquido do grupo é o que
 * separa a «sobra» (R$ 425 mil) do caixa (R$ 99 mil): dinheiro que saiu da conta desta unidade
 * para outra empresa SAIU. A troca de bolso (CONTAMAX) é neutra porque as pontas somam
 * disponível + aplicado; o grupo não. Por isso o grupo aparece no bloco dos neutros (ida e
 * volta, como pedido) E o líquido dele entra na variação — nomeado, na ponte, como linha própria.
 *
 * ⚠️ §3 em cada número: linha sem destino entra no saldo em natureza nenhuma (é «não sei», e a
 *    tela diz); natureza sem linha é `null` («em branco»), nunca zero; Δ que não foi medido é
 *    `null`, nunca zero; a ponte só fecha quando as duas pernas existem.
 */

/** O que a DFC lê de cada linha do extrato — `LinhaDoExtrato` satisfaz sem conversão. */
export interface LinhaDeCaixa {
  /** ISO, YYYY-MM-DD. */
  data: string;
  /** Sempre positivo. A direção está em `entrou`. */
  valor: number;
  entrou: boolean;
  balde: Balde;
  /** O destino que o motor deu, quando deu. `null` = sem destino. */
  rowId: string | null;
  /** Os juros desta parcela, quando o cronograma alcançou (uma vez por cadastro no mês). */
  juros?: number;
}

/**
 * O grupo do SCHEMA a que um destino pertence: `rowId` pode ser linha do SCHEMA, id de GRUPO
 * (despesa/entrada extra grava o grupo — `destino.ts`) ou custom row (que sabe o próprio grupo).
 * `null` quando não há destino ou quando ninguém reconhece o id — e isso é «não sei», não «operação».
 */
export function grupoDoDestino(
  rowId: string | null | undefined,
  customRows: readonly Pick<CustomRowRef, "id" | "group_id">[] = [],
): DreGroup | null {
  const id = (rowId ?? "").trim();
  if (id === "") return null;
  if (ROW_IDS.has(id)) return groupOf(id) ?? null;
  if (GROUP_IDS.has(id)) return SCHEMA.find((g) => g.id === id) ?? null;
  const cr = customRows.find((c) => c.id === id);
  if (cr) return SCHEMA.find((g) => g.id === cr.group_id) ?? null;
  return null;
}

export interface LinhaDaDfc {
  id: string;
  nome: string;
  /** Soma na direção da linha. `null` = nenhuma linha do extrato com este destino («em branco»). */
  valor: number | null;
  /** Quantas linhas do extrato somaram aqui. */
  n: number;
  /** Quantas vieram na direção CONTRÁRIA (estorno numa saída; chargeback numa receita) — subtraídas. */
  contrarias: number;
  /** A linha é «Entradas/Saídas sem destino»: entra no saldo em natureza nenhuma. */
  semDestino?: boolean;
  /** Só na linha `da`, quando houver linha do extrato ali: D&A não movimenta caixa. */
  aviso?: string;
}

export interface BlocoDaDfc {
  linhas: LinhaDaDfc[];
  /** A soma do bloco (linhas sem destino incluídas). Zero quando não há linha nenhuma. */
  total: number;
  /** Alguma linha do bloco tem número (senão a tela imprime «—»). */
  temNumero: boolean;
}

export interface IdaEVolta {
  ida: number;
  volta: number;
  n: number;
}

/**
 * Linha do balde `grupo` que CHEGOU COM DESTINO — o cadastro (ou a contraparte) deu um `rowId`,
 * mas `baldeDaLinha` pôs a linha no grupo porque a contraparte é empresa do grupo. A DFC não
 * decide quem manda (balde ou destino — decisão pendente do Gustavo, 15/09/2026); ela CONTA e a
 * tela diz «N linhas do grupo com destino X (R$ Y) — contadas como grupo, não aqui». Medido em
 * Rio das Pedras, 24/08/2026: dois PIX de 49.862,81 para ACADEMIA ARICANDUVA com cadastro
 * `investimentos` — sem isto, o CAPEX ficava «em branco» em silêncio.
 */
export interface GrupoComDestino {
  rowId: string;
  nome: string;
  n: number;
  /** saiu desta conta com esse destino. */
  ida: number;
  /** entrou nesta conta com esse destino. */
  volta: number;
}

export interface Financiamento {
  /**
   * As parcelas MENOS os juros do cronograma, com piso em zero NO AGREGADO — a mesma conta de
   * `retratoDoMes(...).amortizacao`, para os dois módulos darem o mesmo principal. O piso era por
   * linha até 15/09/2026, e aí uma parcela com juros maiores que ela (5.000 com juros 8.079,03)
   * ao lado de outra normal (20.000 com juros 1.000) dava principal 19.000 aqui e 15.920,97 no
   * retrato, com `jurosNaoCabem = false` nos dois — R$ 3.079,03 de saída inventada nas faixas.
   * `comCronograma` conta as parcelas que o cadastro casou.
   */
  principal: { valor: number | null; n: number; comCronograma: number };
  amortizacaoExtra: { valor: number | null; n: number };
  /** Aportes de sócio (entradas) e distribuição (saídas) — uma linha só no SCHEMA (`aportes`). */
  aportes: { entradas: number; saidas: number; n: number };
  /** Dinheiro que ENTROU no balde financiamento: empréstimo tomado ou estorno de parcela. */
  entradas: { valor: number; n: number };
  /** Saída líquida do bloco: principal + extra + distribuição − aportes − entradas. */
  total: number;
}

export interface Ponte {
  /** `calcMonth` do mês, como Lançamentos lê. */
  resultado: number;
  da: number;
  aReceber: { mes: number | null; anterior: number | null; delta: number | null };
  /** Não existe livro de vencimentos: sempre `null` nesta leva («não medido»). */
  aPagar: null;
  /** resultado + D&A − Δ a receber + Δ a pagar — só quando os dois Δ existem. */
  operacionalPelaDre: number | null;
  operacionalPeloExtrato: number;
  /** extrato − DRE, só quando os dois existem. */
  diferenca: number | null;
  capex: number | null;
  principal: number | null;
  /** alguma parcela casou com o cronograma — só então o chip «cronograma» é verdade. */
  principalComCronograma: boolean;
  amortizacaoExtra: number | null;
  /** aportes − distribuição (positivo entra). */
  aportesLiq: number;
  financiamentoEntradas: number;
  /** volta − ida das empresas do grupo (positivo entra). */
  grupoLiq: number;
  variacaoCalculada: number;
}

export interface Dfc {
  recebimentos: BlocoDaDfc;
  pagamentos: BlocoDaDfc;
  /** recebimentos − pagamentos (linhas sem destino dentro — é teto, não medição). */
  operacional: number;
  investimento: { valor: number | null; n: number };
  financiamento: Financiamento;
  neutros: { bolso: IdaEVolta; grupo: IdaEVolta & { liquido: number; comDestino: GrupoComDestino[] } };
  /** operacional − investimento − financiamento + grupo líquido = `retratoDoMes(...).caixa`. */
  variacao: number;
  /** Linhas do balde operação cujo destino ninguém deu (ou ninguém reconhece). */
  semDestino: { n: number; entradas: number; saidas: number; destinoDesconhecido: number };
  /** A régua: quantas linhas do extrato têm destino (balde ≠ operação conta como destino). */
  total: number;
  comDestino: number;
  /** operacional − CAPEX − principal (antes de aportes e distribuição). UMA definição (15/09). */
  caixaGerado: number;
  /** 13º + férias, 1/12: salários/12 + (salários × 4/3)/12. `null` = Salários em branco. */
  reserva: number | null;
  /**
   * O cronograma disse mais juros do que as parcelas debitadas: o principal está no piso zero e,
   * só neste caso, as faixas (operacional − investimento − financiamento + grupo) NÃO somam a
   * variação — a diferença é o que o piso engoliu, e a tela avisa.
   */
  jurosNaoCabem: boolean;
  resumo: MonthSummary;
  ponte: Ponte;
}

export interface EntradaDaDfc {
  linhas: readonly LinhaDeCaixa[];
  /** custom rows JÁ filtradas pelo mês (`activeCustomRows`) — para resolver destino e para `calcMonth`. */
  customRows?: readonly CustomRowRef[];
  /** as entries do mês já combinadas (getEntries + cadastros + fixas), como Lançamentos lê. */
  entries: EntriesMap;
  /** 0 a 11. */
  month: number;
  /** Os três estados da linha Salários: `valor` calcula a reserva; `nao_tem` é reserva zero; `em_branco` é «não medida». */
  salarios: EstadoDaLinha;
  /** O que o mês vendeu e ainda não caiu (EVO por competência), e o mesmo do mês anterior. `null` = corrida incompleta. */
  aReceber: { mes: number | null; anterior: number | null };
}

const cent = (n: number) => Math.round(n * 100) / 100;

interface Acumulador {
  valor: number;
  n: number;
  contrarias: number;
}
const acc = (): Acumulador => ({ valor: 0, n: 0, contrarias: 0 });
/** soma na direção da linha: `aFavor` entra somando, contrária subtraindo. */
const somar = (a: Acumulador, valor: number, aFavor: boolean) => {
  a.n += 1;
  if (aFavor) a.valor += valor;
  else { a.valor -= valor; a.contrarias += 1; }
};
const linhaDe = (id: string, nome: string, a: Acumulador, extra: Partial<LinhaDaDfc> = {}): LinhaDaDfc => ({
  id, nome, valor: a.n === 0 ? null : cent(a.valor), n: a.n, contrarias: a.contrarias, ...extra,
});

/** O nome que a pessoa lê para um destino — linha, grupo ou custom row; o próprio id quando ninguém o conhece. */
export function nomeDoDestino(rowId: string, customRows: readonly Pick<CustomRowRef, "id" | "group_id" | "name">[] = []): string {
  for (const g of SCHEMA) for (const r of g.rows) if (r.id === rowId) return r.name;
  const g = SCHEMA.find((x) => x.id === rowId);
  if (g) return g.label.replace(/^\([–±+]\)\s*/, "");
  return customRows.find((c) => c.id === rowId)?.name ?? rowId;
}

export function dfcDoMes(e: EntradaDaDfc): Dfc {
  const customRows = e.customRows ?? [];
  const receita = SCHEMA.filter((g) => g.papel === "receita");

  const porReceita = new Map<string, Acumulador>();
  for (const g of receita) for (const r of g.rows) porReceita.set(r.id, acc());
  const receitaExtra = new Map<string, Acumulador>();
  const porGrupo = new Map<string, Acumulador>();
  for (const g of GRUPOS_DESPESA) porGrupo.set(g.id, acc());

  const semEntradas = acc();
  const semSaidas = acc();
  let destinoDesconhecido = 0;
  const investimento = acc();
  const principal = acc();
  let comCronograma = 0;
  let jurosDoMes = 0;
  const amortExtra = acc();
  const aportes = { entradas: 0, saidas: 0, n: 0 };
  const finEntradas = { valor: 0, n: 0 };
  const bolso: IdaEVolta = { ida: 0, volta: 0, n: 0 };
  const grupo: IdaEVolta = { ida: 0, volta: 0, n: 0 };
  const grupoComDestino = new Map<string, GrupoComDestino>();
  let comDestino = 0;

  for (const l of e.linhas) {
    if (l.balde === "bolso") {
      comDestino += 1;
      bolso.n += 1;
      if (l.entrou) bolso.volta += l.valor; else bolso.ida += l.valor;
      continue;
    }
    if (l.balde === "grupo") {
      comDestino += 1;
      grupo.n += 1;
      if (l.entrou) grupo.volta += l.valor; else grupo.ida += l.valor;
      // A linha veio com destino e o balde a pôs no grupo: contar, para a tela dizer — a DFC
      // não arbitra entre balde e destino (ver `GrupoComDestino`).
      const id = (l.rowId ?? "").trim();
      if (id !== "") {
        const g = grupoComDestino.get(id) ?? { rowId: id, nome: nomeDoDestino(id, customRows), n: 0, ida: 0, volta: 0 };
        g.n += 1;
        if (l.entrou) g.volta += l.valor; else g.ida += l.valor;
        grupoComDestino.set(id, g);
      }
      continue;
    }
    if (l.balde === "financiamento") {
      comDestino += 1;
      if (l.entrou) {
        finEntradas.valor += l.valor;
        finEntradas.n += 1;
        continue;
      }
      if (l.rowId === "amortizacao_extra") {
        somar(amortExtra, l.valor, true);
        continue;
      }
      // Parcela: os juros (só o cadastro sabe, uma vez por cadastro) são despesa financeira; o
      // resto abate dívida. Soma-se cru por linha; o piso em zero vai no AGREGADO, abaixo, como
      // em `retratoDoMes.amortizacao` — piso por linha dava um principal diferente do retrato.
      const juros = l.juros ?? 0;
      if (l.juros !== undefined) comCronograma += 1;
      jurosDoMes += juros;
      somar(principal, l.valor - juros, true);
      continue;
    }

    // balde operação: a natureza vem do destino
    const g = grupoDoDestino(l.rowId, customRows);
    const id = (l.rowId ?? "").trim();
    if (!g) {
      if (id !== "") destinoDesconhecido += 1;
      somar(l.entrou ? semEntradas : semSaidas, l.valor, true);
      continue;
    }
    if (g.papel === "receita") {
      comDestino += 1;
      const a = porReceita.get(id) ?? (receitaExtra.get(g.id) ?? (() => { const x = acc(); receitaExtra.set(g.id, x); return x; })());
      somar(a, l.valor, l.entrou);
      continue;
    }
    if (g.papel === "caixa") {
      if (id === "investimentos") { comDestino += 1; somar(investimento, l.valor, !l.entrou); continue; }
      if (id === "aportes") {
        comDestino += 1;
        aportes.n += 1;
        if (l.entrou) aportes.entradas += l.valor; else aportes.saidas += l.valor;
        continue;
      }
      if (id === "principal" || id === "amortizacao_extra") {
        // `baldeDaLinha` já teria posto no balde financiamento; se chegou aqui, o balde discorda
        // do destino — conta como desconhecido para a tela avisar, não some em silêncio.
        destinoDesconhecido += 1;
        somar(l.entrou ? semEntradas : semSaidas, l.valor, true);
        continue;
      }
      // o grupo `caixa` como destino de extra não é natureza de caixa (D7: não aceita extra)
      destinoDesconhecido += 1;
      somar(l.entrou ? semEntradas : semSaidas, l.valor, true);
      continue;
    }
    comDestino += 1;
    somar(porGrupo.get(g.id) ?? (() => { const x = acc(); porGrupo.set(g.id, x); return x; })(), l.valor, !l.entrou);
  }

  // ── Recebimentos ──────────────────────────────────────────────────────────
  const recLinhas: LinhaDaDfc[] = [];
  for (const g of receita) {
    for (const r of g.rows) recLinhas.push(linhaDe(r.id, r.name, porReceita.get(r.id)!));
    const ex = receitaExtra.get(g.id);
    if (ex) recLinhas.push(linhaDe(`__g_${g.id}`, `Entradas extras — ${g.label}`, ex));
  }
  if (semEntradas.n > 0) recLinhas.push(linhaDe("__sem_destino_entradas", "Entradas sem destino", semEntradas, { semDestino: true }));
  const recTotal = cent(recLinhas.reduce((s, l) => s + (l.valor ?? 0), 0));

  // ── Pagamentos ────────────────────────────────────────────────────────────
  // os juros do cronograma entram em `financeiro` (só ele é despesa; o resto da parcela é principal)
  const fin = porGrupo.get("financeiro");
  if (fin && jurosDoMes > 0) { fin.valor += jurosDoMes; fin.n += comCronograma; }
  const pagLinhas: LinhaDaDfc[] = [];
  for (const g of GRUPOS_DESPESA) {
    const a = porGrupo.get(g.id)!;
    // D&A nunca é caixa: some quando não há linha; com linha, aparece com aviso — alguém deu
    // destino de depreciação a dinheiro que saiu, e a tela tem de dizer.
    if (g.papel === "da" && a.n === 0) continue;
    pagLinhas.push(linhaDe(g.id, g.label.replace(/^\([–±]\)\s*/, ""), a, g.papel === "da"
      ? { aviso: "D&A não movimenta caixa — esta linha do extrato está com destino errado" }
      : {}));
  }
  if (semSaidas.n > 0) pagLinhas.push(linhaDe("__sem_destino_saidas", "Saídas sem destino", semSaidas, { semDestino: true }));
  const pagTotal = cent(pagLinhas.reduce((s, l) => s + (l.valor ?? 0), 0));

  const operacional = cent(recTotal - pagTotal);

  // ── Investimento e financiamento ─────────────────────────────────────────
  const inv = { valor: investimento.n === 0 ? null : cent(investimento.valor), n: investimento.n };
  // 🔴 Piso em zero no AGREGADO (parcelas − juros), a mesma conta de `retratoDoMes.amortizacao`:
  //    `jurosNaoCabem` é verdade exatamente quando o piso engoliu alguma coisa, e só então as
  //    faixas deixam de somar a variação. Piso por linha e bandeira agregada quebravam a
  //    identidade sem avisar (medido: A 5.000/8.079,03 + B 20.000/1.000 → R$ 3.079,03 a mais).
  const jurosNaoCabem = principal.n > 0 && cent(principal.valor) < 0;
  const principalV = principal.n === 0 ? null : Math.max(0, cent(principal.valor));
  const extraV = amortExtra.n === 0 ? null : cent(amortExtra.valor);
  const finTotal = cent((principalV ?? 0) + (extraV ?? 0) + aportes.saidas - aportes.entradas - finEntradas.valor);
  const financiamento: Financiamento = {
    principal: { valor: principalV, n: principal.n, comCronograma },
    amortizacaoExtra: { valor: extraV, n: amortExtra.n },
    aportes: { entradas: cent(aportes.entradas), saidas: cent(aportes.saidas), n: aportes.n },
    entradas: { valor: cent(finEntradas.valor), n: finEntradas.n },
    total: finTotal,
  };

  const grupoLiq = cent(grupo.volta - grupo.ida);
  // 🔴 A variação sai dos BALDES, não das faixas: é `retratoDoMes(linhas).caixa`, o número que a
  //    Conciliação confere contra as pontas. As faixas somam o mesmo valor — exceto quando o
  //    cronograma diz mais juros do que as parcelas debitadas (`jurosNaoCabem`, agregado, acima),
  //    e aí o piso em zero do principal esconde a diferença; a variação continua sendo a do
  //    extrato, e a tela avisa. O teste congela as duas coisas: a identidade quando cabe, a
  //    bandeira quando não cabe.
  const liq = (b: Balde) => e.linhas.reduce((s, l) => (l.balde === b ? s + (l.entrou ? l.valor : -l.valor) : s), 0);
  const variacao = cent(liq("operacao") + liq("financiamento") + liq("grupo"));
  const caixaGerado = cent(operacional - (inv.valor ?? 0) - (principalV ?? 0));

  // ── Reserva de 13º e férias ──────────────────────────────────────────────
  const salarios = e.entries["salarios"] || 0;
  const reserva = e.salarios === "em_branco" ? null
    : e.salarios === "nao_tem" ? 0
    : cent(salarios / 12 + (salarios * 4 / 3) / 12);

  // ── A ponte ───────────────────────────────────────────────────────────────
  const resumo = calcMonth(e.entries, e.month, [...customRows]);
  const delta = e.aReceber.mes === null || e.aReceber.anterior === null
    ? null : cent(e.aReceber.mes - e.aReceber.anterior);
  const aPagar = null;
  const operacionalPelaDre = delta === null || aPagar === null ? null : cent(resumo.resultado + resumo.da - delta + aPagar);
  const ponte: Ponte = {
    resultado: cent(resumo.resultado),
    da: cent(resumo.da),
    aReceber: { mes: e.aReceber.mes, anterior: e.aReceber.anterior, delta },
    aPagar,
    operacionalPelaDre,
    operacionalPeloExtrato: operacional,
    diferenca: operacionalPelaDre === null ? null : cent(operacional - operacionalPelaDre),
    capex: inv.valor,
    principal: principalV,
    principalComCronograma: comCronograma > 0,
    amortizacaoExtra: extraV,
    aportesLiq: cent(aportes.entradas - aportes.saidas),
    financiamentoEntradas: cent(finEntradas.valor),
    grupoLiq,
    variacaoCalculada: variacao,
  };

  return {
    recebimentos: { linhas: recLinhas, total: recTotal, temNumero: recLinhas.some((l) => l.valor !== null) },
    pagamentos: { linhas: pagLinhas, total: pagTotal, temNumero: pagLinhas.some((l) => l.valor !== null) },
    operacional,
    investimento: inv,
    financiamento,
    neutros: {
      bolso: { ida: cent(bolso.ida), volta: cent(bolso.volta), n: bolso.n },
      grupo: {
        ida: cent(grupo.ida), volta: cent(grupo.volta), n: grupo.n, liquido: grupoLiq,
        comDestino: [...grupoComDestino.values()].map((g) => ({ ...g, ida: cent(g.ida), volta: cent(g.volta) })),
      },
    },
    variacao,
    semDestino: { n: semEntradas.n + semSaidas.n, entradas: cent(semEntradas.valor), saidas: cent(semSaidas.valor), destinoDesconhecido },
    total: e.linhas.length,
    comDestino,
    caixaGerado,
    reserva,
    jurosNaoCabem,
    resumo,
    ponte,
  };
}

/** A última `data` entre as linhas do extrato do mês — «Extrato até DD/MM». `null` sem linha. */
export function extratoAte(linhas: readonly Pick<LinhaDeCaixa, "data">[]): string | null {
  let ate: string | null = null;
  for (const l of linhas) if (ate === null || l.data > ate) ate = l.data;
  return ate;
}
