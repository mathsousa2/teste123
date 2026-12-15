// Conjunto FECHADO de ferramentas do assistente de IA do M4 Contas (v1).
//
// PRINCÍPIO: o modelo NÃO calcula nada. Ele só escolhe a ferramenta e os
// argumentos. Todo número aqui sai do MESMO código que desenha as telas
// (`calcMonth`, `combineEntries`, `extrasByRowForMonth`, `simularAmortizacao`,
// `loadResumoDivida`).
//
// SEGURANÇA: tudo roda com a sessão do usuário (RLS). Nada de service_role.
//
// MÊS: internamente 0-indexed (janeiro = 0). Na fronteira das ferramentas o
// modelo fala mês de calendário (1..12) — a conversão é explícita via
// `mesHumanoParaIndex`.
import { calcMonth, activeCustomRows, MONTHS_FULL, SCHEMA, GRUPOS_DESPESA, type CustomRowRef, type EntriesMap } from "../schema";
import { combineEntries, extrasByRowForMonth, extrasByGroupForMonth, effectiveMonthlyValue, installmentIndex, KIND_LABEL, type ExtraKind } from "../combine";
import { proximosDaSimulacao } from "./proximosSim";
import {
  simularAmortizacao, aporteParaPrazo, sensibilidadeDePrazo, PRAZOS_SENSIBILIDADE,
  efeitoDosAportes, ESTRATEGIA, ESTRATEGIA_PADRAO, ordemOuPadrao, fraseCriterio,
  reinvestirOuPadrao, escolherEstrategiaPadrao, frasePremissas,
  capitalizacaoAntecipada, fraseCapitalizacaoAntecipada,

  type OrdemAtaque, type ModoSim, type AlvoPrazo, type EmpateDePrazo,

} from "../amortizacaoSim";
import { pontasDoTrade, fraseAlternativaDoTrade, type TradeDePrazo } from "../pontasDoTrade";
import { baseDaProjecao, avisoBaseFragil, SEM_BASE_FECHADA } from "../baseFechada";
import { mediaRecorrente, avulsosForaDaMedia, ressalvaForaDaMedia, type EntradaExtraDoMes } from "../recorrencia";
import { descreverOrcamento } from "../planoOrcamento";
import { montarMatriz, contratosDoMes, agruparPorContrato } from "../planoMatriz";
import { PORQUE_ESSA_ORDEM, AVISO_PROJECAO } from "../planoAmortizacaoTexto";
import { loadExtras, type Sb } from "../extras.server";
import { loadContratosAtivos, loadResumoDivida, loadSimData, type ResumoDivida } from "../financiamentos.server";
import { custoEntrada } from "../custoEntrada";
import {
  labelMes, mesHumanoParaIndex, norm, parecidos, resolveAlvo, resolveUnidade, type UnitRef,
} from "./nomes";
import { conferirDivida, conferirResumoMes, conferirPago, type Invariante } from "./invariantes";
import { percentualDeJuroPago, percentualDoCompromisso } from "../pago";
import {
  TEXTO_CRITERIOS,
  CRITERIOS_TEXTO,
  CRITERIO_PADRAO_SISTEMA,
  TENDENCIA_CONVERGENCIA,
} from "../criteriosTexto";
import { acharVerbete, termosDoGlossario, textoDeRecusa, type CampoDoVerbete } from "../glossario";
import { brlChat } from "./valorChat";
import { paraDinheiro, erroDeValor } from "./dinheiro";
import { somarParticipacoes } from "../participacoes";


export type PapelIA = "admin" | "manager" | "socio_investidor" | "viewer" | null;

export interface Ctx {
  supabase: Sb;
  userId: string;
  /** unidade selecionada na tela (null = rede) */
  unitId: string | null;
  year: number;
  /** 0-indexed */
  month: number;
  /** papel do usuário no Finance — define quais ferramentas ele pode executar */
  papel: PapelIA;
  /** vocabulário aprendido (termo normalizado -> id de alvo), da tabela `finance_ia_sinonimos` */
  sinonimos?: Record<string, string>;
}

export class ToolError extends Error {
  /**
   * true quando o erro é, na verdade, uma PERGUNTA DE VOLTA: falta um
   * parâmetro que a pessoa pode informar. A resposta então é só a pergunta,
   * sem prefixo de fracasso. Marcado na origem — nunca adivinhado por regex.
   */
  faltaParametro: boolean;
  constructor(msg: string, opts?: { faltaParametro?: boolean }) {
    super(msg);
    this.faltaParametro = opts?.faltaParametro === true;
  }
}
/** O texto do usuário não bateu com nenhuma linha do DRE. Vira vocabulário a mapear. */
export class AlvoNaoEncontradoError extends ToolError {
  constructor(public termo: string, msg: string) { super(msg); }
}
/** Ferramenta fora do acesso do usuário. Nunca revela o dado nem qual papel teria acesso. */
export class ToolDeniedError extends ToolError {}

/** Bloco 1 da resposta: o número pedido, sozinho e em destaque. */
export interface Destaque {
  /** o que o número é ("Folha & Pessoal") */
  rotulo: string;
  /** já formatado */
  valor: string;
  /** unidade + período */
  periodo: string;
  /** uma linha de apoio ("21,0% do faturamento") */
  apoio?: string;
}

export interface ToolOutput {
  /** frase-resumo determinística (não vem do modelo) */
  titulo: string;
  /** BLOCO 1 — o número pedido, isolado */
  destaque?: Destaque;
  /**
   * tabelinha de prova (BLOCO 3). `grupo` quebra a tabela em blocos com título
   * próprio; o grupo "Detalhe" nasce fechado. `apenasComparativo` só aparece
   * quando duas simulações são mostradas lado a lado.
   */
  linhas: { rotulo: string; valor: string; bruto?: number; grupo?: string; apenasComparativo?: boolean }[];
  /** a partir de quantas linhas a tela colapsa o resto atrás de "Ver as outras N linhas" */
  colapsarApos?: number;
  /** BLOCO 4 — o que falta / o que é estimativa. Sempre no rodapé, nunca na abertura. */
  ressalvas?: string[];
  /** BLOCO 5 — próximos passos DERIVADOS desta resposta (mesmo mês, mesma unidade). Máx. 2. */
  proximos?: string[];
  /** dados crus para o modelo redigir */
  dados: unknown;
  /**
   * Resposta JÁ ESCRITA, palavra por palavra. Quando presente, o modelo NÃO
   * redige nada: explicação sobre o motor não pode ser gerada, senão inventa
   * com cara de verdade.
   */
  textoFixo?: string;
  /**
   * Frase DETERMINÍSTICA que é anexada à leitura depois da higienização. O
   * modelo não redige esta parte (é dinheiro): usada, por exemplo, para a
   * alternativa "gastar menos" da simulação. Sem conflito, não existe.
   */
  leituraFixa?: string;

  /** para onde ir na interface */
  link?: { label: string; to: string; search?: Record<string, unknown> };
  /** conferência de consistência quebrada — quando presente, NÃO devolver número */
  invariante?: Invariante | null;
  /** "como cheguei nisso": de onde veio o número */
  procedencia?: {
    unidade: string;
    periodo: string;
    fonte: string;
    lancamentos?: number | null;
  };
}

// Apresentação do chat: a partir de R$ 100 mil o centavo sai (é o que corta o
// número na largura do painel). Nada fora do chat usa esta formatação.
const brl = brlChat;
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/* --------- sugestões derivadas (bloco 5) --------- */

/** Escopo em texto para montar sugestões que não perdem a unidade da conversa. */
const escopoTxt = (u: { id: string | null; nome: string }) => (u.id ? ` na ${u.nome}` : " na rede");

/** Mês anterior a (ano, m0). */
const mesAnteriorDe = (ano: number, m0: number) =>
  m0 === 0 ? { ano: ano - 1, mes: 11 } : { ano, mes: m0 - 1 };

/**
 * Filtra por permissão e limita a 2. Sem candidato permitido, devolve nada —
 * melhor nenhuma sugestão do que uma genérica.
 */
function sugerir(papel: PapelIA, cand: { q: string; tool: string }[]): string[] {
  return cand.filter((c) => podeUsarFerramenta(papel, c.tool)).map((c) => c.q).slice(0, 2);
}


/* ------------------------ defesa contra injeção ------------------------ */

/**
 * Texto livre gravado por usuários (label de extra, nome de contrato, notes)
 * entra no prompt do redator. Removemos quebras de linha e caracteres de
 * controle (que permitiriam "fechar" o bloco de dados e escrever instruções) e
 * truncamos. O conteúdo continua sendo tratado como DADO pelo prompt.
 */
export function limparTextoDeUsuario(v: unknown, max = 120): string {
  const t = String(v ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/* --------------------------- gate de permissão --------------------------- */

const RANK: Record<Exclude<PapelIA, null>, number> = {
  viewer: 1, socio_investidor: 2, manager: 3, admin: 4,
};
const rank = (p: PapelIA) => (p ? RANK[p] : 0);

/** Papel MÍNIMO exigido por ferramenta. */
export const TOOL_MIN_ROLE: Record<string, Exclude<PapelIA, null>> = {
  resumoDoMes: "viewer",
  linhaDoMes: "viewer",
  serieHistorica: "viewer",
  compararMeses: "socio_investidor",
  listarExtrasDoMes: "socio_investidor",
  posicaoDivida: "socio_investidor",
  pagoAteAqui: "viewer",
  explicarCriterios: "viewer",
  explicarTermo: "viewer",
  compararUnidades: "manager",
  simularAmortizacao: "socio_investidor",
  planoDeAmortizacao: "socio_investidor",
  listarContratos: "manager",
  maioresVariacoes: "socio_investidor",
  maioresDespesas: "socio_investidor",
  detalharGrupo: "socio_investidor",
  buscarLancamento: "socio_investidor",
  completudeDoMes: "viewer",
  // Onda 3 — financiamento
  detalharContrato: "socio_investidor",
  cronogramaParcelas: "socio_investidor",
  historicoAmortizacoes: "socio_investidor",
  custoDaDivida: "socio_investidor",
  // Onda 4 — cadastros, projeção e operação
  listarDespesasFixas: "socio_investidor",
  listarInvestimentos: "socio_investidor",
  projecaoSimples: "socio_investidor",
  fechamentoDoMes: "viewer",
  participacaoSocio: "viewer",
  statusIntegracaoEvo: "manager",
};

export function podeUsarFerramenta(papel: PapelIA, nome: string): boolean {
  const min = TOOL_MIN_ROLE[nome];
  if (!min) return false;
  return rank(papel) >= RANK[min];
}

/** Papéis que só leem a própria unidade — o argumento `unidade` é ignorado. */
export function unidadeTravada(papel: PapelIA): boolean {
  return papel === "viewer" || papel === "socio_investidor";
}


/** Vocabulário aprendido pelo uso: termos que admins mapearam para linhas. */
export async function carregarSinonimos(sb: Sb): Promise<Record<string, string>> {
  const { data, error } = await sb.from("finance_ia_sinonimos").select("termo, alvo_id");
  if (error) return {};
  const out: Record<string, string> = {};
  for (const r of data ?? []) out[norm(String(r.termo))] = String(r.alvo_id);
  return out;
}

/* ------------------------------- helpers ------------------------------- */

/**
 * As unidades que o Orion pode ler para esta pessoa: as unidades dos clientes que ela ADMINISTRA
 * (rpc `m4_meus_clientes_admin` — não o papel global `admin`, que via a rede de todos os clientes)
 * mais as unidades ligadas a ela em `user_units`. Erro da consulta de permissão nunca vale como
 * permissão: vira erro da ferramenta.
 */
async function unidades(ctx: Ctx): Promise<UnitRef[]> {
  return (await unidadesComCobertura(ctx)).permitidas;
}

/** Como `unidades`, e diz se a pessoa enxerga TODAS as unidades cadastradas (condição da «Rede»). */
async function unidadesComCobertura(ctx: Ctx): Promise<{ permitidas: UnitRef[]; todas: boolean }> {
  const { data: all, error } = await ctx.supabase.from("units").select("id, name, sort_order").order("sort_order");
  if (error) throw new ToolError(error.message);
  const list = (all ?? []).map((u) => ({ id: u.id, name: u.name }));
  const allowed = new Set<string>();

  const rpc = ctx.supabase.rpc.bind(ctx.supabase) as unknown as (
    fn: string,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const { data: clientes, error: cErr } = await rpc("m4_meus_clientes_admin");
  if (cErr) throw new ToolError("não consegui conferir os clientes que você administra");
  // Só lista conta: qualquer outra resposta é «nenhum cliente», nunca «todos».
  const meus = Array.isArray(clientes) ? clientes.map(String) : [];
  if (meus.length) {
    const { unidadesDosClientes } = await import("@/lib/m4/acessoCliente.server");
    try {
      for (const c of (await unidadesDosClientes(meus)).codigos) allowed.add(c);
    } catch (e) {
      throw new ToolError(e instanceof Error ? e.message : "não consegui ler as unidades");
    }
  }

  const { data: uu, error: uErr } = await ctx.supabase.from("user_units").select("unit_id").eq("user_id", ctx.userId);
  if (uErr) throw new ToolError(uErr.message);
  for (const r of uu ?? []) allowed.add(r.unit_id);
  const permitidas = list.filter((u) => allowed.has(u.id));
  return { permitidas, todas: permitidas.length === list.length };
}

/**
 * Resolve o argumento `unidade` (texto livre, ou vazio = unidade da tela).
 * Para `viewer` e `socio_investidor` o argumento é IGNORADO: vale sempre a
 * unidade do usuário, e "Rede"/consolidado nunca é permitido.
 */
async function resolverUnidade(ctx: Ctx, texto?: string | null): Promise<{ id: string | null; nome: string }> {
  const { permitidas: units, todas } = await unidadesComCobertura(ctx);

  if (unidadeTravada(ctx.papel)) {
    const u = units.find((x) => x.id === ctx.unitId) ?? units[0];
    if (!u) throw new ToolError("não tenho acesso a nenhuma unidade com o seu usuário");
    return { id: u.id, nome: u.name };
  }

  if (!texto || !texto.trim()) {
    if (!ctx.unitId) {
      // «Rede» lê sem filtro de unidade: só para quem enxerga TODAS — senão juntaria unidades de
      // outro cliente. Quem enxerga parte escolhe a unidade.
      if (!todas) throw new ToolError("escolha uma unidade — a rede inteira inclui unidades a que você não tem acesso");
      return { id: null, nome: "Rede (todas as unidades)" };
    }
    const u = units.find((x) => x.id === ctx.unitId);
    if (!u) throw new ToolError("não tenho acesso a essa unidade");
    return { id: u.id, nome: u.name };
  }
  const r = resolveUnidade(texto, units);
  if (!r.ok) {
    if (r.ambiguo) throw new ToolError(`unidade ambígua: ${r.candidatos.join(", ")}`);
    throw new ToolError("não tenho acesso a essa unidade");
  }
  if (r.valor.id === null && !todas) {
    throw new ToolError("escolha uma unidade — a rede inteira inclui unidades a que você não tem acesso");
  }
  return r.valor;
}


async function customRowsDe(ctx: Ctx, unitId: string | null): Promise<CustomRowRef[]> {
  let q = ctx.supabase
    .from("custom_rows")
    .select("id, unit_id, group_id, name, source_extra_id, anchor_row_id, active_until_year, active_until_month");
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) throw new ToolError(error.message);
  return (data ?? []) as unknown as CustomRowRef[];
}

async function entriesDoMes(ctx: Ctx, unitId: string | null, year: number, m0: number): Promise<EntriesMap> {
  let q = ctx.supabase
    .from("monthly_entries")
    .select("row_id, value")
    .eq("year", year)
    .eq("month", m0);
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) throw new ToolError(error.message);
  const map: EntriesMap = {};
  for (const r of data ?? []) map[r.row_id] = (map[r.row_id] || 0) + Number(r.value);
  return map;
}

/** Estado combinado do mês — exatamente como a tela de Lançamentos monta. */
async function mesCombinado(ctx: Ctx, unitId: string | null, year: number, m0: number) {
  const [direct, extras, customRows] = await Promise.all([
    entriesDoMes(ctx, unitId, year, m0),
    loadExtras(ctx.supabase, unitId),
    customRowsDe(ctx, unitId),
  ]);
  const ex = extrasByRowForMonth(extras, year, m0, unitId);
  const combined = combineEntries(direct, ex.totals, ex.fixed);
  const ativas = activeCustomRows(customRows, year, m0);
  const resumo = calcMonth(combined, m0, ativas);
  return { combined, resumo, customRows: ativas };
}

/**
 * Na visão Rede as `custom_rows` de unidades diferentes podem ter o MESMO nome.
 * Elas continuam somando no DRE (calcMonth recebe a lista inteira), mas para
 * resolver o alvo tratamos nomes iguais como UMA linha só — senão o assistente
 * devolvia "linha ambígua" espúria em nível de rede.
 */
function agruparCustomRowsPorNome(customRows: CustomRowRef[]) {
  const porNome = new Map<string, { ref: CustomRowRef; ids: string[] }>();
  for (const cr of customRows) {
    const k = norm(cr.name);
    const atual = porNome.get(k);
    if (atual) atual.ids.push(cr.id);
    else porNome.set(k, { ref: cr, ids: [cr.id] });
  }
  return {
    unicas: [...porNome.values()].map((v) => v.ref),
    idsDe: (id: string) => [...porNome.values()].find((v) => v.ids.includes(id))?.ids ?? [id],
  };
}

function valorDoAlvo(
  alvoTexto: string,
  combined: EntriesMap,
  resumo: ReturnType<typeof calcMonth>,
  customRows: CustomRowRef[],
  sinonimos: Record<string, string> = {},
): { nome: string; valor: number; ehPercentual: boolean; grupoId?: string } {
  const grp = agruparCustomRowsPorNome(customRows);
  const r = resolveAlvo(alvoTexto, grp.unicas, sinonimos);
  if (!r.ok) {
    if (r.ambiguo) throw new ToolError(`linha ambígua: ${r.candidatos.join(", ")}`);
    const sug = r.candidatos.length ? r.candidatos : parecidos(alvoTexto, grp.unicas);
    throw new AlvoNaoEncontradoError(
      alvoTexto,
      sug.length
        ? `não encontrei "${alvoTexto}" no DRE. Você quis dizer: ${sug.join(", ")}?`
        : `não encontrei "${alvoTexto}" no DRE. Os grupos disponíveis são: ${SCHEMA.map((g) => g.label).join(", ")}`,
    );
  }
  const a = r.valor;
  if (a.tipo === "kpi") {
    const v = (resumo as unknown as Record<string, number>)[a.id] ?? 0;
    return { nome: a.nome, valor: v, ehPercentual: a.id === "margem" };
  }
  if (a.tipo === "grupo") {
    return { nome: a.nome, valor: resumo.byGroup[a.id] ?? 0, ehPercentual: false, grupoId: a.id };
  }
  const ids = grp.idsDe(a.id);
  const valor = ids.reduce((s, id) => s + (combined[id] ?? 0), 0);
  return { nome: a.nome, valor, ehPercentual: false };
}

/* --------------------------- composição de grupo --------------------------- */

export interface ComposicaoGrupo {
  grupo: string;
  total: number;
  percentualDoFaturamento: number | null;
  linhas: { linha: string; valor: number; percentualDoGrupo: number | null; avulso?: boolean }[];
  avulsos: { subtotal: number; quantidade: number; itens: { nome: string; valor: number }[] } | null;
}

/**
 * Do que um grupo do DRE é feito: cada linha com valor, a participação dentro
 * do grupo e — o que antes sumia no total — os lançamentos avulsos NOMEADOS
 * (os que vivem na chave sintética `__g_<grupo>`).
 * Vale para qualquer grupo; não existe caminho especial para folha.
 */
async function composicaoDoGrupo(
  ctx: Ctx,
  unitId: string | null,
  grupoId: string,
  ano: number,
  m0: number,
  combined: EntriesMap,
  resumo: ReturnType<typeof calcMonth>,
  customRows: CustomRowRef[],
): Promise<ComposicaoGrupo> {
  const g = SCHEMA.find((x) => x.id === grupoId)!;
  const total = resumo.byGroup[grupoId] ?? 0;

  const extras = await loadExtras(ctx.supabase, unitId);
  const porGrupo = extrasByGroupForMonth(extras, ano, m0, unitId);
  const avulsosItens = (porGrupo[grupoId] ?? [])
    .map((e) => ({ nome: limparTextoDeUsuario(e.label, 80), valor: effectiveMonthlyValue(e, ano, m0) }))
    .filter((i) => i.valor !== 0)
    .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
  const subtotalAvulsos = combined[`__g_${grupoId}`] ?? 0;

  const linhas = linhasDoMes(combined, m0, customRows)
    .filter((l) => l.grupoId === grupoId && l.valor !== 0)
    .map((l) => {
      const avulso = l.chave === `__g_${grupoId}`;
      // linha `entrada` (rendimentos, aportes) reduz o grupo: entra na composição com o sinal que tem na soma
      const valor = l.entrada ? -l.valor : l.valor;
      return {
        linha: avulso
          ? (avulsosItens.length === 1 ? avulsosItens[0]!.nome : "Avulsos do grupo")
          : l.nome,
        valor,
        percentualDoGrupo: total !== 0 ? (valor / Math.abs(total)) * 100 : null,
        ...(avulso ? { avulso: true } : {}),
      };
    })
    .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));

  return {
    grupo: g?.label ?? grupoId,
    total,
    percentualDoFaturamento: resumo.receitaBruta > 0 ? (total / resumo.receitaBruta) * 100 : null,
    linhas,
    avulsos: avulsosItens.length
      ? { subtotal: subtotalAvulsos, quantidade: avulsosItens.length, itens: avulsosItens }
      : null,
  };
}

/** Linhas de prova de uma composição: as 3 maiores primeiro, resto colapsado na tela. */
function linhasDaComposicao(c: ComposicaoGrupo) {
  return [
    ...c.linhas.map((l) => ({
      rotulo: l.linha,
      valor: `${brl(l.valor)}${l.percentualDoGrupo !== null ? ` · ${pct(l.percentualDoGrupo)}` : ""}`,
      bruto: l.valor,
    })),
    ...(c.avulsos && c.avulsos.quantidade > 1
      ? c.avulsos.itens.map((i) => ({ rotulo: `— ${i.nome}`, valor: brl(i.valor), bruto: i.valor }))
      : []),
    { rotulo: `Total de ${c.grupo}`, valor: brl(c.total), bruto: c.total },
  ];
}



const linkLancamentos = (unitId: string | null, year: number, m0: number) => ({
  label: `Ver em Lançamentos (${labelMes(year, m0)})`,
  to: "/contas/lancamentos",
  search: { unit: unitId ?? "ALL", year, month: m0 },
});

/**
 * Completude do mês: quantos lançamentos existem naquele mês/unidade contra o
 * mês mais completo da mesma unidade. Serve só para o Orion avisar que o mês
 * ainda não está fechado — nunca altera número nenhum.
 * Não se aplica a financiamento (contratos já conferidos).
 */
async function completudeDoMes(
  ctx: Ctx, unitId: string | null, year: number, m0: number,
): Promise<{ lancamentos: number; melhorMes: string | null; melhorLancamentos: number; incompleto: boolean; aviso: string | null }> {
  let q = ctx.supabase.from("monthly_entries").select("year, month, value");
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) return { lancamentos: 0, melhorMes: null, melhorLancamentos: 0, incompleto: false, aviso: null };
  const cont = new Map<string, number>();
  for (const r of data ?? []) {
    if (Number(r.value) === 0) continue;
    const k = `${r.year}-${r.month}`;
    cont.set(k, (cont.get(k) ?? 0) + 1);
  }
  const atual = cont.get(`${year}-${m0}`) ?? 0;
  let melhorK: string | null = null;
  let melhor = 0;
  for (const [k, v] of cont) if (v > melhor) { melhor = v; melhorK = k; }
  const melhorMes = melhorK
    ? labelMes(Number(melhorK.split("-")[0]), Number(melhorK.split("-")[1]))
    : null;
  const incompleto = melhor > 0 && atual < melhor * 0.5;
  return {
    lancamentos: atual,
    melhorMes,
    melhorLancamentos: melhor,
    incompleto,
    aviso: incompleto
      ? `Atenção: ${labelMes(year, m0)} tem ${atual} lançamento(s), contra ${melhor} de ${melhorMes} — esse mês não está fechado e o número está incompleto.`
      : null,
  };
}

/* ------------------------- contexto comparativo ------------------------- */

/** Os `n` meses que terminam em (year, m0), do mais antigo ao atual. */
function mesesAte(year: number, m0: number, n: number) {
  const out: { year: number; month: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = year * 12 + m0 - i;
    out.push({ year: Math.floor(t / 12), month: ((t % 12) + 12) % 12 });
  }
  return out;
}

/** Janela de meses já combinada (uma consulta só para todo o período). */
async function janelaMeses(ctx: Ctx, unitId: string | null, year: number, m0: number, n: number) {
  const pares = mesesAte(year, m0, n);
  const anos = [...new Set(pares.map((p) => p.year))];
  let q = ctx.supabase.from("monthly_entries").select("year, month, row_id, value").in("year", anos);
  if (unitId) q = q.eq("unit_id", unitId);
  const [{ data: rows, error }, extras, customRows] = await Promise.all([
    q,
    loadExtras(ctx.supabase, unitId),
    customRowsDe(ctx, unitId),
  ]);
  if (error) throw new ToolError(error.message);
  const porMes = new Map<string, EntriesMap>();
  for (const r of rows ?? []) {
    const k = `${r.year}-${r.month}`;
    const m = porMes.get(k) ?? {};
    m[r.row_id] = (m[r.row_id] || 0) + Number(r.value);
    porMes.set(k, m);
  }
  return pares.map((p) => {
    const direct = porMes.get(`${p.year}-${p.month}`) ?? {};
    const ex = extrasByRowForMonth(extras, p.year, p.month, unitId);
    const combined = combineEntries(direct, ex.totals, ex.fixed);
    return {
      ...p,
      combined,
      resumo: calcMonth(combined, p.month, activeCustomRows(customRows, p.year, p.month)),
      customRows: activeCustomRows(customRows, p.year, p.month),
      temDados: Object.values(direct).some((v) => Number(v) !== 0),
      // Entradas extras do mês — a projeção precisa separar recorrente de avulso.
      entradas: ex.items.filter((e) => e.kind === "entrada").map((e): EntradaExtraDoMes => ({
        id: String(e.id), label: e.label, valor: effectiveMonthlyValue(e, p.year, p.month),
        start_year: e.start_year, start_month: e.start_month,
        end_year: e.end_year, end_month: e.end_month,
        installments_total: e.installments_total ?? null,
      })),
    };
  });
}

export interface Comparativo {
  mesAnterior: { mes: string; valor: number; variacaoPercentual: number | null; semDados: boolean } | null;
  media: { mesesConsiderados: number; valor: number; desvioPercentual: number | null } | null;
  foraDaCurva: boolean;
}

/** Comparação pronta (calculada AQUI, nunca pelo modelo). Último item = mês atual. */
function comparativoDe(hist: { mes: string; valor: number; temDados: boolean }[]): Comparativo {
  const atual = hist[hist.length - 1];
  const anterior = hist[hist.length - 2] ?? null;
  if (!atual) return { mesAnterior: null, media: null, foraDaCurva: false };
  const base = hist.slice(0, -1).filter((h) => h.temDados);
  const media = base.length ? base.reduce((s, h) => s + h.valor, 0) / base.length : null;
  // Mês sem lançamento nenhum não é "R$ 0,00": é mês não preenchido. Comparar
  // com ele sugeriria que a despesa não existiu.
  const variacao = anterior && anterior.temDados && anterior.valor !== 0
    ? ((atual.valor - anterior.valor) / Math.abs(anterior.valor)) * 100
    : null;
  const desvio = media !== null && media !== 0 ? ((atual.valor - media) / Math.abs(media)) * 100 : null;
  return {
    mesAnterior: anterior
      ? { mes: anterior.mes, valor: anterior.valor, variacaoPercentual: variacao, semDados: !anterior.temDados }
      : null,
    media: media !== null ? { mesesConsiderados: base.length, valor: media, desvioPercentual: desvio } : null,
    foraDaCurva: desvio !== null && Math.abs(desvio) > 15,
  };
}


/* ------------------------------ ferramentas ------------------------------ */

export async function resumoDoMes(ctx: Ctx, args: { unidade?: string | null; ano: number; mes: number }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const janela = await janelaMeses(ctx, u.id, args.ano, m0, 7);
  const atual = janela[janela.length - 1]!;
  const resumo = atual.resumo;
  const comp = await completudeDoMes(ctx, u.id, args.ano, m0);
  const serieDe = (pick: (r: typeof resumo) => number) =>
    janela.map((j) => ({ mes: labelMes(j.year, j.month), valor: pick(j.resumo), temDados: j.temDados }));
  const ant = mesAnteriorDe(args.ano, m0);
  return {
    titulo: `${u.nome} — ${labelMes(args.ano, m0)}`,
    destaque: {
      rotulo: "Resultado líquido",
      valor: brl(resumo.resultado),
      periodo: `${u.nome} · ${labelMes(args.ano, m0)}`,
      // D4: a margem é sobre a receita LÍQUIDA — o apoio diz sobre o que ela foi calculada
      apoio: `margem de ${pct(resumo.margem)} sobre ${brl(resumo.receitaLiquida)} de receita líquida`,
    },
    ressalvas: comp.aviso ? [comp.aviso] : [],
    proximos: sugerir(ctx.papel, [
      { q: `quais foram as maiores despesas de ${MES_HUMANO(m0)} de ${args.ano}${escopoTxt(u)}?`, tool: "maioresDespesas" },
      { q: `o que mudou de ${MES_HUMANO(ant.mes)} para ${MES_HUMANO(m0)}${escopoTxt(u)}?`, tool: "maioresVariacoes" },
    ]),
    linhas: [

      { rotulo: "Faturamento", valor: brl(resumo.receitaBruta), bruto: resumo.receitaBruta },
      { rotulo: "Despesa total", valor: brl(resumo.despesaTotal), bruto: resumo.despesaTotal },
      { rotulo: "Resultado líquido", valor: brl(resumo.resultado), bruto: resumo.resultado },
      { rotulo: "Margem", valor: pct(resumo.margem), bruto: resumo.margem },
    ],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      faturamento: resumo.receitaBruta, despesaTotal: resumo.despesaTotal,
      // a escada por natureza (no lugar de despesaOperacional/saidaCaixa/amortizacaoExtraordinaria, que morreram)
      deducoes: resumo.deducoes, receitaLiquida: resumo.receitaLiquida,
      custosVariaveis: resumo.variaveis, margemContribuicao: resumo.margemContribuicao,
      custosFixos: resumo.fixos, ebitda: resumo.ebitda,
      depreciacaoAmortizacao: resumo.da, ebit: resumo.ebit,
      resultadoFinanceiro: resumo.financeiro, resultadoLiquido: resumo.resultado,
      margemPercentual: resumo.margem, pontoEquilibrio: resumo.pontoEquilibrio,
      abaixoDaLinha: resumo.abaixoDaLinha,
      comparativo: {
        faturamento: comparativoDe(serieDe((r) => r.receitaBruta)),
        despesaTotal: comparativoDe(serieDe((r) => r.despesaTotal)),
        resultadoLiquido: comparativoDe(serieDe((r) => r.resultado)),
      },
      completude: comp,
    },
    link: linkLancamentos(u.id, args.ano, m0),
    invariante: conferirResumoMes(resumo, labelMes(args.ano, m0)),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Lançamentos do mês + extras (mesmo cálculo da tela)",
      lancamentos: comp.lancamentos,
    },
  };
}

export async function linhaDoMes(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; alvo: string },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const janela = await janelaMeses(ctx, u.id, args.ano, m0, 7);
  const atual = janela[janela.length - 1]!;
  const v = valorDoAlvo(args.alvo, atual.combined, atual.resumo, atual.customRows, ctx.sinonimos);
  const fmt = v.ehPercentual ? pct(v.valor) : brl(v.valor);
  const pctReceita = atual.resumo.receitaBruta > 0 && !v.ehPercentual ? (v.valor / atual.resumo.receitaBruta) * 100 : null;
  const hist = janela.map((j) => ({
    mes: labelMes(j.year, j.month),
    valor: valorDoAlvo(args.alvo, j.combined, j.resumo, j.customRows, ctx.sinonimos).valor,
    temDados: j.temDados,
  }));
  const comp = comparativoDe(hist);
  const compl = await completudeDoMes(ctx, u.id, args.ano, m0);
  // Pergunta sobre GRUPO devolve também a composição — o total sozinho nunca
  // responde "do que isso é feito?".
  const composicao = v.grupoId
    ? await composicaoDoGrupo(ctx, u.id, v.grupoId, args.ano, m0, atual.combined, atual.resumo, atual.customRows)
    : null;
  const linhasComp = composicao ? linhasDaComposicao(composicao).slice(0, -1) : [];
  const antL = mesAnteriorDe(args.ano, m0);
  return {
    titulo: `${v.nome} — ${u.nome} — ${labelMes(args.ano, m0)}`,
    ...(composicao ? { colapsarApos: 4 } : {}),
    destaque: {
      rotulo: v.nome,
      valor: fmt,
      periodo: `${u.nome} · ${labelMes(args.ano, m0)}`,
      ...(pctReceita !== null ? { apoio: `${pct(pctReceita)} do faturamento` } : {}),
    },
    ressalvas: compl.aviso ? [compl.aviso] : [],
    proximos: sugerir(ctx.papel, [
      { q: `quanto foi ${v.nome} em ${MES_HUMANO(antL.mes)} de ${antL.ano}${escopoTxt(u)}?`, tool: "linhaDoMes" },
      { q: `como ficou o resultado de ${MES_HUMANO(m0)} de ${args.ano}${escopoTxt(u)}?`, tool: "resumoDoMes" },
    ]),
    // A tabela NÃO repete o destaque: entra composição, mês anterior e média.
    linhas: [

      ...linhasComp,
      ...(comp.mesAnterior && !comp.mesAnterior.semDados
        ? [{
            rotulo: comp.mesAnterior.mes,
            valor: v.ehPercentual ? pct(comp.mesAnterior.valor) : brl(comp.mesAnterior.valor),
            bruto: comp.mesAnterior.valor,
          }]
        : []),
      ...(comp.media
        ? [{
            rotulo: `Média dos ${comp.media.mesesConsiderados} meses anteriores`,
            valor: v.ehPercentual ? pct(comp.media.valor) : brl(comp.media.valor),
            bruto: comp.media.valor,
          }]
        : []),
    ],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      linha: v.nome, valor: v.valor, percentualDoFaturamento: pctReceita,
      faturamentoDoMes: atual.resumo.receitaBruta,
      ...(composicao ? { composicao } : {}),
      comparativo: comp,
      completude: compl,
    },
    link: linkLancamentos(u.id, args.ano, m0),
    invariante: conferirResumoMes(atual.resumo, labelMes(args.ano, m0)),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: `${composicao ? "Grupo" : "Linha"} "${v.nome}" do DRE (lançamentos + extras)`,
      lancamentos: compl.lancamentos,
    },
  };
}



export async function compararMeses(
  ctx: Ctx,
  args: { unidade?: string | null; alvo: string; anoA: number; mesA: number; anoB: number; mesB: number },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const a0 = mesHumanoParaIndex(args.mesA);
  const b0 = mesHumanoParaIndex(args.mesB);
  const [A, B] = await Promise.all([
    mesCombinado(ctx, u.id, args.anoA, a0),
    mesCombinado(ctx, u.id, args.anoB, b0),
  ]);
  const va = valorDoAlvo(args.alvo, A.combined, A.resumo, A.customRows, ctx.sinonimos);
  const vb = valorDoAlvo(args.alvo, B.combined, B.resumo, B.customRows, ctx.sinonimos);
  const dif = va.valor - vb.valor;
  const difPct = vb.valor !== 0 ? (dif / Math.abs(vb.valor)) * 100 : null;
  const f = (x: number) => (va.ehPercentual ? pct(x) : brl(x));
  const [compA, compB] = await Promise.all([
    completudeDoMes(ctx, u.id, args.anoA, a0),
    completudeDoMes(ctx, u.id, args.anoB, b0),
  ]);
  return {
    titulo: `${va.nome} — ${labelMes(args.anoA, a0)} vs ${labelMes(args.anoB, b0)} (${u.nome})`,
    destaque: {
      rotulo: `${va.nome} — diferença`,
      valor: f(dif),
      periodo: `${u.nome} · ${labelMes(args.anoA, a0)} vs ${labelMes(args.anoB, b0)}`,
      ...(difPct !== null ? { apoio: `${pct(difPct)} em relação a ${labelMes(args.anoB, b0)}` } : {}),
    },
    ressalvas: [compA.aviso, compB.aviso].filter(Boolean) as string[],
    proximos: sugerir(ctx.papel, [
      { q: `como ficou o resultado de ${MES_HUMANO(a0)} de ${args.anoA}${escopoTxt(u)}?`, tool: "resumoDoMes" },
      { q: `quais foram as maiores despesas de ${MES_HUMANO(a0)} de ${args.anoA}${escopoTxt(u)}?`, tool: "maioresDespesas" },
    ]),
    linhas: [

      { rotulo: labelMes(args.anoA, a0), valor: f(va.valor), bruto: va.valor },
      { rotulo: labelMes(args.anoB, b0), valor: f(vb.valor), bruto: vb.valor },
      { rotulo: "Diferença", valor: f(dif), bruto: dif },
      ...(difPct !== null ? [{ rotulo: "Variação", valor: pct(difPct), bruto: difPct }] : []),
    ],
    dados: {
      unidade: u.nome, linha: va.nome,
      periodoA: labelMes(args.anoA, a0), valorA: va.valor,
      periodoB: labelMes(args.anoB, b0), valorB: vb.valor,
      diferenca: dif, variacaoPercentual: difPct,
      completudeA: compA, completudeB: compB,
    },
    link: linkLancamentos(u.id, args.anoA, a0),
    invariante: conferirResumoMes(A.resumo, labelMes(args.anoA, a0)) ?? conferirResumoMes(B.resumo, labelMes(args.anoB, b0)),
    procedencia: {
      unidade: u.nome,
      periodo: `${labelMes(args.anoA, a0)} vs ${labelMes(args.anoB, b0)}`,
      fonte: `Linha "${va.nome}" do DRE nos dois meses`,
      lancamentos: compA.lancamentos + compB.lancamentos,
    },
  };
}

export async function compararUnidades(
  ctx: Ctx,
  args: { alvo: string; ano: number; mes: number; unidades?: string[] | null },
): Promise<ToolOutput> {
  const todas = await unidades(ctx);
  const alvoUnits = args.unidades?.length
    ? await Promise.all(args.unidades.map((t) => resolverUnidade(ctx, t)))
    : todas.map((u) => ({ id: u.id, nome: u.name }));
  const lista = alvoUnits.filter((u) => u.id);
  if (!lista.length) throw new ToolError("não tenho acesso a essas unidades");
  const m0 = mesHumanoParaIndex(args.mes);

  const res = await Promise.all(
    lista.map(async (u) => {
      const { combined, resumo, customRows } = await mesCombinado(ctx, u.id, args.ano, m0);
      const v = valorDoAlvo(args.alvo, combined, resumo, customRows, ctx.sinonimos);
      const comp = await completudeDoMes(ctx, u.id, args.ano, m0);
      return { unidade: u.nome, nome: v.nome, valor: v.valor, ehPercentual: v.ehPercentual, completude: comp };
    }),
  );
  const total = res.reduce((s, r) => s + r.valor, 0);
  const ehPct = res[0]?.ehPercentual ?? false;
  const f = (x: number) => (ehPct ? pct(x) : brl(x));
  const lider = [...res].sort((a, b) => b.valor - a.valor)[0] ?? null;
  return {
    titulo: `${res[0]?.nome ?? args.alvo} por unidade — ${labelMes(args.ano, m0)}`,
    destaque: {
      rotulo: `${res[0]?.nome ?? args.alvo} — total das unidades`,
      valor: ehPct ? "—" : brl(total),
      periodo: labelMes(args.ano, m0),
      ...(lider ? { apoio: `maior: ${lider.unidade} com ${f(lider.valor)}` } : {}),
    },
    ressalvas: res.map((r) => r.completude.aviso).filter(Boolean) as string[],
    proximos: sugerir(ctx.papel, [
      ...(lider ? [{ q: `como ficou o resultado de ${MES_HUMANO(m0)} de ${args.ano} na ${lider.unidade}?`, tool: "resumoDoMes" }] : []),
      { q: `quais foram as maiores despesas de ${MES_HUMANO(m0)} de ${args.ano}?`, tool: "maioresDespesas" },
    ]),
    linhas: [

      ...res.map((r) => ({ rotulo: r.unidade, valor: f(r.valor), bruto: r.valor })),
      ...(ehPct ? [] : [{ rotulo: "Total", valor: brl(total), bruto: total }]),
    ],
    dados: {
      linha: res[0]?.nome ?? args.alvo, mes: MONTHS_FULL[m0], ano: args.ano,
      porUnidade: res, total: ehPct ? null : total,
      avisosCompletude: res.map((r) => r.completude.aviso).filter(Boolean),
    },
    link: { label: "Ver na Análise", to: "/contas/analise", search: { year: args.ano, month: m0 } },
    procedencia: {
      unidade: lista.map((u) => u.nome).join(", "),
      periodo: labelMes(args.ano, m0),
      fonte: "DRE de cada unidade (lançamentos + extras)",
      lancamentos: res.reduce((s2, r) => s2 + r.completude.lancamentos, 0),
    },
  };
}

export async function serieHistorica(
  ctx: Ctx,
  args: { unidade?: string | null; alvo: string; ano: number },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const [extras, customRows] = await Promise.all([
    loadExtras(ctx.supabase, u.id),
    customRowsDe(ctx, u.id),
  ]);
  let q = ctx.supabase.from("monthly_entries").select("month, row_id, value").eq("year", args.ano);
  if (u.id) q = q.eq("unit_id", u.id);
  const { data: rows, error } = await q;
  if (error) throw new ToolError(error.message);
  const byMonth: Record<number, EntriesMap> = {};
  for (const r of rows ?? []) {
    (byMonth[r.month] ??= {})[r.row_id] = (byMonth[r.month]?.[r.row_id] || 0) + Number(r.value);
  }

  const serie: { mes: string; valor: number }[] = [];
  let nome = args.alvo;
  let ehPct = false;
  for (let m = 0; m < 12; m++) {
    const ex = extrasByRowForMonth(extras, args.ano, m, u.id);
    const combined = combineEntries(byMonth[m] ?? {}, ex.totals, ex.fixed);
    const ativas = activeCustomRows(customRows, args.ano, m);
    const resumo = calcMonth(combined, m, ativas);
    const v = valorDoAlvo(args.alvo, combined, resumo, ativas, ctx.sinonimos);
    nome = v.nome;
    ehPct = v.ehPercentual;
    serie.push({ mes: MONTHS_FULL[m]!, valor: v.valor });
  }
  const f = (x: number) => (ehPct ? pct(x) : brl(x));
  const comValor = serie.filter((s) => s.valor !== 0);
  const media = comValor.length ? comValor.reduce((s, x) => s + x.valor, 0) / comValor.length : 0;
  const topo = [...comValor].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor))[0] ?? null;
  const topoIdx = topo ? serie.findIndex((s) => s.mes === topo.mes) : -1;
  return {
    titulo: `${nome} — ${u.nome} — ${args.ano}`,
    destaque: {
      rotulo: `${nome} — média mensal`,
      valor: f(media),
      periodo: `${u.nome} · ${args.ano}`,
      apoio: `${comValor.length} ${comValor.length === 1 ? "mês" : "meses"} com valor lançado`,
    },
    ressalvas: comValor.length < 12 ? [`${12 - comValor.length} mês(es) de ${args.ano} sem valor lançado nessa linha.`] : [],
    proximos: sugerir(ctx.papel, [
      ...(topoIdx >= 0 ? [{ q: `quanto foi ${nome} em ${MES_HUMANO(topoIdx)} de ${args.ano}${escopoTxt(u)}?`, tool: "linhaDoMes" }] : []),
      ...(topoIdx >= 0 ? [{ q: `como ficou o resultado de ${MES_HUMANO(topoIdx)} de ${args.ano}${escopoTxt(u)}?`, tool: "resumoDoMes" }] : []),
    ]),
    linhas: [

      ...serie.map((s) => ({ rotulo: s.mes, valor: f(s.valor), bruto: s.valor })),
      { rotulo: "Média (meses com valor)", valor: f(media), bruto: media },
    ],
    dados: { unidade: u.nome, ano: args.ano, linha: nome, serie, media },
    link: { label: "Ver na Análise", to: "/contas/analise", search: { year: args.ano } },
    procedencia: {
      unidade: u.nome, periodo: String(args.ano),
      fonte: `Linha "${nome}" nos 12 meses do ano`,
      lancamentos: (rows ?? []).length,
    },
  };
}

/**
 * Confere, contrato a contrato, o saldo devedor registrado contra a soma dos
 * saldos das parcelas em aberto. Contrato sem cronograma é ignorado (não há o
 * que conferir), nunca marcado como inconsistente.
 */
async function invarianteDaDivida(
  ctx: Ctx,
  contratos: { id: string; label: string; saldo_devedor: number }[],
): Promise<Invariante | null> {
  if (!contratos.length) return null;
  const { data, error } = await ctx.supabase
    .from("financiamento_parcelas")
    .select("financiamento_id, saldo_atual")
    .in("financiamento_id", contratos.map((c) => c.id))
    .eq("status", "a_pagar")
    .limit(20000);
  if (error) return null;
  const soma = new Map<string, number>();
  for (const p of data ?? []) {
    soma.set(p.financiamento_id, (soma.get(p.financiamento_id) ?? 0) + (Number(p.saldo_atual) || 0));
  }
  return conferirDivida(
    contratos
      .filter((c) => soma.has(c.id))
      .map((c) => ({
        label: limparTextoDeUsuario(c.label, 60),
        saldoDeclarado: Number(c.saldo_devedor) || 0,
        somaParcelasAbertas: soma.get(c.id) ?? 0,
      })),
  );
}

export async function posicaoDivida(ctx: Ctx, args: { unidade?: string | null }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const [r, contratos] = await Promise.all([
    loadResumoDivida(ctx.supabase, u.id, ctx.year, ctx.month),
    loadContratosAtivos(ctx.supabase, u.id).catch(() => []),
  ]);
  const ressalvaPresuncao = frasePresuncao(r, { rotulo: "o saldo devedor", valor: r.saldoSemPresuncao });
  return {
    titulo: `Posição da dívida — ${u.nome}`,
    destaque: {
      rotulo: "Saldo devedor",
      valor: brl(r.saldoTotal),
      periodo: `${u.nome} · ${labelMes(ctx.year, ctx.month)}`,
      apoio: `${r.contratos} contrato(s) ativo(s) · custo médio de ${pct(r.custoMedioAm)} a.m.`,
    },
    proximos: sugerir(ctx.papel, [
      { q: `quais são os contratos ativos${escopoTxt(u)}?`, tool: "listarContratos" },
      { q: "quando eu quito as dívidas amortizando 80 mil por mês?", tool: "simularAmortizacao" },
    ]),
    linhas: [
      { rotulo: "Contratos ativos", valor: String(r.contratos), bruto: r.contratos },

      { rotulo: "A pagar até o fim", valor: brl(r.aPagarTotal), bruto: r.aPagarTotal },
      { rotulo: "Juros futuros embutidos", valor: brl(r.jurosFuturos), bruto: r.jurosFuturos },
      { rotulo: "Custo médio ponderado a.m.", valor: pct(r.custoMedioAm), bruto: r.custoMedioAm },
      { rotulo: "Crédito total liberado", valor: brl(r.creditoLiberado), bruto: r.creditoLiberado },
      { rotulo: "Custo de entrada somado (IOF, TAC e taxas)", valor: brl(r.custoEntradaTotal), bruto: r.custoEntradaTotal },
      { rotulo: "Próxima quitação", valor: r.proximaQuitacao ?? "—" },
      ...(r.capitalizacaoRetida > 0
        ? [{ rotulo: "Capitalização retida", valor: brl(r.capitalizacaoRetida), bruto: r.capitalizacaoRetida }]
        : []),
    ],
    // A capitalização retida NÃO é economia nem abatimento do saldo: é dinheiro do
    // dono preso na operação, que volta quando o contrato liquida.
    ressalvas: [
      // Presunção de leitura declarada: número estimado nunca sai como fato do banco.
      ...(ressalvaPresuncao ? [ressalvaPresuncao] : []),
      ...(r.capitalizacaoRetida > 0
        ? [`${brl(r.capitalizacaoRetida)} de capitalização retida voltam na liquidação — a dívida líquida é menor que o saldo.`]
        : []),
    ],
    dados: { unidade: u.nome, ...r, proximaQuitacao: limparTextoDeUsuario(r.proximaQuitacao ?? "", 80) || null },
    link: { label: "Ver contratos", to: "/contas/cadastros", search: { fin: "1" } },
    invariante: await invarianteDaDivida(ctx, contratos),
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Contratos e cronograma de parcelas em aberto",
      lancamentos: contratos.length,
    },
  };
}

/** Data ISO -> DD/MM/AAAA (para as ressalvas). */
function dataBr(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : "—";
}

/**
 * A frase que DECLARA a presunção — obrigatória sempre que um número entregue
 * ao sócio-investidor embute parcelas presumidas pagas. Sem ela, estimativa
 * circula com cara de fato do banco. Devolve null quando não há presunção:
 * nesse caso nenhuma frase a mais entra na resposta.
 */
export function frasePresuncao(
  r: Pick<ResumoDivida, "presumidasQtd" | "presumidasValor" | "presumidaUltimoVencimento">,
  semPresuncao: { rotulo: string; valor: number },
): string | null {
  const q = r.presumidasQtd;
  if (!q) return null;
  return (
    `Estimativa de leitura: ${q} ${q === 1 ? "parcela venceu" : "parcelas venceram"} depois da posição do banco ` +
    `e ${q === 1 ? "está presumida paga" : "estão presumidas pagas"}, porque os contratos estão em débito automático ` +
    `(${brl(r.presumidasValor)} até ${dataBr(r.presumidaUltimoVencimento)}). ` +
    `Sem a presunção, ${semPresuncao.rotulo} seria ${brl(semPresuncao.valor)}.`
  );
}

/**
 * O LADO PAGO: quanto já saiu do caixa nas parcelas vencidas e pagas.
 * Não é o mesmo que `historicoAmortizacoes` — lá é dinheiro extra colocado para
 * comprar parcela futura; aqui é a parcela paga no vencimento.
 */
export async function pagoAteAqui(ctx: Ctx, args: { unidade?: string | null }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const r = await loadResumoDivida(ctx.supabase, u.id, ctx.year, ctx.month);
  const pctJuro = percentualDeJuroPago(r);
  const pctComp = percentualDoCompromisso(r, r.aPagarTotal);
  const ressalvaPresuncao = frasePresuncao(r, { rotulo: "o total já pago", valor: r.pagoTotal - r.presumidasValor });

  return {
    titulo: `Já pago dos financiamentos — ${u.nome}`,
    destaque: {
      rotulo: "Total já pago",
      valor: brl(r.pagoTotal),
      periodo: `${u.nome} · ${r.parcelasPagas} parcela(s) paga(s)`,
      apoio: `${brl(r.pagoPrincipal)} de principal e ${brl(r.pagoJuros)} de juros — ${pct(pctJuro)} de tudo que saiu do caixa foi juro`,
    },
    proximos: sugerir(ctx.papel, [
      { q: `qual a posição da dívida${escopoTxt(u)}?`, tool: "posicaoDivida" },
      { q: `quanto já foi amortizado antecipadamente${escopoTxt(u)}?`, tool: "historicoAmortizacoes" },
    ]),
    linhas: [
      { rotulo: "Principal pago", valor: brl(r.pagoPrincipal), bruto: r.pagoPrincipal },
      { rotulo: "Juros pagos", valor: brl(r.pagoJuros), bruto: r.pagoJuros },
      ...(r.pagoMora > 0 ? [{ rotulo: "Encargos de mora pagos", valor: brl(r.pagoMora), bruto: r.pagoMora }] : []),
      { rotulo: "Total debitado", valor: brl(r.pagoTotal), bruto: r.pagoTotal },
      { rotulo: "Parcelas pagas", valor: String(r.parcelasPagas), bruto: r.parcelasPagas },
      { rotulo: "Quanto do compromisso já foi pago", valor: pct(pctComp), bruto: pctComp },
      { rotulo: "Ainda a pagar", valor: brl(r.aPagarTotal), bruto: r.aPagarTotal },
      { rotulo: "Saldo devedor", valor: brl(r.saldoTotal), bruto: r.saldoTotal },
    ],
    ressalvas: [
      // Comportamento ATUAL: parcela vencida depois da posição e até hoje entra
      // como presumida paga já na leitura (débito automático), até 90 dias
      // após a posição — sem esperar o PDF novo do banco.
      `Posição do documento do banco em ${dataBr(r.posicaoEm)} — parcelas vencidas depois dela e até hoje são presumidas pagas (débito automático), até 90 dias após a posição.`,
      ...(ressalvaPresuncao ? [ressalvaPresuncao] : []),
      "Parcela comprada por amortização antecipada não entra aqui: o dinheiro dela está no histórico de amortizações, contá-la duas vezes inflaria o total pago.",
    ],
    dados: {
      unidade: u.nome,
      pagoPrincipal: r.pagoPrincipal, pagoJuros: r.pagoJuros, pagoMora: r.pagoMora,
      pagoTotal: r.pagoTotal, parcelasPagas: r.parcelasPagas,
      percentualDeJuroPago: pctJuro, percentualDoCompromissoPago: pctComp,
      aPagarTotal: r.aPagarTotal, saldoTotal: r.saldoTotal,
      jaAmortizadoAntecipadamente: r.jaAmortizado,
      posicaoEm: r.posicaoEm,
    },
    link: { label: "Ver dívida", to: "/contas/divida" },
    invariante: conferirPago(r),
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Parcelas com status pago no cronograma dos contratos (inclui contratos já quitados)",
      lancamentos: r.parcelasPagas,
    },
  };
}

/**
 * Explicação do MÉTODO. Texto fixo — nada aqui é gerado pelo modelo.
 *
 * O destaque é o que é VERDADEIRO POR CONSTRUÇÃO (o critério padrão do
 * simulador). Empate entre os quatro NÃO é afirmado aqui: esta ferramenta não
 * simula, então a convergência entra na leitura como tendência do mecanismo.
 */
export async function explicarCriterios(ctx: Ctx): Promise<ToolOutput> {
  return {
    titulo: "Como o motor escolhe o que amortizar",
    destaque: {
      rotulo: "Critério padrão do sistema",
      valor: CRITERIO_PADRAO_SISTEMA.nome,
      periodo: "Vale quando você não pede outro objetivo",
      apoio: CRITERIO_PADRAO_SISTEMA.regra,
    },
    // Leitura curta: a conclusão já está no destaque, aqui fica só a tendência.
    textoFixo: TENDENCIA_CONVERGENCIA,
    ressalvas: [
      `Regra do simulador: ${CRITERIO_PADRAO_SISTEMA.regra}`,
      "Explicação de método: nenhum saldo, contrato ou parcela sua foi consultado.",
    ],
    proximos: sugerir(ctx.papel, [
      { q: "quando eu quito as dívidas amortizando 80 mil por mês?", tool: "simularAmortizacao" },
      { q: "qual o plano de amortização deste mês?", tool: "planoDeAmortizacao" },
    ]),
    linhas: CRITERIOS_TEXTO.map((c) => ({ rotulo: c.nome, valor: c.persegue })),
    dados: { criterios: TEXTO_CRITERIOS, padrao: CRITERIO_PADRAO_SISTEMA, tendencia: TENDENCIA_CONVERGENCIA },
    procedencia: {
      unidade: "—", periodo: "—",
      fonte: "Regras do simulador de amortização (texto fixo do sistema)",
      lancamentos: 0,
    },
  };
}

/* ------------------------------ glossário ------------------------------ */

// Português tem gênero: "uma parcela" (feminino) e "um contrato" (masculino).
// Só 1 e 2 flexionam, mas a lista inteira fica separada para não haver dúvida
// na hora de escolher.
const POR_EXTENSO_F = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
const POR_EXTENSO_M = ["nenhum", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
const extensoF = (n: number) => (n >= 0 && n < POR_EXTENSO_F.length ? POR_EXTENSO_F[n]! : String(n));
const extensoM = (n: number) => (n >= 0 && n < POR_EXTENSO_M.length ? POR_EXTENSO_M[n]! : String(n));

/**
 * O NÚMERO junto do verbete, quando o termo é um campo real do sistema.
 * Sai do escopo de quem perguntou (RLS + papel), como qualquer outra
 * ferramenta. Devolve `null` quando o termo é só conceito.
 */
async function numeroDoVerbete(
  ctx: Ctx,
  campo: CampoDoVerbete,
  u: { id: string | null; nome: string },
): Promise<{ destaque: Destaque; frase: string; linhas: ToolOutput["linhas"]; dados: unknown } | null> {
  if (campo === "mora") {
    const contratos = await contratosDaUnidade(ctx, u.id);
    if (!contratos.length) return null;
    const { data, error } = await ctx.supabase
      .from("financiamento_parcelas")
      .select("financiamento_id, nro, encargos_moratorios")
      .in("financiamento_id", contratos.map((c) => c.id))
      .gt("encargos_moratorios", 0)
      .limit(20000);
    if (error) throw new ToolError(error.message);

    const porContrato = new Map<string, { nome: string; valor: number; parcelas: number }>();
    let total = 0;
    let parcelas = 0;
    for (const p of data ?? []) {
      const v = Number(p.encargos_moratorios) || 0;
      if (v <= 0) continue;
      const c = contratos.find((x) => x.id === p.financiamento_id);
      const nome = limparTextoDeUsuario((c?.label && String(c.label).trim()) || c?.nro_contrato || "Contrato", 60);
      const at = porContrato.get(p.financiamento_id) ?? { nome, valor: 0, parcelas: 0 };
      at.valor += v; at.parcelas += 1;
      porContrato.set(p.financiamento_id, at);
      total += v; parcelas += 1;
    }
    const itens = [...porContrato.values()].sort((a, b) => b.valor - a.valor);
    const semMora = contratos.length - itens.length;
    // Concordância: contrato é masculino ("um", "dois"), parcela é feminino
    // ("uma", "duas"); e um único outro contrato pede singular.
    const restante =
      semMora === 0 ? "" :
      semMora === 1 ? " No outro contrato, zero." :
      ` Nos outros ${extensoM(semMora)} contratos, zero.`;
    const frase = itens.length === 0
      ? contratos.length === 1
        ? "No seu único contrato não há mora nenhuma."
        : `Nos seus ${extensoM(contratos.length)} contratos não há mora nenhuma.`
      : `Você tem mora em ${extensoF(parcelas)} parcela${parcelas === 1 ? "" : "s"}, no ${itens.map((i) => i.nome).join(" e no ")}.` +
        restante;

    return {
      destaque: {
        rotulo: "Mora",
        valor: brl(total),
        periodo: `${u.nome} · ${parcelas} parcela(s) em ${itens.length} contrato(s)`,
        apoio: frase,
      },
      frase,
      linhas: [
        ...itens.map((i) => ({ rotulo: i.nome, valor: `${brl(i.valor)} · ${i.parcelas} parcela(s)`, bruto: i.valor })),
        { rotulo: "Contratos sem mora", valor: String(semMora), bruto: semMora },
        { rotulo: "Total de mora", valor: brl(total), bruto: total },
      ],
      dados: { unidade: u.nome, moraTotal: total, parcelasComMora: parcelas, contratosComMora: itens, contratosSemMora: semMora },
    };
  }

  const r = await loadResumoDivida(ctx.supabase, u.id, ctx.year, ctx.month);

  if (campo === "saldoDevedor") {
    const base = `Hoje o seu saldo devedor é ${brl(r.saldoTotal)} em ${extensoM(r.contratos)} contrato${r.contratos === 1 ? "" : "s"} ativo${r.contratos === 1 ? "" : "s"}.`;
    // A presunção é declarada na própria frase: o número do verbete não pode
    // circular como posição do banco quando parte dele é estimativa.
    const presuncao = frasePresuncao(r, { rotulo: "o saldo devedor", valor: r.saldoSemPresuncao });
    return {
      destaque: {
        rotulo: "Saldo devedor",
        valor: brl(r.saldoTotal),
        periodo: `${u.nome} · ${r.contratos} contrato(s) ativo(s)`,
      },
      frase: presuncao ? `${base} ${presuncao}` : base,
      linhas: [
        { rotulo: "Saldo devedor", valor: brl(r.saldoTotal), bruto: r.saldoTotal },
        { rotulo: "A pagar até o fim (com juros)", valor: brl(r.aPagarTotal), bruto: r.aPagarTotal },
      ],
      dados: { unidade: u.nome, saldoTotal: r.saldoTotal, aPagarTotal: r.aPagarTotal, contratos: r.contratos },
    };
  }

  if (campo === "capitalizacao") {
    return {
      destaque: {
        rotulo: "Capitalização retida",
        valor: brl(r.capitalizacaoRetida),
        periodo: `${u.nome} · volta ao caixa na liquidação`,
      },
      frase: `Hoje há ${brl(r.capitalizacaoRetida)} retidos em capitalização nos contratos ativos.`,
      linhas: [{ rotulo: "Capitalização retida", valor: brl(r.capitalizacaoRetida), bruto: r.capitalizacaoRetida }],
      dados: { unidade: u.nome, capitalizacaoRetida: r.capitalizacaoRetida },
    };
  }

  // liberadoVsFinanciado
  const financiado = r.creditoLiberado + r.custoEntradaTotal;
  return {
    destaque: {
      rotulo: "Liberado x financiado",
      valor: brl(r.creditoLiberado),
      periodo: `${u.nome} · financiado ${brl(financiado)}`,
      apoio: `${brl(r.custoEntradaTotal)} de custo de entrada entre um e outro`,
    },
    frase: `Nos contratos ativos, entrou ${brl(r.creditoLiberado)} na conta e a dívida assumida foi ${brl(financiado)} — ${brl(r.custoEntradaTotal)} de custo de entrada.`,
    linhas: [
      { rotulo: "Valor liberado", valor: brl(r.creditoLiberado), bruto: r.creditoLiberado },
      { rotulo: "Custo de entrada", valor: brl(r.custoEntradaTotal), bruto: r.custoEntradaTotal },
      { rotulo: "Valor financiado", valor: brl(financiado), bruto: financiado },
    ],
    dados: { unidade: u.nome, valorLiberado: r.creditoLiberado, custoEntrada: r.custoEntradaTotal, valorFinanciado: financiado },
  };
}

/**
 * EXPLICAR TERMO — glossário do produto.
 *
 * O verbete é texto fixo (`textoFixo`): o modelo não redige definição
 * financeira em hipótese nenhuma. Termo fora da lista devolve recusa com a
 * lista do que existe — nunca uma definição inventada.
 */
export async function explicarTermo(ctx: Ctx, args: { termo?: string | null }): Promise<ToolOutput> {
  const pedido = limparTextoDeUsuario(args.termo ?? "", 80);
  const v = acharVerbete(pedido);

  if (!v) {
    return {
      titulo: "Termo fora do vocabulário do M4 Contas",
      textoFixo: textoDeRecusa(pedido),
      linhas: [],
      dados: { termoPedido: pedido, encontrado: false, termosConhecidos: termosDoGlossario() },
      procedencia: {
        unidade: "—", periodo: "—",
        fonte: "Glossário do M4 Contas (texto fixo do sistema)",
        lancamentos: 0,
      },
    };
  }

  // O número só entra se o papel puder ver dívida — o verbete, todo mundo vê.
  let num: Awaited<ReturnType<typeof numeroDoVerbete>> = null;
  let unidadeNome = "—";
  if (v.campo && podeUsarFerramenta(ctx.papel, "posicaoDivida")) {
    const u = await resolverUnidade(ctx, null);
    unidadeNome = u.nome;
    try {
      num = await numeroDoVerbete(ctx, v.campo, u);
    } catch {
      num = null; // sem número a definição continua valendo
    }
  }

  const textoFixo = [
    num ? `${v.termo} — ${num.destaque.valor}` : v.termo,
    "",
    v.definicao,
    ...(num ? ["", num.frase] : []),
  ].join("\n");

  return {
    titulo: num ? `${v.termo} — ${unidadeNome}` : `${v.termo} — o que é`,
    destaque: num?.destaque,
    textoFixo,
    linhas: num
      ? num.linhas
      : [
          { rotulo: "Também aparece como", valor: v.sinonimos.slice(0, 3).join(", ") },
          { rotulo: "Onde aparece", valor: v.onde },
        ],
    ressalvas: [
      "Definição escrita à mão no glossário do M4 Contas — não é texto gerado.",
      ...(num ? [] : ["Este termo é conceito: não há número do seu escopo associado a ele."]),
    ],
    proximos: sugerir(ctx.papel, [
      { q: "qual a posição da dívida hoje?", tool: "posicaoDivida" },
      { q: "quanto já pagamos das dívidas?", tool: "pagoAteAqui" },
    ]),
    dados: {
      termo: v.termo, definicao: v.definicao, onde: v.onde,
      unidade: unidadeNome,
      ...(num ? { numero: num.dados } : {}),
    },
    ...(num ? { link: { label: "Ver dívida", to: "/contas/divida" } } : {}),
    procedencia: {
      unidade: unidadeNome,
      periodo: num ? labelMes(ctx.year, ctx.month) : "—",
      fonte: num
        ? "Glossário do M4 Contas (texto fixo) + contratos e parcelas da sua unidade"
        : "Glossário do M4 Contas (texto fixo do sistema)",
      lancamentos: num ? null : 0,
    },
  };
}



function ordemLabel(o: OrdemAtaque) {
  return o === "maior_taxa" ? "aliviar a parcela antes"
    : o === "menor_saldo" ? "bola de neve"
    : o === "mais_distante" ? "quitar mais rápido"
    : "economizar mais";
}

/**
 * Resposta pronta sobre O QUE O APORTE MUDOU dentro de um cenário.
 * Sem matemática nova: só formata o `efeitoDosAportes` do motor.
 * `null` quando não há aporte pontual no cenário.
 */
function resumoEfeitoAportes(input: Parameters<typeof efeitoDosAportes>[0]) {
  const e = efeitoDosAportes(input);
  if (!e) return null;
  const com = e.fimYear !== null ? labelMes(e.fimYear, e.fimMonth ?? 0) : "—";
  const sem = e.fimSemYear !== null ? labelMes(e.fimSemYear, e.fimSemMonth ?? 0) : "—";
  return {
    totalAportado: e.total,
    quitacaoComAportes: com,
    quitacaoSemAportes: sem,
    mesesAntecipadosPelosAportes: e.mesesAntes,
    economiaExtraDosAportes: e.economiaExtra,
    resumo:
      `Os aportes de ${brl(e.total)} adiantam a quitação em ${e.mesesAntes} ${e.mesesAntes === 1 ? "mês" : "meses"}` +
      ` (${sem} → ${com}) e rendem ${brl(e.economiaExtra)} a mais de economia do que o mesmo plano sem eles.`,
  };
}



/** Converte `[{ mes: "2027-01", valor: 120000 }]` vindo do roteador em faixas/aportes da simulação. */
export function parseFaixasIA(v: unknown): { year: number; month: number; valor: number }[] {
  if (!Array.isArray(v)) return [];
  const out: { year: number; month: number; valor: number }[] = [];
  for (const item of v) {
    const o = item as Record<string, unknown>;
    if (!o) continue;
    const mes = String(o["mes"] ?? o["month"] ?? "");
    const m = /^(\d{4})-(\d{1,2})/.exec(mes);
    const valor = paraDinheiro(o["valor"]) ?? 0;
    if (!m || !(valor > 0)) continue;
    out.push({ year: Number(m[1]), month: Number(m[2]) - 1, valor });
  }
  return out.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
}

/** Alvo da conta inversa vindo do roteador: `prazoAlvoMeses` ou `mesAlvo: "AAAA-MM"`. */
export function alvoDaIA(args: { prazoAlvoMeses?: number | null; mesAlvo?: string | null }): AlvoPrazo | null {
  const m = /^(\d{4})-(\d{1,2})/.exec(String(args.mesAlvo ?? ""));
  if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
  const n = Number(args.prazoAlvoMeses);
  if (Number.isFinite(n) && n > 0) return { meses: Math.round(n) };
  return null;
}

export async function simularAmortizacaoTool(
  ctx: Ctx,
  args: {
    unidade?: string | null; valorMensal: number; tetoMensal?: number | null; modo?: string | null;
    estrategia?: string | null; reinvestir?: boolean | null; faixas?: unknown; aportes?: unknown;
    prazoAlvoMeses?: number | null; mesAlvo?: string | null;
  },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const simData = await loadSimData(ctx.supabase, u.id);
  if (!simData.parcelas.length) throw new ToolError("não há cronograma de financiamento para simular nessa unidade");
  // PADRÃO no silêncio: o critério que quita no menor prazo (empate → menor saída).
  // Critério pedido manda. O reinvestimento das parcelas liberadas é padrão (ligado).
  const criterioExplicito = !!args.estrategia;
  let ordem: OrdemAtaque = ordemOuPadrao(args.estrategia);
  const tetoMensal = Number(args.tetoMensal) || 0;
  let valorMensal = Number(args.valorMensal) || 0;
  let faixas = parseFaixasIA(args.faixas);
  const aportes = parseFaixasIA(args.aportes);
  let modo: ModoSim = faixas.length
    ? "escalonado"
    : args.modo === "teto_saida" || (tetoMensal > 0 && !valorMensal) ? "teto_saida" : "valor_fixo";
  const reinvestirExplicito = args.reinvestir === true || args.reinvestir === false;
  const reinvestir = reinvestirOuPadrao(args.reinvestir);

  // CONTA INVERSA: veio um prazo alvo → o valor mensal é RESPOSTA, não entrada.
  const alvo = alvoDaIA(args);
  let contaInversa: Record<string, unknown> | null = null;
  if (alvo) {
    // Para um prazo alvo, "quitar mais rápido" é o critério que exige o menor aporte.
    if (!criterioExplicito) ordem = ESTRATEGIA_PADRAO;
    const paramsInv = {
      contratos: simData.contratos, parcelas: simData.parcelas,
      baseYear: ctx.year, baseMonth: ctx.month, estrategia: ordem, reinvestir, aportes,
    };
    const r = aporteParaPrazo({ ...paramsInv, alvo });
    if (r.status === "alvo_invalido" || r.status === "impossivel") throw new ToolError(r.mensagem);
    modo = "valor_fixo";
    faixas = [];
    valorMensal = r.valorMensal;
    const prazos = [...new Set([
      ...PRAZOS_SENSIBILIDADE,
      r.alvoYear * 12 + r.alvoMonth - (ctx.year * 12 + ctx.month) + 1,
    ])].filter((m) => m > 0).sort((a, b) => a - b);
    contaInversa = {
      alvoPedido: labelMes(r.alvoYear, r.alvoMonth),
      prazoAlvoMeses: r.alvoYear * 12 + r.alvoMonth - (ctx.year * 12 + ctx.month) + 1,
      valorMensalNecessario: r.valorMensal,
      naoPrecisaAmortizar: r.status === "ja_quita",
      quitacaoAlcancada: r.fimYear !== null ? labelMes(r.fimYear, r.fimMonth ?? 0) : null,
      saidaTotalNoPeriodo: r.saidaTotalNoPeriodo,
      economia: r.economia,
      criterio: ordemLabel(ordem),
      porQueEsseCriterio:
        "Para um prazo alvo o critério usado é o de quitar mais rápido (comprar sempre a parcela de vencimento mais distante): é ele que exige o menor valor mensal para fechar na data pedida.",
      sensibilidade: sensibilidadeDePrazo(paramsInv, prazos).map((l) => ({
        prazoMeses: l.meses,
        valorMensal: l.impossivel ? null : l.valorMensal,
        saidaTotal: l.saidaTotal,
        quitaEm: l.fimYear !== null ? labelMes(l.fimYear, l.fimMonth ?? 0) : null,
        naoPrecisaAmortizar: l.jaQuita,
      })),
    };
  }

  if (!alvo && modo === "valor_fixo" && valorMensal <= 0 && !aportes.length) {
    throw new ToolError(
      "Com quanto por mês você consegue amortizar? Se me disser, eu calculo o caminho mais rápido.",
      { faltaParametro: true },
    );
  }
  // No silêncio, escolhe o critério rodando os quatro: menor prazo; empate → menor saída.
  let empateNoPrazo = false;
  let empate: EmpateDePrazo | null = null;
  // AS DUAS PONTAS do trade (terminar antes × gastar menos) — mesma função da tela.
  let trade: TradeDePrazo | null = null;
  if (!criterioExplicito && !alvo) {
    const escolha = escolherEstrategiaPadrao({
      contratos: simData.contratos, parcelas: simData.parcelas.map((p) => ({ ...p })),
      baseYear: ctx.year, baseMonth: ctx.month,
      modo, valorMensal, tetoMensal, faixas, aportes, reinvestir,
    });
    ordem = escolha.ordem;
    empateNoPrazo = escolha.empateNoPrazo;
    trade = pontasDoTrade(escolha);
    // Só monta o empate quando ele existe — nunca inventar empate que não houve.
    if (escolha.empateNoPrazo && escolha.fimYear !== null) {
      empate = { quantos: escolha.quantosEmpataram, mes: labelMes(escolha.fimYear, escolha.fimMonth ?? 0) };
    }
  }
  const fraseAlternativa = fraseAlternativaDoTrade(trade);


  const base = { contratos: simData.contratos, baseYear: ctx.year, baseMonth: ctx.month, ordem, reinvestir };
  const descricao = descreverOrcamento({ modo, valorMensal, tetoMensal, faixas, aportes });

  const semAmort = simularAmortizacao({
    ...base, parcelas: simData.parcelas.map((p) => ({ ...p })),
    valorMensal: 0, ordem: ESTRATEGIA_PADRAO, reinvestir: false,
  });
  const comAmort = simularAmortizacao({
    ...base, parcelas: simData.parcelas.map((p) => ({ ...p })),
    modo, valorMensal, tetoMensal, faixas, aportes,
  });
  // ECONOMIA = juro que deixou de correr. `totalPago` só conta SAÍDAS de caixa
  // (parcelas + amortização), então a capitalização retida — que é ENTRADA —
  // nunca entra aqui. Ela tem linha própria, logo abaixo.
  const economia = semAmort.totalPago - comAmort.totalPago;
  const capAntecipada = capitalizacaoAntecipada(comAmort, semAmort);
  const capFrase = fraseCapitalizacaoAntecipada(capAntecipada);
  const antecipacao =
    comAmort.fimYear !== null && semAmort.fimYear !== null
      ? (semAmort.fimYear * 12 + (semAmort.fimMonth ?? 0)) - (comAmort.fimYear * 12 + (comAmort.fimMonth ?? 0))
      : null;
  const fim = comAmort.fimYear !== null ? labelMes(comAmort.fimYear, comAmort.fimMonth ?? 0) : "—";
  const fimSem = semAmort.fimYear !== null ? labelMes(semAmort.fimYear, semAmort.fimMonth ?? 0) : "—";

  // Quando há aporte pontual, o que muda POR CAUSA DELE (mesmo cenário sem os aportes).
  const efeitoAportes = resumoEfeitoAportes({
    ...base, parcelas: simData.parcelas.map((p) => ({ ...p })),
    modo, valorMensal, tetoMensal, faixas, aportes,
  });




  return {
    // O cabeçalho não repete o destaque (alvo + valor por mês): só o critério.
    titulo: contaInversa
      ? ordemLabel(ordem)
      : `Simulação — ${descricao} (${ordemLabel(ordem)}${modo !== "teto_saida" && reinvestir ? ", reinvestindo" : ""})`,
    destaque: contaInversa
      ? {
          rotulo: `Necessário por mês para quitar até ${String(contaInversa["alvoPedido"])}`,
          valor: brl(valorMensal),
          periodo: u.nome,
          apoio: `quitação em ${fim} · economia de ${brl(economia)}`,
        }
      : {
          rotulo: "Quitação com amortização",
          valor: fim,
          periodo: `${u.nome} · ${descricao}`,
          apoio: `${antecipacao === null ? "—" : `${antecipacao} ${antecipacao === 1 ? "mês" : "meses"}`} antes · economia de ${brl(economia)}`,
        },
    ressalvas: [
      frasePremissas(ordem, criterioExplicito, reinvestir, reinvestirExplicito, empate),
      "Projeção sobre o cronograma atual das parcelas em aberto — não considera novos contratos.",
      ...(capFrase ? [capFrase] : []),
    ],
    // A ALTERNATIVA vai para a LEITURA, em texto determinístico — o modelo não
    // redige dinheiro. Sem conflito, a frase simplesmente não existe.
    ...(fraseAlternativa ? { leituraFixa: fraseAlternativa } : {}),
    // No CASO INVERSO o valor já é o teto do esforço: as duas sugestões vão
    // para o lado do ALÍVIO (mais prazo, ou um valor menor), nunca do aumento.
    proximos: sugerir(ctx.papel, [
      ...(trade?.conflito ? [{ q: "e se eu preferir gastar menos?", tool: "simularAmortizacao" }] : []),
      ...proximosDaSimulacao({
        inverso: !!contaInversa,
        valorMensal,
        prazoAlvoMeses: contaInversa ? Number(contaInversa["prazoAlvoMeses"]) : null,
      }),
    ]),

    // Três blocos: o que DECIDE, o que CUSTA e o resto. A tabela não repete o
    // destaque — só o comparativo lado a lado traz a linha "Quita em".
    linhas: [
      { grupo: "A escolha", rotulo: "Quita em", valor: fim, apenasComparativo: true },
      { grupo: "A escolha", rotulo: "Antecipação", valor: antecipacao === null ? "—" : `${antecipacao} ${antecipacao === 1 ? "mês" : "meses"}`, bruto: antecipacao ?? undefined },
      { grupo: "A escolha", rotulo: "Economia total", valor: brl(economia), bruto: economia },

      { grupo: "O esforço", rotulo: "Saída no 1º mês", valor: brl(comAmort.saidaPrimeiroMes), bruto: comAmort.saidaPrimeiroMes },
      { grupo: "O esforço", rotulo: "Saída média/mês", valor: brl(comAmort.saidaMedia), bruto: comAmort.saidaMedia },
      {
        grupo: "O esforço",
        rotulo: "Pico de saída",
        valor: `${brl(comAmort.picoSaida)}${comAmort.picoYear !== null ? ` em ${labelMes(comAmort.picoYear, comAmort.picoMonth ?? 0)}` : ""}`,
        bruto: comAmort.picoSaida,
      },

      { grupo: "Detalhe", rotulo: "Quitação sem amortizar", valor: fimSem },
      { grupo: "Detalhe", rotulo: "Total amortizado", valor: brl(comAmort.totalAmortizado), bruto: comAmort.totalAmortizado },
      { grupo: "Detalhe", rotulo: "Total aportado", valor: brl(comAmort.totalAportado), bruto: comAmort.totalAportado },
      ...(capAntecipada && capAntecipada.total > 0
        ? [{
            grupo: "Detalhe",
            rotulo: "Capitalização antecipada",
            valor: capAntecipada.maxMesesAntes > 0
              ? `${brl(capAntecipada.totalAntecipado)}, ${capAntecipada.maxMesesAntes} ${capAntecipada.maxMesesAntes === 1 ? "mês" : "meses"} antes`
              : `${brl(capAntecipada.total)} na liquidação`,
            bruto: capAntecipada.totalAntecipado,
          }]
        : []),
      ...(efeitoAportes
        ? [
            {
              grupo: "Detalhe",
              rotulo: "Efeito dos aportes",
              valor: `${efeitoAportes.mesesAntecipadosPelosAportes} ${efeitoAportes.mesesAntecipadosPelosAportes === 1 ? "mês" : "meses"} antes (${efeitoAportes.quitacaoSemAportes ?? "—"} → ${efeitoAportes.quitacaoComAportes ?? "—"})`,
              bruto: efeitoAportes.mesesAntecipadosPelosAportes,
            },
            {
              grupo: "Detalhe",
              rotulo: "Economia a mais pelos aportes",
              valor: brl(efeitoAportes.economiaExtraDosAportes),
              bruto: efeitoAportes.economiaExtraDosAportes,
            },
          ]
        : []),
    ],
    dados: {
      unidade: u.nome, modo, valorMensal, tetoMensal, estrategia: ordem, reinvestir,
      ...(contaInversa ? { contaInversa } : {}),
      orcamentoDescricao: descricao,
      criterio: {
        estrategia: ordem, label: ESTRATEGIA[ordem].label,
        padrao: !criterioExplicito, frase: fraseCriterio(ordem, criterioExplicito),
        empateNoPrazo,
      },
      // AS DUAS PONTAS. Só existe quando há conflito de verdade; a frase da
      // alternativa é determinística e já vai anexada à leitura.
      ...(trade?.conflito && trade.maisBarato
        ? {
            trade: {
              maisRapido: { criterio: trade.maisRapido.criterio, quitaEm: trade.maisRapido.mesLabel, saidaLiquida: trade.maisRapido.saidaLiquida },
              maisBarato: { criterio: trade.maisBarato.criterio, quitaEm: trade.maisBarato.mesLabel, saidaLiquida: trade.maisBarato.saidaLiquida },
              mesesADiferenca: trade.mesesADiferenca,
              diferencaSaida: trade.diferencaSaida,
              frasePreco: trade.frasePreco,
              frase: fraseAlternativa,
            },
          }
        : {}),
      premissas: {
        reinvestir, reinvestirPadrao: !reinvestirExplicito,
        criterioPadrao: !criterioExplicito,
        frase: frasePremissas(ordem, criterioExplicito, reinvestir, reinvestirExplicito, empate),
      },
      // Mesmo texto do bloco "Por que essa ordem" da tela — tela e Orion nunca divergem.
      explicacao: `${frasePremissas(ordem, criterioExplicito, reinvestir, reinvestirExplicito, empate)} ${PORQUE_ESSA_ORDEM[ordem].join(" ")}`,
      faixas: faixas.map((f) => ({ mes: labelMes(f.year, f.month), valor: f.valor })),
      aportes: aportes.map((a) => ({ mes: labelMes(a.year, a.month), valor: a.valor })),
      ...(efeitoAportes ? { efeitoAportes } : {}),
      totalAportado: comAmort.totalAportado, totalAportesPontuais: comAmort.totalAportesPontuais,
      saidaPrimeiroMes: comAmort.saidaPrimeiroMes, saidaMedia: comAmort.saidaMedia,

      picoSaida: comAmort.picoSaida,
      picoEm: comAmort.picoYear !== null ? labelMes(comAmort.picoYear, comAmort.picoMonth ?? 0) : null,
      quitacaoCom: fim, quitacaoSem: fimSem, antecipacaoMeses: antecipacao, economiaTotal: economia,
      ...(capAntecipada
        ? {
            capitalizacaoRetida: {
              total: capAntecipada.total,
              totalAntecipado: capAntecipada.totalAntecipado,
              mesesAntes: capAntecipada.maxMesesAntes,
              // deliberadamente FORA de economiaTotal
              observacao: "entrada de caixa; não é economia de juros",
              itens: capAntecipada.itens.map((i) => ({
                contrato: limparTextoDeUsuario(i.label, 60),
                valor: i.valor,
                voltaCom: labelMes(i.comYear, i.comMonth),
                voltaSem: i.semYear !== null ? labelMes(i.semYear, i.semMonth ?? 0) : null,
                mesesAntes: i.mesesAntes,
              })),
            },
          }
        : {}),
      ordemDeQuitacao: comAmort.quitacoes
        .slice()
        .sort((a, b) => (a.quitadoYear ?? 9999) * 12 + (a.quitadoMonth ?? 0) - ((b.quitadoYear ?? 9999) * 12 + (b.quitadoMonth ?? 0)))
        .map((q) => ({
          contrato: limparTextoDeUsuario(q.label, 60), titular: limparTextoDeUsuario(q.titular, 60), taxaAm: q.taxa_am, saldoHoje: q.saldoHoje,
          quitadoEm: q.quitadoYear !== null ? labelMes(q.quitadoYear, q.quitadoMonth ?? 0) : null,
          parcelaMensalDepois: q.parcelaDepois,
        })),
    },
    link: { label: "Ver na Projeção", to: "/contas/projecao" },
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Cronograma de parcelas em aberto (motor de simulação)",
      lancamentos: simData.parcelas.length,
    },
  };
}

/**
 * Plano de amortização mês a mês, com o detalhe de quais parcelas de quais
 * contratos são compradas em cada mês. `escopo: "mes"` devolve só o mês atual;
 * `"completo"` devolve todo o plano. `contrato` filtra para um contrato só.
 */
export async function planoDeAmortizacao(
  ctx: Ctx,
  args: {
    unidade?: string | null; valorMensal: number; tetoMensal?: number | null; modo?: string | null;
    estrategia?: string | null; reinvestir?: boolean | null; escopo?: string | null; contrato?: string | null;
    usarPlanoVigente?: boolean | null; faixas?: unknown; aportes?: unknown;
    prazoAlvoMeses?: number | null; mesAlvo?: string | null;
  },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const simData = await loadSimData(ctx.supabase, u.id);
  if (!simData.parcelas.length) throw new ToolError("não há cronograma de financiamento para simular nessa unidade");

  // Plano vigente: ignora os parâmetros e roda o plano oficial da unidade.
  let planoVigente: {
    modo: string; valor_mensal: number; teto_mensal: number; estrategia: string;
    reinvestir: boolean; created_at: string;
    faixas: { year: number; month: number; valor: number }[];
    aportes: { year: number; month: number; valor: number }[];
  } | null = null;
  if (args.usarPlanoVigente) {
    if (!u.id) throw new ToolError("O plano vigente é por unidade. De qual unidade você quer ver o plano?", { faltaParametro: true });
    const { data: pl } = await ctx.supabase
      .from("financiamento_planos")
      .select("modo, valor_mensal, teto_mensal, estrategia, reinvestir, created_at, faixas, aportes")
      .eq("unit_id", u.id).eq("ativo", true).maybeSingle();
    if (!pl) throw new ToolError(`ainda não há um plano de amortização definido para ${u.nome}`);
    const listaDoBanco = (v: unknown) =>
      Array.isArray(v)
        ? v
            .map((x) => x as Record<string, unknown>)
            .filter((x) => x && Number.isFinite(Number(x["year"])) && Number.isFinite(Number(x["month"])))
            .map((x) => ({ year: Number(x["year"]), month: Number(x["month"]), valor: Number(x["valor"]) || 0 }))
        : [];
    planoVigente = {
      modo: String(pl.modo), valor_mensal: Number(pl.valor_mensal) || 0,
      teto_mensal: Number(pl.teto_mensal) || 0, estrategia: String(pl.estrategia),
      reinvestir: !!pl.reinvestir, created_at: String(pl.created_at),
      faixas: listaDoBanco(pl.faixas), aportes: listaDoBanco(pl.aportes),
    };
  }

  const estrategiaArg = planoVigente ? planoVigente.estrategia : args.estrategia;
  // PADRÃO no silêncio: quita mais rápido (ESTRATEGIA_PADRAO). Plano vigente/critério pedido mandam.
  const criterioExplicito = !!estrategiaArg;
  let ordem: OrdemAtaque = ordemOuPadrao(estrategiaArg);
  const tetoMensal = planoVigente ? planoVigente.teto_mensal : Number(args.tetoMensal) || 0;
  let valorMensal = planoVigente ? planoVigente.valor_mensal : Number(args.valorMensal) || 0;
  let faixas = planoVigente ? planoVigente.faixas : parseFaixasIA(args.faixas);
  const aportes = planoVigente ? planoVigente.aportes : parseFaixasIA(args.aportes);
  let modo: ModoSim = planoVigente
    ? (planoVigente.modo === "teto_saida" ? "teto_saida" : planoVigente.modo === "escalonado" ? "escalonado" : "valor_fixo")
    : faixas.length ? "escalonado"
    : args.modo === "teto_saida" || (tetoMensal > 0 && !valorMensal) ? "teto_saida" : "valor_fixo";
  const reinvestirExplicito = !!planoVigente || args.reinvestir === true || args.reinvestir === false;
  const reinvestirPlano = planoVigente ? planoVigente.reinvestir : reinvestirOuPadrao(args.reinvestir);

  // CONTA INVERSA: com prazo alvo, o valor mensal do plano é calculado, não informado.
  const alvoPrazo = planoVigente ? null : alvoDaIA(args);
  let contaInversa: Record<string, unknown> | null = null;
  if (alvoPrazo) {
    if (!criterioExplicito) ordem = ESTRATEGIA_PADRAO;
    const paramsInv = {
      contratos: simData.contratos, parcelas: simData.parcelas,
      baseYear: ctx.year, baseMonth: ctx.month, estrategia: ordem, reinvestir: reinvestirPlano, aportes,
    };
    const r = aporteParaPrazo({ ...paramsInv, alvo: alvoPrazo });
    if (r.status === "alvo_invalido" || r.status === "impossivel") throw new ToolError(r.mensagem);
    modo = "valor_fixo";
    faixas = [];
    valorMensal = r.valorMensal;
    const prazoAlvo = r.alvoYear * 12 + r.alvoMonth - (ctx.year * 12 + ctx.month) + 1;
    const prazos = [...new Set([...PRAZOS_SENSIBILIDADE, prazoAlvo])].filter((m) => m > 0).sort((a, b) => a - b);
    contaInversa = {
      alvoPedido: labelMes(r.alvoYear, r.alvoMonth),
      prazoAlvoMeses: prazoAlvo,
      valorMensalNecessario: r.valorMensal,
      naoPrecisaAmortizar: r.status === "ja_quita",
      quitacaoAlcancada: r.fimYear !== null ? labelMes(r.fimYear, r.fimMonth ?? 0) : null,
      saidaTotalNoPeriodo: r.saidaTotalNoPeriodo,
      economia: r.economia,
      criterio: ordemLabel(ordem),
      sensibilidade: sensibilidadeDePrazo(paramsInv, prazos).map((l) => ({
        prazoMeses: l.meses,
        valorMensal: l.impossivel ? null : l.valorMensal,
        saidaTotal: l.saidaTotal,
        quitaEm: l.fimYear !== null ? labelMes(l.fimYear, l.fimMonth ?? 0) : null,
        naoPrecisaAmortizar: l.jaQuita,
      })),
    };
  }

  if (!alvoPrazo && modo === "valor_fixo" && valorMensal <= 0 && !aportes.length) {
    throw new ToolError(planoVigente
      ? `o plano vigente de ${u.nome} não tem valor mensal definido`
      : 'não consegui entender quanto você quer amortizar por mês. Pode escrever assim: "amortizando 80000 por mês"');
  }
  const descricaoOrcamento = descreverOrcamento({ modo, valorMensal, tetoMensal, faixas, aportes });

  // No silêncio, escolhe o critério rodando os quatro: menor prazo; empate → menor saída.
  let empateNoPrazo = false;
  let empate: EmpateDePrazo | null = null;
  if (!criterioExplicito && !alvoPrazo) {
    const escolha = escolherEstrategiaPadrao({
      contratos: simData.contratos, parcelas: simData.parcelas.map((p) => ({ ...p })),
      baseYear: ctx.year, baseMonth: ctx.month,
      modo, valorMensal, tetoMensal, faixas, aportes, reinvestir: reinvestirPlano,
    });
    ordem = escolha.ordem;
    empateNoPrazo = escolha.empateNoPrazo;
    if (escolha.empateNoPrazo && escolha.fimYear !== null) {
      empate = { quantos: escolha.quantosEmpataram, mes: labelMes(escolha.fimYear, escolha.fimMonth ?? 0) };
    }
  }

  const paramsSim = {
    contratos: simData.contratos, parcelas: simData.parcelas.map((p) => ({ ...p })),
    baseYear: ctx.year, baseMonth: ctx.month, ordem,
    reinvestir: reinvestirPlano,
    modo, valorMensal, tetoMensal, faixas, aportes,
  };
  const sim = simularAmortizacao({ ...paramsSim, parcelas: simData.parcelas.map((p) => ({ ...p })) });
  // Quando há aporte pontual, o que muda POR CAUSA DELE.
  const efeitoDoAporte = resumoEfeitoAportes({ ...paramsSim, parcelas: simData.parcelas.map((p) => ({ ...p })) });


  const matriz = montarMatriz(sim);
  // Escopo: "mes_atual" (padrão) = só o que fazer agora; "completo" = mês a mês até a quitação.
  const escopoArg = String(args.escopo ?? "mes_atual");
  const completo = escopoArg === "completo" || escopoArg === "todo" || escopoArg === "plano_completo";

  // filtro por contrato (opcional) — resolve contra label e número do contrato
  let alvo: { id: string; label: string } | null = null;
  if (args.contrato) {
    const termo = norm(limparTextoDeUsuario(args.contrato, 80));
    const nroPorId = new Map(simData.contratos.map((c) => [c.id, norm(c.nro_contrato ?? "")]));
    const exato = matriz.contratos.filter((c) => norm(c.label) === termo || nroPorId.get(c.id) === termo);
    const candidatos = exato.length
      ? exato
      : matriz.contratos.filter((c) => {
          const l = norm(c.label);
          const nc = nroPorId.get(c.id) ?? "";
          return l.includes(termo) || termo.includes(l) || (!!nc && (nc.includes(termo) || termo.includes(nc)));
        });
    if (!candidatos.length) {
      throw new ToolError(`não achei o contrato "${limparTextoDeUsuario(args.contrato, 40)}" entre os que o plano compra`);
    }
    if (candidatos.length > 1) {
      throw new ToolError(
        `"${limparTextoDeUsuario(args.contrato, 40)}" pode ser mais de um contrato: ${candidatos.map((c) => limparTextoDeUsuario(c.label, 40)).join(", ")}. Qual deles?`,
      );
    }
    alvo = { id: candidatos[0]!.id, label: candidatos[0]!.label };
  }


  const mesesDetalhe = (completo ? sim.meses : sim.meses.slice(0, 1))
    .filter((m) => m.compras.length > 0)
    .map((m) => {
      const compras = alvo ? m.compras.filter((c) => c.contratoId === alvo!.id) : m.compras;
      return {
        mes: labelMes(m.year, m.month),
        parcelasCompradas: compras.length,
        custoTotal: compras.reduce((sm, c) => sm + c.custo, 0),
        descontoTotal: compras.reduce((sm, c) => sm + c.desconto, 0),
        saldoDevedorNoFim: m.saldoDevedor,
        orcamentoDoMes: m.orcamento,
        amortizado: compras.reduce((sm, c) => sm + c.custo, 0),
        parcelasDoMes: m.parcelas,
        saidaTotal: m.parcelas + m.amortizacao,
        sobra: m.sobra,
        contratos: contratosDoMes({ ...m, compras }).map((c) => ({
          contrato: limparTextoDeUsuario(c.label, 60), parcelas: c.parcelas, custo: c.valor, desconto: c.desconto,
        })),
        // mesmo agrupamento por contrato que a tela usa, com a frase de pedido ao banco
        grupos: agruparPorContrato({ ...m, compras }).map((g) => ({
          contrato: limparTextoDeUsuario(g.label, 60),
          pedidoAoBanco: g.pedido,
          parcelas: g.parcelas,
          subtotalCusto: g.custo,
          subtotalDesconto: g.desconto,
          itens: g.compras.map((c) => ({
            numeroDaParcela: c.nro, deUmTotalDe: c.prazoMeses,
            vencimento: c.vencimento, custo: c.custo, desconto: c.desconto,
          })),
        })),
        parcelas: compras.map((c) => ({
          contrato: limparTextoDeUsuario(c.label, 60), numeroDaParcela: c.nro, deUmTotalDe: c.prazoMeses,
          vencimento: c.vencimento, custo: c.custo, desconto: c.desconto,
        })),
        contratosQuitados: m.quitados
          .filter((q) => !alvo || q.id === alvo.id)
          .map((q) => limparTextoDeUsuario(q.label, 60)),
      };
    })
    .filter((m) => m.parcelasCompradas > 0 || m.contratosQuitados.length > 0);

  const porContrato = matriz.contratos
    .filter((c) => !alvo || c.id === alvo.id)
    .map((c) => ({
      contrato: limparTextoDeUsuario(c.label, 60),
      parcelasCompradas: c.parcelas,
      totalGasto: c.valor,
      descontoObtido: c.desconto,
      quitadoEm: c.quitadoLabel,
    }));

  const prefixo = planoVigente
    ? (completo ? "Plano vigente" : "Plano vigente — o que fazer este mês")
    : contaInversa
    ? `Plano para quitar até ${String(contaInversa["alvoPedido"])}`
    : (completo ? "Plano de amortização" : "O que fazer este mês");
  const titulo = alvo
    ? `${prefixo} — ${limparTextoDeUsuario(alvo.label, 60)} — ${descricaoOrcamento} (${ordemLabel(ordem)})`
    : `${prefixo} — ${descricaoOrcamento} (${ordemLabel(ordem)})`;

  const mesAtual = !completo ? (mesesDetalhe[0] ?? null) : null;

  const linhas = mesAtual
    ? mesAtual.grupos.map((g) => ({
        rotulo: `${g.contrato}${g.pedidoAoBanco ? ` — ${g.pedidoAoBanco}` : ""}`,
        valor: `${g.parcelas} parcela(s) · ${brl(g.subtotalCusto)}`,
        bruto: g.subtotalCusto,
      }))
    : alvo
    ? mesesDetalhe.slice(0, 24).map((m) => ({
        rotulo: m.mes,
        valor: `${m.parcelasCompradas} parcela(s) · ${brl(m.custoTotal)}`,
        bruto: m.custoTotal,
      }))
    : porContrato.slice(0, 12).map((c) => ({
        rotulo: c.contrato,
        valor: `${c.parcelasCompradas} parcela(s) · ${brl(c.totalGasto)}${c.quitadoEm ? ` · quita em ${c.quitadoEm}` : ""}`,
        bruto: c.totalGasto,
      }));

  return {
    titulo,
    linhas: efeitoDoAporte
      ? [
          {
            rotulo: "Efeito dos aportes",
            valor: `${efeitoDoAporte.mesesAntecipadosPelosAportes} ${efeitoDoAporte.mesesAntecipadosPelosAportes === 1 ? "mês" : "meses"} antes (${efeitoDoAporte.quitacaoSemAportes} → ${efeitoDoAporte.quitacaoComAportes}) · ${brl(efeitoDoAporte.economiaExtraDosAportes)} a mais de economia`,
            bruto: efeitoDoAporte.economiaExtraDosAportes,
          },
          ...linhas,
        ]
      : linhas,

    dados: {
      unidade: u.nome, modo, valorMensal, tetoMensal, estrategia: ordem,
      orcamentoDescricao: descricaoOrcamento,
      faixas: faixas.map((f) => ({ mes: labelMes(f.year, f.month), valor: f.valor })),
      aportes: aportes.map((a) => ({ mes: labelMes(a.year, a.month), valor: a.valor })),
      ...(efeitoDoAporte ? { efeitoAportes: efeitoDoAporte } : {}),

      planoVigente: planoVigente ? { definidoEm: planoVigente.created_at } : null,
      escopo: completo ? "completo" : "mes_atual",
      ...(contaInversa ? { contaInversa } : {}),
      criterio: {
        estrategia: ordem, label: ESTRATEGIA[ordem].label,
        padrao: !criterioExplicito, frase: fraseCriterio(ordem, criterioExplicito),
        empateNoPrazo,
      },
      premissas: {
        reinvestir: reinvestirPlano, reinvestirPadrao: !reinvestirExplicito,
        criterioPadrao: !criterioExplicito,
        frase: frasePremissas(ordem, criterioExplicito, reinvestirPlano, reinvestirExplicito, empate),
      },
      // Mesmo texto do bloco "Por que essa ordem" da tela.
      explicacao: `${frasePremissas(ordem, criterioExplicito, reinvestirPlano, reinvestirExplicito, empate)} ${PORQUE_ESSA_ORDEM[ordem].join(" ")}`,
      ...(completo ? { aviso: AVISO_PROJECAO } : {}),
      ...(mesAtual
        ? {
            esteMes: {
              mes: mesAtual.mes,
              orcamentoDoMes: mesAtual.orcamentoDoMes,
              contratos: mesAtual.grupos,
              totalGeral: mesAtual.custoTotal,
              descontoTotal: mesAtual.descontoTotal,
              sobra: mesAtual.sobra,
            },
          }
        : {}),
      contratoFiltrado: alvo ? limparTextoDeUsuario(alvo.label, 60) : null,
      quitacaoGeral: sim.fimYear !== null ? labelMes(sim.fimYear, sim.fimMonth ?? 0) : null,
      totalAmortizado: sim.totalAmortizado,
      totalAportado: sim.totalAportado,
      totalParcelasCompradas: matriz.totalParcelas,
      porContrato,
      meses: mesesDetalhe,
    },
    link: { label: "Ver o plano na Dívida", to: "/contas/divida" },
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Cronograma de parcelas em aberto (motor de simulação)",
      lancamentos: simData.parcelas.length,
    },
  };
}

export async function listarContratos(ctx: Ctx, args: { unidade?: string | null }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const contratos = await loadContratosAtivos(ctx.supabase, u.id);
  if (!contratos.length) throw new ToolError("não há contratos ativos nessa unidade");
  return {
    titulo: `Contratos ativos — ${u.nome}`,
    linhas: contratos.map((c) => ({
      rotulo: `${limparTextoDeUsuario(c.label, 60)}${c.taxa_am !== null ? ` (${pct(c.taxa_am)} a.m.)` : ""}`,
      valor: `${brl(c.saldo_devedor)} · ${c.parcelas_a_pagar} parcelas`,
      bruto: c.saldo_devedor,
    })),
    dados: {
      unidade: u.nome,
      contratos: contratos.map((c) => ({
        ...c,
        label: limparTextoDeUsuario(c.label),
        titular: limparTextoDeUsuario((c as unknown as { titular?: string }).titular ?? ""),
        notes: limparTextoDeUsuario((c as unknown as { notes?: string }).notes ?? ""),
      })),
    },
    link: { label: "Ver contratos", to: "/contas/cadastros", search: { fin: "1" } },
    invariante: await invarianteDaDivida(ctx, contratos),
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Contratos ativos de financiamento",
      lancamentos: contratos.length,
    },
  };
}

/**
 * Lista os lançamentos extras (despesa/entrada avulsa ou parcelada) do mês.
 * Vem da tabela `extras` — os mesmos itens da tela Cadastros. É a única
 * ferramenta que devolve uma LISTA de lançamentos, com nome próprio.
 */
export async function listarExtrasDoMes(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; tipo?: string | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const extras = await loadExtras(ctx.supabase, u.id);
  const porGrupo = extrasByGroupForMonth(extras, args.ano, m0, u.id);
  const grupoNome = (gid: string) => SCHEMA.find((g) => g.id === gid)?.label ?? gid;

  const tipo = args.tipo === "despesa" || args.tipo === "entrada" ? args.tipo : "todos";
  const itens = Object.entries(porGrupo)
    .flatMap(([gid, lista]) =>
      lista.map((e) => {
        const idx = installmentIndex(e, args.ano, m0);
        return {
          nome: limparTextoDeUsuario(e.label),
          tipo: KIND_LABEL[e.kind as ExtraKind] ?? e.kind,
          kind: e.kind,
          valor: effectiveMonthlyValue(e, args.ano, m0),
          parcelado: Boolean(e.installments_total),
          parcela: e.installments_total && idx ? `${idx}/${e.installments_total}` : null,
          grupo: grupoNome(gid),
        };
      }),
    )
    .filter((i) => tipo === "todos" || i.kind === tipo)
    .sort((a, b) => b.valor - a.valor);

  const total = itens.reduce((s, i) => s + i.valor, 0);
  const rotuloTipo = tipo === "despesa" ? "Despesas extras" : tipo === "entrada" ? "Entradas extras" : "Lançamentos extras";

  return {
    titulo: `${rotuloTipo} — ${u.nome} — ${labelMes(args.ano, m0)}`,
    linhas: itens.length
      ? [
          ...itens.map((i) => ({
            rotulo: `${i.nome}${i.parcela ? ` (${i.parcela})` : ""} · ${i.tipo}`,
            valor: brl(i.valor),
            bruto: i.valor,
          })),
          { rotulo: "Total", valor: brl(total), bruto: total },
        ]
      : [{ rotulo: "Nenhum lançamento extra no mês", valor: "—" }],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0], tipo,
      quantidade: itens.length,
      itens: itens.map(({ kind: _kind, ...resto }) => resto),
      total,
      completude: await completudeDoMes(ctx, u.id, args.ano, m0),
    },
    link: linkLancamentos(u.id, args.ano, m0),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Tabela de lançamentos extras (Cadastros)",
      lancamentos: itens.length,
    },
  };
}

/* ======================= ONDA 2 — ferramentas de DRE ======================= */

interface LinhaDre {
  chave: string;
  nome: string;
  grupoId: string;
  grupoNome: string;
  /** linha que ENTRA num grupo de saída (rendimentos, aportes): o valor cru é positivo, mas reduz o grupo */
  entrada: boolean;
  valor: number;
}

/** ids dos grupos que a tela chama de «despesa» (era `g.sign === -1`) — sem receita e sem caixa: CAPEX e principal não são despesa */
const IDS_DESPESA: ReadonlySet<string> = new Set(GRUPOS_DESPESA.map((g) => g.id));

/**
 * TODAS as linhas do DRE de um mês, já combinadas (lançamento direto + extras +
 * linhas customizadas). Linhas customizadas com o MESMO nome (visão Rede) somam
 * numa linha só, igual ao que `valorDoAlvo` faz.
 */
function linhasDoMes(combined: EntriesMap, m0: number, customRows: CustomRowRef[]): LinhaDre[] {
  const out: LinhaDre[] = [];
  for (const g of SCHEMA) {
    for (const r of g.rows) {
      if (r.onlyMonths !== undefined && !r.onlyMonths.includes(m0)) continue;
      out.push({
        chave: r.id, nome: r.name, grupoId: g.id, grupoNome: g.label,
        entrada: r.entrada === true, valor: combined[r.id] ?? 0,
      });
    }
    const porNome = new Map<string, { nome: string; valor: number }>();
    for (const cr of customRows) {
      if (cr.group_id !== g.id) continue;
      const k = norm(cr.name);
      const at = porNome.get(k) ?? { nome: limparTextoDeUsuario(cr.name, 60), valor: 0 };
      at.valor += combined[cr.id] ?? 0;
      porNome.set(k, at);
    }
    for (const [k, v] of porNome) {
      out.push({ chave: `cr:${g.id}:${k}`, nome: v.nome, grupoId: g.id, grupoNome: g.label, entrada: false, valor: v.valor });
    }
    const ex = combined[`__g_${g.id}`] ?? 0;
    if (ex !== 0) {
      out.push({
        chave: `__g_${g.id}`, nome: `Lançamentos extras — ${g.label}`,
        grupoId: g.id, grupoNome: g.label, entrada: false, valor: ex,
      });
    }
  }
  return out;
}

/**
 * "Por que o resultado caiu de junho para julho?": compara TODAS as linhas do
 * DRE entre dois meses e devolve as que mais subiram e as que mais caíram.
 * A = mês de referência (antes), B = mês comparado (depois).
 */
export async function maioresVariacoes(
  ctx: Ctx,
  args: { unidade?: string | null; anoA: number; mesA: number; anoB: number; mesB: number; quantidade?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const a0 = mesHumanoParaIndex(args.mesA);
  const b0 = mesHumanoParaIndex(args.mesB);
  const quantos = Math.min(15, Math.max(1, Math.round(Number(args.quantidade) || 5)));

  const [A, B, compA, compB] = await Promise.all([
    mesCombinado(ctx, u.id, args.anoA, a0),
    mesCombinado(ctx, u.id, args.anoB, b0),
    completudeDoMes(ctx, u.id, args.anoA, a0),
    completudeDoMes(ctx, u.id, args.anoB, b0),
  ]);

  const la = linhasDoMes(A.combined, a0, A.customRows);
  const lb = linhasDoMes(B.combined, b0, B.customRows);
  const mapa = new Map<string, { nome: string; grupo: string; a: number; b: number }>();
  for (const l of la) mapa.set(l.chave, { nome: l.nome, grupo: l.grupoNome, a: l.valor, b: 0 });
  for (const l of lb) {
    const at = mapa.get(l.chave);
    if (at) at.b = l.valor;
    else mapa.set(l.chave, { nome: l.nome, grupo: l.grupoNome, a: 0, b: l.valor });
  }

  const variacoes = [...mapa.values()]
    .map((v) => ({
      linha: v.nome, grupo: v.grupo, valorA: v.a, valorB: v.b,
      diferenca: v.b - v.a,
      variacaoPercentual: v.a !== 0 ? ((v.b - v.a) / Math.abs(v.a)) * 100 : null,
    }))
    .filter((v) => Math.abs(v.diferenca) > 0.004);

  const subiram = variacoes.filter((v) => v.diferenca > 0).sort((x, y) => y.diferenca - x.diferenca).slice(0, quantos);
  const cairam = variacoes.filter((v) => v.diferenca < 0).sort((x, y) => x.diferenca - y.diferenca).slice(0, quantos);

  const totais = {
    faturamento: {
      valorA: A.resumo.receitaBruta, valorB: B.resumo.receitaBruta,
      diferenca: B.resumo.receitaBruta - A.resumo.receitaBruta,
      variacaoPercentual: A.resumo.receitaBruta !== 0 ? ((B.resumo.receitaBruta - A.resumo.receitaBruta) / Math.abs(A.resumo.receitaBruta)) * 100 : null,
    },
    resultadoLiquido: {
      valorA: A.resumo.resultado, valorB: B.resumo.resultado,
      diferenca: B.resumo.resultado - A.resumo.resultado,
      variacaoPercentual: A.resumo.resultado !== 0 ? ((B.resumo.resultado - A.resumo.resultado) / Math.abs(A.resumo.resultado)) * 100 : null,
    },
    despesaTotal: {
      valorA: A.resumo.despesaTotal, valorB: B.resumo.despesaTotal,
      diferenca: B.resumo.despesaTotal - A.resumo.despesaTotal,
      variacaoPercentual: A.resumo.despesaTotal !== 0 ? ((B.resumo.despesaTotal - A.resumo.despesaTotal) / Math.abs(A.resumo.despesaTotal)) * 100 : null,
    },
  };

  const sinal = (v: number) => `${v > 0 ? "+" : ""}${brl(v)}`;
  return {
    titulo: `O que mudou de ${labelMes(args.anoA, a0)} para ${labelMes(args.anoB, b0)} — ${u.nome}`,
    linhas: [
      { rotulo: "Resultado líquido", valor: sinal(totais.resultadoLiquido.diferenca), bruto: totais.resultadoLiquido.diferenca },
      { rotulo: "Faturamento", valor: sinal(totais.faturamento.diferenca), bruto: totais.faturamento.diferenca },
      ...subiram.map((v) => ({ rotulo: `↑ ${v.linha}`, valor: sinal(v.diferenca), bruto: v.diferenca })),
      ...cairam.map((v) => ({ rotulo: `↓ ${v.linha}`, valor: sinal(v.diferenca), bruto: v.diferenca })),
    ],
    dados: {
      unidade: u.nome,
      periodoA: labelMes(args.anoA, a0), periodoB: labelMes(args.anoB, b0),
      totais, maisSubiram: subiram, maisCairam: cairam,
      completudeA: compA, completudeB: compB,
      completude: compB,
    },
    link: linkLancamentos(u.id, args.anoB, b0),
    invariante: conferirResumoMes(A.resumo, labelMes(args.anoA, a0)) ?? conferirResumoMes(B.resumo, labelMes(args.anoB, b0)),
    procedencia: {
      unidade: u.nome,
      periodo: `${labelMes(args.anoA, a0)} vs ${labelMes(args.anoB, b0)}`,
      fonte: "Todas as linhas do DRE nos dois meses (lançamentos + extras)",
      lancamentos: compA.lancamentos + compB.lancamentos,
    },
  };
}

/** As maiores despesas do mês, com peso sobre o faturamento e sobre a despesa total. */
export async function maioresDespesas(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; quantidade?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const quantos = Math.min(30, Math.max(1, Math.round(Number(args.quantidade) || 10)));

  const [{ combined, resumo, customRows }, extras, compl] = await Promise.all([
    mesCombinado(ctx, u.id, args.ano, m0),
    loadExtras(ctx.supabase, u.id),
    completudeDoMes(ctx, u.id, args.ano, m0),
  ]);

  // Linhas fixas e customizadas dos grupos de despesa (o agregado `__g_` é
  // trocado pelos lançamentos extras individuais, para não contar duas vezes).
  // Grupo `caixa` fica fora (não é despesa) e linha `entrada` também (ela reduz o grupo).
  const fixas = linhasDoMes(combined, m0, customRows)
    .filter((l) => IDS_DESPESA.has(l.grupoId) && !l.entrada && !l.chave.startsWith("__g_") && l.valor > 0)
    .map((l) => ({ nome: l.nome, grupo: l.grupoNome, tipo: "Linha do DRE", valor: l.valor }));

  const porGrupo = extrasByGroupForMonth(extras, args.ano, m0, u.id);
  const extrasDespesa = Object.entries(porGrupo).flatMap(([gid, lista]) => {
    const g = SCHEMA.find((x) => x.id === gid);
    if (!g || !IDS_DESPESA.has(g.id)) return [];
    return lista
      .filter((e) => e.kind === "despesa")
      .map((e) => {
        const idx = installmentIndex(e, args.ano, m0);
        return {
          nome: `${limparTextoDeUsuario(e.label)}${e.installments_total && idx ? ` (${idx}/${e.installments_total})` : ""}`,
          grupo: g.label,
          tipo: "Lançamento extra",
          valor: effectiveMonthlyValue(e, args.ano, m0),
        };
      })
      .filter((i) => i.valor > 0);
  });

  const despesaTotal = resumo.despesaTotal;
  const itens = [...fixas, ...extrasDespesa]
    .sort((a, b) => b.valor - a.valor)
    .slice(0, quantos)
    .map((i) => ({
      ...i,
      percentualDoFaturamento: resumo.receitaBruta > 0 ? (i.valor / resumo.receitaBruta) * 100 : null,
      percentualDaDespesaTotal: despesaTotal > 0 ? (i.valor / despesaTotal) * 100 : null,
    }));

  return {
    titulo: `Maiores despesas — ${u.nome} — ${labelMes(args.ano, m0)}`,
    linhas: itens.length
      ? [
          ...itens.map((i) => ({
            rotulo: `${i.nome} · ${i.grupo}`,
            valor: `${brl(i.valor)}${i.percentualDaDespesaTotal !== null ? ` · ${pct(i.percentualDaDespesaTotal)} da despesa` : ""}`,
            bruto: i.valor,
          })),
          { rotulo: "Despesa total do mês", valor: brl(despesaTotal), bruto: despesaTotal },
        ]
      : [{ rotulo: "Nenhuma despesa lançada no mês", valor: "—" }],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      faturamento: resumo.receitaBruta, despesaTotal,
      quantidade: itens.length, itens,
      completude: compl,
    },
    link: linkLancamentos(u.id, args.ano, m0),
    invariante: conferirResumoMes(resumo, labelMes(args.ano, m0)),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Linhas de despesa do DRE + lançamentos extras do mês",
      lancamentos: compl.lancamentos,
    },
  };
}

/** Abre um grupo do DRE e lista as linhas dentro dele. */
export async function detalharGrupo(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; grupo: string },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const [{ combined, resumo, customRows }, compl] = await Promise.all([
    mesCombinado(ctx, u.id, args.ano, m0),
    completudeDoMes(ctx, u.id, args.ano, m0),
  ]);

  const grp = agruparCustomRowsPorNome(customRows);
  const r = resolveAlvo(args.grupo, grp.unicas, ctx.sinonimos);
  if (!r.ok) {
    if (r.ambiguo) throw new ToolError(`grupo ambíguo: ${r.candidatos.join(", ")}`);
    throw new AlvoNaoEncontradoError(
      args.grupo,
      `não encontrei o grupo "${args.grupo}" no DRE. Os grupos disponíveis são: ${SCHEMA.map((g) => g.label).join(", ")}`,
    );
  }
  // O alvo pode vir como linha ("aluguel") — nesse caso abrimos o grupo dela.
  const alvo = r.valor;
  const grupo =
    alvo.tipo === "grupo"
      ? SCHEMA.find((g) => g.id === alvo.id)
      : SCHEMA.find((g) => g.rows.some((x) => x.id === alvo.id))
        ?? SCHEMA.find((g) => customRows.some((cr) => cr.id === alvo.id && cr.group_id === g.id));
  if (!grupo) {
    throw new AlvoNaoEncontradoError(
      args.grupo,
      `"${args.grupo}" não é um grupo do DRE. Os grupos são: ${SCHEMA.map((g) => g.label).join(", ")}`,
    );
  }

  const composicao = await composicaoDoGrupo(
    ctx, u.id, grupo.id, args.ano, m0, combined, resumo, customRows,
  );

  return {
    titulo: `${grupo.label} — ${u.nome} — ${labelMes(args.ano, m0)}`,
    colapsarApos: 3,
    linhas: linhasDaComposicao(composicao),
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      grupo: grupo.label, total: composicao.total,
      percentualDoFaturamento: composicao.percentualDoFaturamento,
      quantidadeDeLinhas: composicao.linhas.length,
      linhas: composicao.linhas,
      composicao,
      completude: compl,
    },

    link: linkLancamentos(u.id, args.ano, m0),
    invariante: conferirResumoMes(resumo, labelMes(args.ano, m0)),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: `Grupo "${grupo.label}" do DRE (lançamentos + extras)`,
      lancamentos: compl.lancamentos,
    },
  };
}

/** Busca livre: linha fixa, linha customizada ou lançamento extra que case com o termo. */
export async function buscarLancamento(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; termo: string },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const termo = limparTextoDeUsuario(args.termo, 80);
  const q = norm(termo);
  if (!q) throw new ToolError("não entendi o que procurar");

  const [{ combined, resumo, customRows }, extras, compl] = await Promise.all([
    mesCombinado(ctx, u.id, args.ano, m0),
    loadExtras(ctx.supabase, u.id),
    completudeDoMes(ctx, u.id, args.ano, m0),
  ]);

  const casa = (nome: string) => {
    const n = norm(nome);
    if (n.includes(q) || q.includes(n)) return true;
    const toks = q.split(" ").filter((t) => t.length > 2);
    return toks.length > 0 && toks.every((t) => n.includes(t));
  };

  type Achado = { nome: string; tipo: string; grupo: string; valor: number };
  const achados: Achado[] = [];

  for (const g of SCHEMA) {
    for (const r of g.rows) {
      if (r.onlyMonths !== undefined && !r.onlyMonths.includes(m0)) continue;
      if (casa(r.name)) achados.push({ nome: r.name, tipo: "Linha fixa do DRE", grupo: g.label, valor: combined[r.id] ?? 0 });
    }
    for (const cr of customRows) {
      if (cr.group_id !== g.id) continue;
      if (casa(cr.name)) {
        achados.push({ nome: limparTextoDeUsuario(cr.name, 60), tipo: "Linha customizada", grupo: g.label, valor: combined[cr.id] ?? 0 });
      }
    }
  }

  const porGrupo = extrasByGroupForMonth(extras, args.ano, m0, u.id);
  for (const [gid, lista] of Object.entries(porGrupo)) {
    const g = SCHEMA.find((x) => x.id === gid);
    for (const e of lista) {
      if (!casa(String(e.label ?? ""))) continue;
      const idx = installmentIndex(e, args.ano, m0);
      achados.push({
        nome: `${limparTextoDeUsuario(e.label)}${e.installments_total && idx ? ` (${idx}/${e.installments_total})` : ""}`,
        tipo: `Lançamento extra · ${KIND_LABEL[e.kind as ExtraKind] ?? e.kind}`,
        grupo: g?.label ?? gid,
        valor: effectiveMonthlyValue(e, args.ano, m0),
      });
    }
  }

  // Linhas customizadas de mesmo nome (visão Rede) viram uma só.
  const unicos = new Map<string, Achado>();
  for (const a of achados) {
    const k = `${a.tipo}|${a.grupo}|${norm(a.nome)}`;
    const at = unicos.get(k);
    if (at) at.valor += a.valor;
    else unicos.set(k, { ...a });
  }
  const itens = [...unicos.values()].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
  const total = itens.reduce((s, i) => s + i.valor, 0);

  return {
    titulo: `"${termo}" — ${u.nome} — ${labelMes(args.ano, m0)}`,
    linhas: itens.length
      ? [
          ...itens.map((i) => ({ rotulo: `${i.nome} · ${i.grupo} (${i.tipo})`, valor: brl(i.valor), bruto: i.valor })),
          ...(itens.length > 1 ? [{ rotulo: "Soma dos encontrados", valor: brl(total), bruto: total }] : []),
        ]
      : [{ rotulo: `Nada encontrado com "${termo}"`, valor: "—" }],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      termo, quantidade: itens.length, itens, soma: itens.length > 1 ? total : null,
      sugestoesDeNome: itens.length ? [] : parecidos(termo, agruparCustomRowsPorNome(customRows).unicas),
      faturamentoDoMes: resumo.receitaBruta,
      completude: compl,
    },
    link: linkLancamentos(u.id, args.ano, m0),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Busca por nome nas linhas do DRE e nos lançamentos extras",
      lancamentos: compl.lancamentos,
    },
  };
}

/** "O que ainda falta lançar?" — estado de preenchimento de cada mês do ano. */
export async function completudeDoAno(
  ctx: Ctx,
  args: { unidade?: string | null; ano?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const ano = Math.round(Number(args.ano) || ctx.year);

  let q = ctx.supabase.from("monthly_entries").select("year, month, row_id, value");
  if (u.id) q = q.eq("unit_id", u.id);
  const { data, error } = await q;
  if (error) throw new ToolError(error.message);

  const cont = new Map<string, number>();
  for (const r of data ?? []) {
    if (Number(r.value) === 0) continue;
    const k = `${r.year}-${r.month}`;
    cont.set(k, (cont.get(k) ?? 0) + 1);
  }
  let melhor = 0;
  let melhorK: string | null = null;
  for (const [k, v] of cont) if (v > melhor) { melhor = v; melhorK = k; }
  const melhorMes = melhorK ? labelMes(Number(melhorK.split("-")[0]), Number(melhorK.split("-")[1])) : null;

  const meses = Array.from({ length: 12 }, (_, m) => {
    const n = cont.get(`${ano}-${m}`) ?? 0;
    const estado = n === 0 ? "vazio" : melhor > 0 && n >= melhor * 0.8 ? "fechado" : "parcial";
    return {
      mes: MONTHS_FULL[m]!, numeroDoMes: m + 1, lancamentos: n, estado,
      percentualDoMesMaisCompleto: melhor > 0 ? Math.round((n / melhor) * 100) : null,
    };
  });

  // Último mês do ano com lançamento: quais grupos ainda estão zerados.
  const ultimo = [...meses].reverse().find((m) => m.lancamentos > 0) ?? null;
  let gruposSemLancamento: string[] = [];
  if (ultimo) {
    const m0 = ultimo.numeroDoMes - 1;
    const { combined, customRows } = await mesCombinado(ctx, u.id, ano, m0);
    gruposSemLancamento = SCHEMA.filter((g) => {
      const temLinha = g.rows.some((r) => (combined[r.id] ?? 0) !== 0);
      const temCustom = customRows.some((cr) => cr.group_id === g.id && (combined[cr.id] ?? 0) !== 0);
      const temExtra = (combined[`__g_${g.id}`] ?? 0) !== 0;
      return !temLinha && !temCustom && !temExtra;
    }).map((g) => g.label);
  }

  const fechados = meses.filter((m) => m.estado === "fechado").map((m) => m.mes);
  const parciais = meses.filter((m) => m.estado === "parcial").map((m) => m.mes);
  const vazios = meses.filter((m) => m.estado === "vazio").map((m) => m.mes);

  return {
    titulo: `Completude dos lançamentos — ${u.nome} — ${ano}`,
    linhas: meses.map((m) => ({
      rotulo: m.mes,
      valor: m.lancamentos === 0 ? "vazio" : `${m.lancamentos} lançamento(s) · ${m.estado}`,
      bruto: m.lancamentos,
    })),
    dados: {
      unidade: u.nome, ano,
      mesMaisCompleto: melhorMes, lancamentosDoMesMaisCompleto: melhor,
      meses, fechados, parciais, vazios,
      ultimoMesComDados: ultimo?.mes ?? null,
      gruposSemLancamentoNoUltimoMes: gruposSemLancamento,
    },
    link: linkLancamentos(u.id, ano, ultimo ? ultimo.numeroDoMes - 1 : ctx.month),
    procedencia: {
      unidade: u.nome, periodo: String(ano),
      fonte: "Contagem de lançamentos por mês na tabela de Lançamentos",
      lancamentos: (data ?? []).length,
    },
  };
}

/* ================= ONDA 3 — ferramentas de financiamento ================= */

interface ParcelaRow {
  financiamento_id: string;
  nro: number;
  vencimento: string;
  amortizacao: number;
  encargos_remuneratorios: number;
  valor_parcela: number;
  status: string;
}

/** Contratos (qualquer status) da unidade, com os campos completos do cadastro. */
async function contratosDaUnidade(ctx: Ctx, unitId: string | null) {
  let q = ctx.supabase
    .from("financiamentos")
    .select("id, unit_id, label, nro_contrato, titular, banco, status, taxa_am, taxa_aa, cet_am, cet_aa, valor_financiado, valor_liberado, valor_iof, valor_tac, premio_seguro, juros_ajuste_carencia, data_liberacao, saldo_devedor, saldo_devedor_em, prazo_meses, data_ultimo_vencimento")
    .order("saldo_devedor", { ascending: false });
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) throw new ToolError(error.message);
  return data ?? [];
}

async function parcelasDe(ctx: Ctx, ids: string[]): Promise<ParcelaRow[]> {
  if (!ids.length) return [];
  const { data, error } = await ctx.supabase
    .from("financiamento_parcelas")
    .select("financiamento_id, nro, vencimento, amortizacao, encargos_remuneratorios, valor_parcela, status")
    .in("financiamento_id", ids)
    .order("vencimento")
    .limit(20000);
  if (error) throw new ToolError(error.message);
  return (data ?? []).map((p) => ({
    financiamento_id: p.financiamento_id,
    nro: Number(p.nro) || 0,
    vencimento: String(p.vencimento).slice(0, 10),
    amortizacao: Number(p.amortizacao) || 0,
    encargos_remuneratorios: Number(p.encargos_remuneratorios) || 0,
    valor_parcela: Number(p.valor_parcela) || 0,
    status: String(p.status),
  }));
}

// `dataBr` está definido junto das ferramentas de dívida, acima.


/** Um contrato específico: taxa, parcela, posição, saldo e término. */
export async function detalharContrato(
  ctx: Ctx,
  args: { unidade?: string | null; contrato: string },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const termo = limparTextoDeUsuario(args.contrato ?? "", 80);
  const q = norm(termo);
  const todos = await contratosDaUnidade(ctx, u.id);
  if (!todos.length) throw new ToolError("não há contratos de financiamento cadastrados nessa unidade");

  const nomeDe = (c: (typeof todos)[number]) => (c.label && String(c.label).trim()) || c.nro_contrato || "Contrato";
  const candidatos = q
    ? todos.filter((c) => {
        const alvos = [nomeDe(c), c.nro_contrato ?? "", c.banco ?? "", c.titular ?? ""].map(norm);
        return alvos.some((a) => a && (a.includes(q) || q.includes(a)));
      })
    : todos.filter((c) => c.status === "ativo");

  if (!candidatos.length) {
    throw new ToolError(
      `não encontrei o contrato "${termo}". Os contratos cadastrados são: ${todos.map((c) => limparTextoDeUsuario(nomeDe(c), 40)).join(", ")}`,
    );
  }
  if (candidatos.length > 1) {
    throw new ToolError(
      `há mais de um contrato que bate com "${termo}": ${candidatos.map((c) => limparTextoDeUsuario(nomeDe(c), 40)).join(", ")}. Qual deles?`,
    );
  }
  const c = candidatos[0]!;
  const parcelas = await parcelasDe(ctx, [c.id]);
  const abertas = parcelas.filter((p) => p.status === "a_pagar");
  const total = parcelas.length;
  const pagas = total - abertas.length;
  const proxima = abertas[0] ?? null;
  const jurosFuturos = abertas.reduce((s, p) => s + (p.valor_parcela - p.amortizacao), 0);
  const aPagar = abertas.reduce((s, p) => s + p.valor_parcela, 0);
  const saldo = Number(c.saldo_devedor) || 0;
  const posicao = total ? `parcela ${Math.min(pagas + 1, total)} de ${total}` : "cronograma não importado";
  const entrada = custoEntrada(c);

  return {
    titulo: `${limparTextoDeUsuario(nomeDe(c), 60)} — ${u.nome}`,
    linhas: [
      { rotulo: "Banco / titular", valor: `${limparTextoDeUsuario(c.banco ?? "—", 40)} · ${limparTextoDeUsuario(c.titular ?? "—", 40)}` },
      { rotulo: "Número do contrato", valor: limparTextoDeUsuario(c.nro_contrato ?? "—", 40) },
      { rotulo: "Taxa", valor: `${c.taxa_am === null ? "—" : pct(Number(c.taxa_am))} a.m. · ${c.taxa_aa === null ? "—" : pct(Number(c.taxa_aa))} a.a.` },
      { rotulo: "CET", valor: `${c.cet_am === null ? "—" : pct(Number(c.cet_am))} a.m. · ${c.cet_aa === null ? "—" : pct(Number(c.cet_aa))} a.a.` },
      { rotulo: "Crédito liberado", valor: brl(entrada.liberado), bruto: entrada.liberado },
      { rotulo: "Liberado em", valor: dataBr(c.data_liberacao) },
      { rotulo: "Valor financiado", valor: brl(entrada.financiado), bruto: entrada.financiado },
      { rotulo: "Custo de entrada", valor: `${brl(entrada.total)}${entrada.liberado > 0 ? ` (${pct(entrada.pctSobreLiberado)} do liberado)` : ""}`, bruto: entrada.total },
      { rotulo: "Parcela", valor: proxima ? brl(proxima.valor_parcela) : "—", bruto: proxima?.valor_parcela },
      { rotulo: "Posição", valor: posicao },
      { rotulo: "Saldo devedor", valor: brl(saldo), bruto: saldo },
      { rotulo: "Parcelas restantes", valor: String(abertas.length), bruto: abertas.length },
      { rotulo: "Juros ainda a pagar", valor: brl(jurosFuturos), bruto: jurosFuturos },
      { rotulo: "Último vencimento", valor: dataBr(c.data_ultimo_vencimento) },
    ],
    dados: {
      unidade: u.nome,
      contrato: limparTextoDeUsuario(nomeDe(c), 60),
      banco: limparTextoDeUsuario(c.banco ?? "", 40),
      titular: limparTextoDeUsuario(c.titular ?? "", 60),
      numero: limparTextoDeUsuario(c.nro_contrato ?? "", 40),
      status: c.status,
      taxaAm: c.taxa_am === null ? null : Number(c.taxa_am),
      taxaAa: c.taxa_aa === null ? null : Number(c.taxa_aa),
      cetAm: c.cet_am === null ? null : Number(c.cet_am),
      cetAa: c.cet_aa === null ? null : Number(c.cet_aa),
      valorFinanciado: entrada.financiado,
      creditoLiberado: entrada.liberado,
      dataLiberacao: c.data_liberacao,
      iof: entrada.iof,
      tac: entrada.tac,
      premioSeguro: entrada.seguro,
      jurosCarencia: entrada.jurosCarencia,
      custoDeEntrada: entrada.total,
      custoDeEntradaPctDoLiberado: entrada.pctSobreLiberado,
      parcelaAtual: proxima?.valor_parcela ?? null,
      parcelasTotais: total, parcelasPagas: pagas, parcelasRestantes: abertas.length,
      posicao, saldoDevedor: saldo, aPagarAteOFim: aPagar, jurosFuturos,
      ultimoVencimento: c.data_ultimo_vencimento,
      cronogramaImportado: total > 0,
    },
    link: { label: "Ver contrato", to: "/contas/cadastros", search: { fin: "1" } },
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Cadastro do contrato e cronograma de parcelas",
      lancamentos: total,
    },
  };
}

/** O que vence nos próximos N meses, separando amortização de juros. */
export async function cronogramaParcelas(
  ctx: Ctx,
  args: { unidade?: string | null; meses?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const n = Math.min(60, Math.max(1, Math.round(Number(args.meses) || 12)));
  const contratos = (await contratosDaUnidade(ctx, u.id)).filter((c) => c.status === "ativo");
  if (!contratos.length) throw new ToolError("não há contratos ativos nessa unidade");
  const parcelas = (await parcelasDe(ctx, contratos.map((c) => c.id))).filter((p) => p.status === "a_pagar");
  const nomeDe = new Map(contratos.map((c) => [c.id, (c.label && String(c.label).trim()) || c.nro_contrato || "Contrato"]));

  const inicio = ctx.year * 12 + ctx.month;
  const meses = Array.from({ length: n }, (_, i) => {
    const t = inicio + i;
    const year = Math.floor(t / 12);
    const m0 = ((t % 12) + 12) % 12;
    const doMes = parcelas.filter((p) => {
      const d = p.vencimento;
      return Number(d.slice(0, 4)) === year && Number(d.slice(5, 7)) - 1 === m0;
    });
    const totalMes = doMes.reduce((s, p) => s + p.valor_parcela, 0);
    const amort = doMes.reduce((s, p) => s + p.amortizacao, 0);
    return {
      mes: labelMes(year, m0), ano: year, numeroDoMes: m0 + 1,
      total: totalMes, amortizacao: amort, juros: totalMes - amort,
      parcelas: doMes.length,
      contratosVivos: new Set(doMes.map((p) => p.financiamento_id)).size,
      contratos: [...new Set(doMes.map((p) => nomeDe.get(p.financiamento_id) ?? ""))].map((x) => limparTextoDeUsuario(x, 40)),
    };
  });

  const totalPeriodo = meses.reduce((s, m) => s + m.total, 0);
  const amortPeriodo = meses.reduce((s, m) => s + m.amortizacao, 0);

  return {
    titulo: `Cronograma dos próximos ${n} meses — ${u.nome}`,
    linhas: [
      ...meses.map((m) => ({
        rotulo: `${m.mes} · ${m.contratosVivos} contrato(s)`,
        valor: `${brl(m.total)} (amort. ${brl(m.amortizacao)} · juros ${brl(m.juros)})`,
        bruto: m.total,
      })),
      { rotulo: "Total do período", valor: brl(totalPeriodo), bruto: totalPeriodo },
    ],
    dados: {
      unidade: u.nome, mesesConsiderados: n, meses,
      totalPeriodo, amortizacaoPeriodo: amortPeriodo, jurosPeriodo: totalPeriodo - amortPeriodo,
      contratosAtivos: contratos.length,
    },
    link: { label: "Ver na Projeção", to: "/contas/projecao" },
    procedencia: {
      unidade: u.nome, periodo: `${labelMes(ctx.year, ctx.month)} + ${n - 1} meses`,
      fonte: "Parcelas em aberto do cronograma de financiamento",
      lancamentos: parcelas.length,
    },
  };
}

/** Amortizações antecipadas já realizadas, agrupadas por lote. */
export async function historicoAmortizacoes(
  ctx: Ctx,
  args: { unidade?: string | null; ano?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const contratos = await contratosDaUnidade(ctx, u.id);
  const nomeDe = new Map(contratos.map((c) => [c.id, (c.label && String(c.label).trim()) || c.nro_contrato || "Contrato"]));
  const ano = args.ano === null || args.ano === undefined ? null : Math.round(Number(args.ano));

  let dados: { data_pagamento: string; valor_pago: number; parcelas_quitadas: number; desconto_juros_obtido: number; lote_id: string | null; financiamento_id: string }[] = [];
  if (contratos.length) {
    let q = ctx.supabase
      .from("financiamento_amortizacoes")
      .select("data_pagamento, valor_pago, parcelas_quitadas, desconto_juros_obtido, lote_id, financiamento_id")
      .in("financiamento_id", contratos.map((c) => c.id))
      .order("data_pagamento", { ascending: false });
    if (ano) q = q.gte("data_pagamento", `${ano}-01-01`).lte("data_pagamento", `${ano}-12-31`);
    const { data, error } = await q;
    if (error) throw new ToolError(error.message);
    dados = (data ?? []).map((a) => ({
      data_pagamento: String(a.data_pagamento).slice(0, 10),
      valor_pago: Number(a.valor_pago) || 0,
      parcelas_quitadas: Number(a.parcelas_quitadas) || 0,
      desconto_juros_obtido: Number(a.desconto_juros_obtido) || 0,
      lote_id: a.lote_id ?? null,
      financiamento_id: a.financiamento_id,
    }));
  }

  if (!dados.length) {
    return {
      titulo: `Amortizações antecipadas — ${u.nome}`,
      linhas: [{ rotulo: ano ? `Nenhuma amortização em ${ano}` : "Nenhuma amortização registrada", valor: "—" }],
      dados: {
        unidade: u.nome, ano, houveAmortizacao: false, operacoes: 0, totalAmortizado: 0,
        economiaTotal: 0, parcelasEliminadas: 0, ultimaAmortizacao: null, itens: [],
      },
      link: { label: "Ver dívida", to: "/contas/divida" },
      procedencia: {
        unidade: u.nome, periodo: ano ? String(ano) : "todo o histórico",
        fonte: "Registro de amortizações extraordinárias", lancamentos: 0,
      },
    };
  }

  const grupos = new Map<string, typeof dados>();
  for (const a of dados) {
    const k = a.lote_id ?? `solo:${a.data_pagamento}:${a.financiamento_id}`;
    const at = grupos.get(k) ?? [];
    at.push(a);
    grupos.set(k, at);
  }
  const itens = [...grupos.entries()]
    .map(([k, lista]) => ({
      lote: k.startsWith("solo:") ? null : k,
      data: lista[0]!.data_pagamento,
      dataBr: dataBr(lista[0]!.data_pagamento),
      valorPago: lista.reduce((s, a) => s + a.valor_pago, 0),
      parcelasEliminadas: lista.reduce((s, a) => s + a.parcelas_quitadas, 0),
      economia: lista.reduce((s, a) => s + a.desconto_juros_obtido, 0),
      contratos: [...new Set(lista.map((a) => nomeDe.get(a.financiamento_id) ?? "Contrato"))].map((x) => limparTextoDeUsuario(x, 40)),
      emLote: lista.length > 1,
    }))
    .sort((a, b) => b.data.localeCompare(a.data));

  const totalAmortizado = itens.reduce((s, i) => s + i.valorPago, 0);
  const economiaTotal = itens.reduce((s, i) => s + i.economia, 0);
  const parcelasEliminadas = itens.reduce((s, i) => s + i.parcelasEliminadas, 0);

  return {
    titulo: `Amortizações antecipadas — ${u.nome}${ano ? ` — ${ano}` : ""}`,
    linhas: [
      ...itens.map((i) => ({
        rotulo: `${i.dataBr} · ${i.contratos.join(", ")}${i.emLote ? " (lote)" : ""}`,
        valor: `${brl(i.valorPago)} · ${i.parcelasEliminadas} parcela(s) · economia ${brl(i.economia)}`,
        bruto: i.valorPago,
      })),
      { rotulo: "Total amortizado", valor: brl(totalAmortizado), bruto: totalAmortizado },
      { rotulo: "Economia acumulada", valor: brl(economiaTotal), bruto: economiaTotal },
    ],
    dados: {
      unidade: u.nome, ano, houveAmortizacao: true,
      operacoes: itens.length, totalAmortizado, economiaTotal, parcelasEliminadas,
      ultimaAmortizacao: itens[0] ?? null, itens,
    },
    link: { label: "Ver dívida", to: "/contas/divida" },
    procedencia: {
      unidade: u.nome, periodo: ano ? String(ano) : "todo o histórico",
      fonte: "Registro de amortizações extraordinárias", lancamentos: dados.length,
    },
  };
}

/** Quanto a dívida custa: taxa, juros dentro da parcela e juros futuros. */
export async function custoDaDivida(ctx: Ctx, args: { unidade?: string | null }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const contratos = (await contratosDaUnidade(ctx, u.id)).filter((c) => c.status === "ativo");
  if (!contratos.length) throw new ToolError("não há contratos ativos nessa unidade");
  const parcelas = await parcelasDe(ctx, contratos.map((c) => c.id));

  const itens = contratos
    .map((c) => {
      const abertas = parcelas.filter((p) => p.financiamento_id === c.id && p.status === "a_pagar");
      const proxima = abertas[0] ?? null;
      const jurosParcela = proxima ? proxima.valor_parcela - proxima.amortizacao : 0;
      const jurosFuturos = abertas.reduce((s, p) => s + (p.valor_parcela - p.amortizacao), 0);
      return {
        contrato: limparTextoDeUsuario((c.label && String(c.label).trim()) || c.nro_contrato || "Contrato", 60),
        banco: limparTextoDeUsuario(c.banco ?? "", 40),
        taxaAm: c.taxa_am === null ? null : Number(c.taxa_am),
        taxaAa: c.taxa_aa === null ? null : Number(c.taxa_aa),
        saldoDevedor: Number(c.saldo_devedor) || 0,
        parcelaMensal: proxima?.valor_parcela ?? 0,
        jurosNaParcela: jurosParcela,
        jurosNaParcelaPercentual: proxima && proxima.valor_parcela > 0 ? (jurosParcela / proxima.valor_parcela) * 100 : null,
        jurosFuturos,
        parcelasRestantes: abertas.length,
      };
    })
    .sort((a, b) => (b.taxaAa ?? (b.taxaAm ?? 0) * 12) - (a.taxaAa ?? (a.taxaAm ?? 0) * 12));

  const jurosFuturosTotal = itens.reduce((s, i) => s + i.jurosFuturos, 0);
  const jurosMes = itens.reduce((s, i) => s + i.jurosNaParcela, 0);
  const parcelaMes = itens.reduce((s, i) => s + i.parcelaMensal, 0);
  const saldoTotal = itens.reduce((s, i) => s + i.saldoDevedor, 0);
  const custoMedioAm = saldoTotal > 0
    ? itens.reduce((s, i) => s + (i.taxaAm ?? 0) * i.saldoDevedor, 0) / saldoTotal
    : 0;

  return {
    titulo: `Custo da dívida — ${u.nome}`,
    linhas: [
      ...itens.map((i) => ({
        rotulo: `${i.contrato} · ${i.taxaAm === null ? "—" : pct(i.taxaAm)} a.m.${i.taxaAa === null ? "" : ` / ${pct(i.taxaAa)} a.a.`}`,
        valor: `juros ${brl(i.jurosNaParcela)}/mês${i.jurosNaParcelaPercentual === null ? "" : ` (${pct(i.jurosNaParcelaPercentual)} da parcela)`} · futuros ${brl(i.jurosFuturos)}`,
        bruto: i.jurosFuturos,
      })),
      { rotulo: "Juros dentro da parcela do mês", valor: brl(jurosMes), bruto: jurosMes },
      { rotulo: "Juros futuros totais", valor: brl(jurosFuturosTotal), bruto: jurosFuturosTotal },
      { rotulo: "Custo médio ponderado a.m.", valor: pct(custoMedioAm), bruto: custoMedioAm },
    ],
    dados: {
      unidade: u.nome, contratos: itens,
      parcelaMensalTotal: parcelaMes, jurosNoMes: jurosMes,
      jurosPercentualDaParcela: parcelaMes > 0 ? (jurosMes / parcelaMes) * 100 : null,
      jurosFuturosTotal, saldoTotal, custoMedioAm,
      maisCaro: itens[0]?.contrato ?? null,
    },
    link: { label: "Ver dívida", to: "/contas/divida" },
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Contratos ativos e composição das parcelas em aberto",
      lancamentos: contratos.length,
    },
  };
}

/* ========= ONDA 4 — cadastros, projeção e operação ========= */

/** Despesas fixas cadastradas (locação, IPTU e demais fixas). */
export async function listarDespesasFixas(
  ctx: Ctx,
  args: { unidade?: string | null; tipo?: string | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const extras = await loadExtras(ctx.supabase, u.id);
  const tipo = args.tipo === "locacao" || args.tipo === "iptu" || args.tipo === "outras" ? args.tipo : "todas";
  const kindsFixos: ExtraKind[] = ["locacao", "iptu", "fixa"];
  const itens = extras
    .filter((e) => kindsFixos.includes(e.kind as ExtraKind))
    .filter((e) =>
      tipo === "todas" ? true : tipo === "outras" ? e.kind === "fixa" : e.kind === tipo,
    )
    .map((e) => ({
      nome: limparTextoDeUsuario(e.label),
      tipo: KIND_LABEL[e.kind as ExtraKind] ?? e.kind,
      valorMensal: effectiveMonthlyValue(e, ctx.year, ctx.month),
      valorCadastrado: Number(e.monthly_value) || 0,
      inicio: `${MONTHS_FULL[Math.max(0, Math.min(11, e.start_month))]}/${e.start_year}`,
      fim: e.end_year ? `${MONTHS_FULL[Math.max(0, Math.min(11, e.end_month ?? 0))]}/${e.end_year}` : "sem prazo",
      vigenteNoMes: effectiveMonthlyValue(e, ctx.year, ctx.month) !== 0,
    }))
    .sort((a, b) => b.valorMensal - a.valorMensal);

  const total = itens.reduce((s, i) => s + i.valorMensal, 0);
  return {
    titulo: `Despesas fixas — ${u.nome}`,
    linhas: itens.length
      ? [
          ...itens.map((i) => ({ rotulo: `${i.nome} · ${i.tipo} (${i.inicio} → ${i.fim})`, valor: brl(i.valorMensal), bruto: i.valorMensal })),
          { rotulo: "Total mensal vigente", valor: brl(total), bruto: total },
        ]
      : [{ rotulo: "Nenhuma despesa fixa cadastrada", valor: "—" }],
    dados: { unidade: u.nome, tipo, quantidade: itens.length, itens, totalMensal: total, mesDeReferencia: labelMes(ctx.year, ctx.month) },
    link: { label: "Ver cadastros", to: "/contas/cadastros" },
    procedencia: {
      unidade: u.nome, periodo: labelMes(ctx.year, ctx.month),
      fonte: "Cadastro de despesas fixas (locação, IPTU e fixas)", lancamentos: itens.length,
    },
  };
}

/** Investimentos cadastrados e como caem ao longo dos meses. */
export async function listarInvestimentos(
  ctx: Ctx,
  args: { unidade?: string | null; ano?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const ano = Math.round(Number(args.ano) || ctx.year);
  const extras = await loadExtras(ctx.supabase, u.id);
  const invest = extras.filter((e) => e.kind === "investimento");

  const itens = invest.map((e) => {
    const porMes = Array.from({ length: 12 }, (_, m) => ({
      mes: MONTHS_FULL[m]!, valor: effectiveMonthlyValue(e, ano, m),
    })).filter((x) => x.valor !== 0);
    const parcelas = e.installments_total ?? null;
    const valorTotal = parcelas ? (Number(e.monthly_value) || 0) * parcelas : Number(e.monthly_value) || 0;
    return {
      nome: limparTextoDeUsuario(e.label),
      valorMensal: Number(e.monthly_value) || 0,
      parcelas, valorTotal,
      inicio: `${MONTHS_FULL[Math.max(0, Math.min(11, e.start_month))]}/${e.start_year}`,
      noAno: porMes, totalNoAno: porMes.reduce((s, x) => s + x.valor, 0),
    };
  }).sort((a, b) => b.valorTotal - a.valorTotal);

  const totalAno = itens.reduce((s, i) => s + i.totalNoAno, 0);
  return {
    titulo: `Investimentos — ${u.nome} — ${ano}`,
    linhas: itens.length
      ? [
          ...itens.map((i) => ({
            rotulo: `${i.nome}${i.parcelas ? ` (${i.parcelas}x de ${brl(i.valorMensal)})` : ""} · início ${i.inicio}`,
            valor: `${brl(i.valorTotal)} · ${brl(i.totalNoAno)} em ${ano}`,
            bruto: i.valorTotal,
          })),
          { rotulo: `Total em ${ano}`, valor: brl(totalAno), bruto: totalAno },
        ]
      : [{ rotulo: "Nenhum investimento cadastrado", valor: "—" }],
    dados: { unidade: u.nome, ano, quantidade: itens.length, itens, totalNoAno: totalAno },
    link: { label: "Ver cadastros", to: "/contas/cadastros" },
    procedencia: {
      unidade: u.nome, periodo: String(ano),
      fonte: "Cadastro de investimentos", lancamentos: itens.length,
    },
  };
}

/** Projeção simples pela média dos meses COM lançamento. */
export async function projecaoSimples(
  ctx: Ctx,
  args: { unidade?: string | null; meses?: number | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const n = Math.min(24, Math.max(1, Math.round(Number(args.meses) || 6)));
  const janela = await janelaMeses(ctx, u.id, ctx.year, ctx.month, 12);
  // BASE = meses FECHADOS (resultado_congelado). Mês aberto é mês sendo
  // preenchido: um mês com receita zero e despesa lançada envenenava a média.
  const { fetchMesesFechados } = await import("../mesesFechados.server");
  const anos = [...new Set(janela.map((j) => j.year))];
  const fechados = await fetchMesesFechados(ctx.supabase, u.id, anos);
  const base = baseDaProjecao(janela, fechados);
  if (base.semBase) throw new ToolError(SEM_BASE_FECHADA);
  const comDados = base.usados;

  const media = (pick: (r: (typeof comDados)[number]["resumo"]) => number) =>
    comDados.reduce((s, j) => s + pick(j.resumo), 0) / comDados.length;
  // A média usa só o recorrente: a receita operacional. Entrada extra com
  // vigência é projetada pela vigência; avulso de uma vez só não é esticado.
  const receita = mediaRecorrente(comDados.map((j) => ({ receita: j.resumo.receitaBruta, entradas: j.entradas })));
  const fora = avulsosForaDaMedia(comDados.map((j) => ({ receita: j.resumo.receitaBruta, entradas: j.entradas })));
  const ressalvaFora = ressalvaForaDaMedia(fora);
  const despesa = media((r) => r.despesaTotal);
  // Resultado médio sobre a receita já limpa do avulso (senão o avulso voltaria
  // pela porta dos fundos, dentro do resultado).
  const resultado = receita - despesa;
  // A projeção não tem receita líquida média (as deduções não são reprojetadas): a margem
  // projetada continua sobre o faturamento médio, como hoje — não é a `margem` de calcMonth (D4).
  const margem = receita !== 0 ? (resultado / receita) * 100 : 0;

  const meses = Array.from({ length: n }, (_, i) => {
    const t = ctx.year * 12 + ctx.month + i + 1;
    const y = Math.floor(t / 12);
    const m0 = ((t % 12) + 12) % 12;
    return { mes: labelMes(y, m0), faturamento: receita, despesaTotal: despesa, resultado, margem };
  });
  const poucoConfiavel = base.fragil;
  const mesesUsados = comDados.map((j) => labelMes(j.year, j.month));

  return {
    titulo: `Projeção dos próximos ${n} meses — ${u.nome}`,
    linhas: [
      { rotulo: "Faturamento médio/mês", valor: brl(receita), bruto: receita },
      { rotulo: "Despesa média/mês", valor: brl(despesa), bruto: despesa },
      { rotulo: "Resultado médio/mês", valor: brl(resultado), bruto: resultado },
      { rotulo: "Margem média", valor: pct(margem), bruto: margem },
      { rotulo: `Resultado acumulado em ${n} meses`, valor: brl(resultado * n), bruto: resultado * n },
      { rotulo: "Meses usados na média", valor: `${comDados.length} — ${mesesUsados.join(" · ")}`, bruto: comDados.length },
    ],
    dados: {
      unidade: u.nome, mesesProjetados: n,
      mesesNaMedia: comDados.length,
      mesesConsiderados: mesesUsados,
      poucoConfiavel,
      ressalva: poucoConfiavel ? avisoBaseFragil(comDados.length) : null,
      foraDaMedia: fora,
      mediaFaturamento: receita, mediaDespesa: despesa, mediaResultado: resultado, mediaMargem: margem,
      resultadoAcumulado: resultado * n,
      meses,
    },
    ressalvas: [
      `Base: ${comDados.length} ${comDados.length === 1 ? "mês fechado" : "meses fechados"} — ${mesesUsados.join(" · ")}.`,
      ...(poucoConfiavel ? [avisoBaseFragil(comDados.length)] : []),
      ...(ressalvaFora ? [ressalvaFora] : []),
    ],
    link: { label: "Ver na Projeção", to: "/contas/projecao" },
    procedencia: {
      unidade: u.nome, periodo: `média de ${comDados.length} mês(es) fechado(s): ${mesesUsados.join(" · ")}`,
      fonte: "Média dos meses FECHADOS no DRE", lancamentos: comDados.length,
    },
  };
}

/** Pacote de fechamento — os MESMOS números do e-mail mensal. */
export async function fechamentoDoMes(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; socio?: string | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  const { computeFechamento } = await import("../email/fechamento.server");

  const alvos = u.id ? [{ id: u.id, name: u.nome }] : await unidades(ctx);
  if (!alvos.length) throw new ToolError("não tenho acesso a nenhuma unidade com o seu usuário");
  const fechamentos = await Promise.all(alvos.map((a) => computeFechamento(ctx.supabase, a.id, args.ano, m0)));

  const somar = (pick: (f: (typeof fechamentos)[number]) => number) => fechamentos.reduce((s, f) => s + pick(f), 0);
  const faturamento = somar((f) => f.faturamento);
  const despesaTotal = somar((f) => f.despesa);
  const resultado = somar((f) => f.resultado);
  // A escada vem do `FechamentoResumo` com os nomes de `MonthSummary` (despesaOp/amortExtra/saidaCaixa morreram).
  const receitaLiquida = somar((f) => f.receitaLiquida);
  const ebitda = somar((f) => f.ebitda);
  const abaixoDaLinha = somar((f) => f.abaixoDaLinha);
  // D4: margem sobre a receita LÍQUIDA — uma unidade usa a do fechamento; a rede recalcula sobre a soma
  const margem = fechamentos.length === 1
    ? fechamentos[0]!.margem
    : receitaLiquida > 0 ? (resultado / receitaLiquida) * 100 : 0;
  const compl = await completudeDoMes(ctx, u.id, args.ano, m0);

  return {
    titulo: `Fechamento — ${u.nome} — ${labelMes(args.ano, m0)}`,
    linhas: [
      { rotulo: "Faturamento", valor: brl(faturamento), bruto: faturamento },
      { rotulo: "Receita líquida", valor: brl(receitaLiquida), bruto: receitaLiquida },
      { rotulo: "EBITDA", valor: brl(ebitda), bruto: ebitda },
      { rotulo: "Despesa total", valor: brl(despesaTotal), bruto: despesaTotal },
      { rotulo: "Resultado", valor: brl(resultado), bruto: resultado },
      { rotulo: "Margem", valor: pct(margem), bruto: margem },
      { rotulo: "Abaixo da linha (caixa)", valor: brl(abaixoDaLinha), bruto: abaixoDaLinha },
    ],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      faturamento, receitaLiquida, ebitda, despesaTotal, resultado, margem, abaixoDaLinha,
      unidadesConsideradas: fechamentos.map((f) => ({
        unidade: f.unitName, faturamento: f.faturamento, despesa: f.despesa,
        resultado: f.resultado, margem: f.margem,
        receitaLiquida: f.receitaLiquida, ebitda: f.ebitda, abaixoDaLinha: f.abaixoDaLinha,
      })),
      mesmoConteudoDoEmailDeFechamento: true,
      completude: compl,
    },
    link: linkLancamentos(u.id, args.ano, m0),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Motor de fechamento do e-mail mensal (mesmo cálculo do DRE)",
      lancamentos: compl.lancamentos,
    },
  };
}

/** Participação dos sócios no resultado do mês. Papéis de leitura só veem a própria. */
export async function participacaoSocio(
  ctx: Ctx,
  args: { unidade?: string | null; ano: number; mes: number; socio?: string | null },
): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const m0 = mesHumanoParaIndex(args.mes);
  if (!u.id) throw new ToolError("A participação de sócio é por unidade. Qual unidade você quer ver?", { faltaParametro: true });

  const { computeFechamento } = await import("../email/fechamento.server");
  const f = await computeFechamento(ctx.supabase, u.id, args.ano, m0);

  const { data: links, error } = await ctx.supabase
    .from("user_units")
    .select("user_id, participation_pct, cota_espelha_de")
    .eq("unit_id", u.id);
  if (error) throw new ToolError(error.message);
  const ids = (links ?? []).map((l) => l.user_id as string);
  const { data: profs } = ids.length
    ? await ctx.supabase.from("profiles").select("id, display_name").in("id", ids)
    : { data: [] as { id: string; display_name: string | null }[] };
  const nome = new Map((profs ?? []).map((p) => [p.id, p.display_name ?? "—"]));

  // RECORTE OBRIGATÓRIO: viewer e sócio investidor só enxergam a própria fatia.
  const soMinha = ctx.papel === "viewer" || ctx.papel === "socio_investidor";
  const todos = (links ?? []).map((l) => ({
    userId: l.user_id as string,
    socio: limparTextoDeUsuario(nome.get(l.user_id as string) ?? "—", 60),
    participacaoPercentual: Number(l.participation_pct) || 0,
    valor: (f.resultado * (Number(l.participation_pct) || 0)) / 100,
    // Cota espelhada: continua listada, mas NÃO entra na soma da unidade.
    cotaEspelhada: Boolean((l as { cota_espelha_de?: string | null }).cota_espelha_de),
  }));
  const somaParticipacoes = somarParticipacoes(
    (links ?? []).map((l) => ({
      userId: l.user_id as string,
      participationPct: Number(l.participation_pct) || 0,
      cotaEspelhaDe: (l as { cota_espelha_de?: string | null }).cota_espelha_de ?? null,
    })),
  );
  let itens = soMinha ? todos.filter((t) => t.userId === ctx.userId) : todos;

  // FILTRO POR NOME: só para quem já pode ver todos. Para papel de leitura o
  // recorte acima é soberano — pedir pelo nome de outro sócio não abre nada.
  const alvo = (args.socio ?? "").trim().toLowerCase();
  if (alvo && !soMinha) {
    const bate = itens.filter((t) => t.socio.toLowerCase().includes(alvo));
    if (!bate.length) {
      throw new ToolError(`não achei um sócio com esse nome nessa unidade. Quem exatamente você quer ver?`, { faltaParametro: true });
    }
    itens = bate;
  }
  itens.sort((a, b) => b.participacaoPercentual - a.participacaoPercentual);

  if (soMinha && !itens.length) {
    throw new ToolError("você não tem participação cadastrada nessa unidade");
  }

  return {
    titulo: `Participação no resultado — ${u.nome} — ${labelMes(args.ano, m0)}`,
    linhas: [
      { rotulo: "Resultado do mês", valor: brl(f.resultado), bruto: f.resultado },
      ...itens.map((i) => ({
        rotulo: `${soMinha ? "Sua parte" : i.socio} (${pct(i.participacaoPercentual)})`,
        valor: brl(i.valor), bruto: i.valor,
      })),
    ],
    dados: {
      unidade: u.nome, ano: args.ano, mes: MONTHS_FULL[m0],
      resultadoDoMes: f.resultado,
      escopo: soMinha ? "apenas a participação do próprio usuário" : "todos os sócios da unidade",
      somaDasParticipacoes: somaParticipacoes,
      participacoes: itens.map(({ userId: _id, ...resto }) => resto),
      completude: await completudeDoMes(ctx, u.id, args.ano, m0),
    },
    link: linkLancamentos(u.id, args.ano, m0),
    procedencia: {
      unidade: u.nome, periodo: labelMes(args.ano, m0),
      fonte: "Resultado do mês (motor de fechamento) × participação cadastrada",
      lancamentos: itens.length,
    },
  };
}

/** O que foi importado do EVO e quando. */
export async function statusIntegracaoEvo(ctx: Ctx, args: { unidade?: string | null }): Promise<ToolOutput> {
  const u = await resolverUnidade(ctx, args.unidade);
  const alvos = u.id ? [{ id: u.id, name: u.nome }] : await unidades(ctx);
  if (!alvos.length) throw new ToolError("não tenho acesso a nenhuma unidade com o seu usuário");

  const porUnidade = await Promise.all(
    alvos.map(async (a) => {
      const ler = async (tabela: "evo_sales_dump" | "evo_deposit_dump") => {
        const { data, error } = await ctx.supabase
          .from(tabela)
          .select("dumped_at, competence_date")
          .eq("unit_id", a.id)
          .order("dumped_at", { ascending: false })
          .limit(10000);
        if (error) throw new ToolError(error.message);
        const linhas = data ?? [];
        const meses = new Set(
          linhas
            .map((r) => (r.competence_date ? String(r.competence_date).slice(0, 7) : null))
            .filter((x): x is string => !!x),
        );
        return {
          registros: linhas.length,
          ultimoDump: linhas[0]?.dumped_at ? String(linhas[0].dumped_at) : null,
          meses: [...meses].sort(),
        };
      };
      const [vendas, depositos] = await Promise.all([ler("evo_sales_dump"), ler("evo_deposit_dump")]);
      const mesesComDado = new Set([...vendas.meses, ...depositos.meses]);
      const semImportacao = Array.from({ length: ctx.month + 1 }, (_, m) => `${ctx.year}-${String(m + 1).padStart(2, "0")}`)
        .filter((k) => !mesesComDado.has(k))
        .map((k) => labelMes(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1));
      return {
        unidade: a.name,
        vendas: { registros: vendas.registros, ultimoDump: vendas.ultimoDump },
        depositos: { registros: depositos.registros, ultimoDump: depositos.ultimoDump },
        ultimaImportacao: [vendas.ultimoDump, depositos.ultimoDump].filter(Boolean).sort().reverse()[0] ?? null,
        mesesImportados: [...mesesComDado].sort(),
        mesesSemImportacaoNoAno: semImportacao,
        nuncaImportou: vendas.registros === 0 && depositos.registros === 0,
      };
    }),
  );

  return {
    titulo: `Integração EVO — ${u.nome}`,
    linhas: porUnidade.map((p) => ({
      rotulo: p.unidade,
      valor: p.nuncaImportou
        ? "nunca importado"
        : `${p.vendas.registros} venda(s) · ${p.depositos.registros} depósito(s) · último em ${p.ultimaImportacao ? dataBr(String(p.ultimaImportacao).slice(0, 10)) : "—"}`,
      bruto: p.vendas.registros + p.depositos.registros,
    })),
    dados: {
      unidade: u.nome, ano: ctx.year, unidades: porUnidade,
      alguemSemImportacao: porUnidade.some((p) => p.mesesSemImportacaoNoAno.length > 0),
    },
    link: { label: "Ver integração EVO", to: "/contas/integracao-evo" },
    procedencia: {
      unidade: u.nome, periodo: String(ctx.year),
      fonte: "Tabelas de importação do EVO (vendas e depósitos)",
      lancamentos: porUnidade.reduce((s, p) => s + p.vendas.registros + p.depositos.registros, 0),
    },
  };
}

/* --------------------------- catálogo declarado --------------------------- */



export const TOOL_NAMES = [
  "resumoDoMes",
  "linhaDoMes",
  "compararMeses",
  "compararUnidades",
  "serieHistorica",
  "posicaoDivida",
  "pagoAteAqui",
  "explicarCriterios",
  "explicarTermo",
  "simularAmortizacao",
  "planoDeAmortizacao",
  "listarContratos",
  "listarExtrasDoMes",
  "maioresVariacoes",
  "maioresDespesas",
  "detalharGrupo",
  "buscarLancamento",
  "completudeDoMes",
  "detalharContrato",
  "cronogramaParcelas",
  "historicoAmortizacoes",
  "custoDaDivida",
  "listarDespesasFixas",
  "listarInvestimentos",
  "projecaoSimples",
  "fechamentoDoMes",
  "participacaoSocio",
  "statusIntegracaoEvo",

] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export const TOOL_SPECS: { nome: ToolName; descricao: string; argumentos: string }[] = [
  { nome: "resumoDoMes", descricao: "Faturamento, despesa total, resultado líquido e margem de um mês.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12) }' },
  { nome: "linhaDoMes", descricao: "Valor de UMA linha ou grupo do DRE num mês (ex.: folha, aluguel, Folha e encargos, EBITDA). Quando o alvo é um GRUPO, já devolve a composição: cada linha, o peso dentro do grupo e os lançamentos avulsos nomeados. Serve para 'quanto tenho de folha' e para 'do que é feita a folha'.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), alvo: string }' },
  { nome: "compararMeses", descricao: "Compara a mesma linha em dois meses, com diferença absoluta e %.", argumentos: '{ unidade?: string, alvo: string, anoA: number, mesA: number (1-12), anoB: number, mesB: number (1-12) }' },
  { nome: "compararUnidades", descricao: "Compara uma linha entre unidades no mesmo mês, com total.", argumentos: '{ alvo: string, ano: number, mes: number (1-12), unidades?: string[] }' },
  { nome: "serieHistorica", descricao: "Os 12 meses de uma linha em um ano.", argumentos: '{ unidade?: string, alvo: string, ano: number }' },
  { nome: "pagoAteAqui", descricao: "O que JÁ FOI PAGO dos financiamentos até aqui: principal pago, juros pagos, mora, total debitado, quanto ainda falta pagar e o saldo devedor. Use para \"quanto já pagamos das dívidas?\", \"quanto já foi pago dos financiamentos?\", \"quanto já paguei no total, com e sem juros?\", \"total de parcelas pagas\", \"quanto do financiamento já quitamos?\". NÃO confunda com historicoAmortizacoes (que é sobre amortização ANTECIPADA, dinheiro extra colocado para comprar parcela futura): parcela paga no vencimento é pagoAteAqui.", argumentos: '{ unidade?: string }' },
  { nome: "explicarCriterios", descricao: "Explica COMO O MOTOR DECIDE o que amortizar: os quatro critérios de ataque, o que cada um otimiza e por que o padrão é quitar no menor prazo. É explicação de MÉTODO, sem número nenhum — não simula e não precisa de valor mensal. Use para \"qual é a estratégia de amortização mais rápida e por quê\", \"por que vencimento mais distante quita mais rápido\", \"qual a diferença entre os critérios\", \"como você escolhe o que amortizar\". Não use quando a pergunta for por um RESULTADO comparado ('qual jeito economiza mais?', 'qual critério quita antes?', 'compensa mais qual?') nem quando trouxer valor por mês ou prazo — isso é simularAmortizacao, que roda os critérios e compara com números.", argumentos: '{}' },
  { nome: "explicarTermo", descricao: "GLOSSÁRIO: explica O QUE SIGNIFICA uma palavra do M4 Contas (mora/encargos moratórios, encargos remuneratórios, CET, taxa a.m. e a.a., saldo devedor, valor financiado x liberado, IOF, TAC, prêmio do seguro, juros de ajuste de carência, desconto de juros, amortização antecipada, capitalização retida, reinvestir as parcelas liberadas, resultado congelado/mês fechado, resultado líquido, margem, extras/lançamentos avulsos, teto de saída, aporte). Use SEMPRE que a pergunta for \"o que é X\", \"o que significa X\", \"o que quer dizer X\", \"para que serve X\", \"me explica o que é X\" — mesmo que X também seja um campo com número, porque a ferramenta já devolve o número junto quando existe. NÃO use quando a pergunta pedir o VALOR (\"quanto eu tenho de mora?\", \"qual o saldo devedor?\", \"quanto de mora no FGI?\"): isso é pergunta de número e vai para as ferramentas de financiamento. Passe em `termo` a palavra perguntada, sem o \"o que é\".", argumentos: '{ termo: string }' },
  { nome: "posicaoDivida", descricao: "Saldo devedor, a pagar até o fim, juros futuros, custo médio a.m. e próxima quitação.", argumentos: '{ unidade?: string }' },
  { nome: "simularAmortizacao", descricao: "Simula amortização antecipada: modo valor fixo por mês (valorMensal) ou teto de saída mensal (tetoMensal = parcelas + amortização). Também responde a CONTA INVERSA (prazo alvo -> quanto por mês). Retorna quitação, antecipação, economia, saída no 1º mês, saída média, pico de saída e a linha do tempo de quitação dos contratos. PADRÃO: quando a pergunta NÃO trouxer critério nenhum (\"quando eu quito?\", \"quando acaba a dívida?\", \"o mais rápido possível\", \"menor prazo\"), NÃO informe estrategia — o motor escolhe sozinho o critério que quita no menor prazo (empate no mês -> o de menor saída total). PADRÃO de reinvestimento: reinvestir = true (as parcelas liberadas voltam para a amortização); só use reinvestir = false quando o usuário pedir (\"sem reinvestir\", \"sem usar as parcelas liberadas\"). MAPA DE INTENÇÃO -> estrategia (só quando pedida): economizar mais / gastar menos / maior economia = \"maior_desconto\"; aliviar a parcela / diminuir a parcela / sobrar mais por mês = \"maior_taxa\"; bola de neve / eliminar contratos pequenos primeiro = \"menor_saldo\". CONTA INVERSA: quando o usuário der um PRAZO ALVO em vez de um valor (\"quanto por mês para quitar em 12 meses?\", \"quanto preciso pagar por mês para zerar tudo até dezembro de 2027?\", \"dá para quitar em 18 meses?\"), NÃO informe valorMensal: preencha `prazoAlvoMeses` (número de meses, \"2 anos\" = 24) ou `mesAlvo` (\"AAAA-MM\"). O valor mensal vira a RESPOSTA e vem com uma tabela de sensibilidade de prazos vizinhos.", argumentos: '{ unidade?: string, modo?: "valor_fixo" | "teto_saida", valorMensal?: number, tetoMensal?: number, estrategia?: OMITIR quando o usuário não pedir critério (o motor escolhe o de menor prazo) | "mais_distante" (quitar mais rápido) | "maior_desconto" (economizar mais) | "maior_taxa" | "menor_saldo", reinvestir?: boolean (PADRÃO true — as parcelas liberadas voltam para a amortização; false só se o usuário pedir), faixas?: [{ mes: "AAAA-MM", valor: number }] (modo ESCALONADO: capacidade que MUDA a partir de cada mês — "80 mil por mês e 120 mil a partir de janeiro de 2027"), aportes?: [{ mes: "AAAA-MM", valor: number }] (dinheiro que entra UMA VEZ naquele mês — "mais 300 mil em dezembro") }. Escolha a estrategia pela INTENÇÃO do usuário SÓ quando ela for dita ("quando as dívidas acabam", "o mais rápido possível" e "menor prazo" NÃO contam — nesses casos omita o campo): "economizar mais", "gastar menos", "maior economia", "quanto eu economizo" -> "maior_desconto"; "aliviar a parcela", "diminuir a parcela" -> "maior_taxa"; "bola de neve", "quitar contrato por contrato" -> "menor_saldo". valorMensal e tetoMensal são NÚMEROS PUROS (80 mil = 80000)., prazoAlvoMeses?: number (CONTA INVERSA: quitar em N meses — o valorMensal passa a ser calculado), mesAlvo?: "AAAA-MM" (CONTA INVERSA: quitar até esse mês)' },
  { nome: "planoDeAmortizacao", descricao: "Devolve o plano de amortização executável: quais parcelas comprar, de quais contratos, por quanto — neste mês ou mês a mês até a quitação. Use para \"o que eu faço este mês?\", \"quais parcelas eu compro agora?\", \"me dá o plano passo a passo\", \"como está o plano de quitação?\", \"em que mês termino de pagar o CDC X4 e quanto vou ter gasto nele?\". Para o resumo de prazo/economia de um cenário, use simularAmortizacao. PADRÃO: quando a pergunta NÃO trouxer critério nenhum (\"quando eu quito?\", \"quando acaba a dívida?\", \"o mais rápido possível\", \"menor prazo\"), NÃO informe estrategia — o motor escolhe sozinho o critério que quita no menor prazo (empate no mês -> o de menor saída total). PADRÃO de reinvestimento: reinvestir = true (as parcelas liberadas voltam para a amortização); só use reinvestir = false quando o usuário pedir (\"sem reinvestir\", \"sem usar as parcelas liberadas\"). MAPA DE INTENÇÃO -> estrategia (só quando pedida): economizar mais / gastar menos / maior economia = \"maior_desconto\"; aliviar a parcela / diminuir a parcela / sobrar mais por mês = \"maior_taxa\"; bola de neve / eliminar contratos pequenos primeiro = \"menor_saldo\". CONTA INVERSA: quando o usuário der um PRAZO ALVO em vez de um valor (\"quanto por mês para quitar em 12 meses?\", \"quanto preciso pagar por mês para zerar tudo até dezembro de 2027?\", \"dá para quitar em 18 meses?\"), NÃO informe valorMensal: preencha `prazoAlvoMeses` (número de meses, \"2 anos\" = 24) ou `mesAlvo` (\"AAAA-MM\"). O valor mensal vira a RESPOSTA e vem com uma tabela de sensibilidade de prazos vizinhos.", argumentos: '{ unidade?: string, modo?: "valor_fixo" | "teto_saida" | "escalonado", valorMensal?: number, tetoMensal?: number, faixas?: [{ mes: "AAAA-MM", valor: number }] (escalonado), aportes?: [{ mes: "AAAA-MM", valor: number }] (aporte pontual), estrategia?: OMITIR no silêncio (o motor escolhe o de menor prazo) | "mais_distante" | "maior_desconto" | "maior_taxa" | "menor_saldo", reinvestir?: boolean (PADRÃO true — as parcelas liberadas voltam para a amortização; false só se o usuário pedir), escopo?: "mes_atual" (padrão — só as parcelas a comprar agora, agrupadas por contrato) | "completo" (mês a mês até a quitação), contrato?: string (filtra o plano para um contrato específico), usarPlanoVigente?: boolean (quando true IGNORA valorMensal/tetoMensal/estrategia e roda o PLANO OFICIAL salvo da unidade — use para "como está o plano de quitação?", "qual é o nosso plano?") }. valorMensal e tetoMensal são NÚMEROS PUROS (80 mil = 80000)., prazoAlvoMeses?: number (CONTA INVERSA: quitar em N meses — o valorMensal passa a ser calculado), mesAlvo?: "AAAA-MM" (CONTA INVERSA: quitar até esse mês)' },
  { nome: "listarContratos", descricao: "Contratos de financiamento ativos com taxa, saldo e parcelas restantes.", argumentos: '{ unidade?: string }' },
  { nome: "listarExtrasDoMes", descricao: "Lista os lançamentos extras (despesas e entradas avulsas ou parceladas) de um mês, com nome, tipo e valor de cada um. Use quando a pergunta for sobre 'extras', 'despesas extras', 'entradas extras', 'lançamentos avulsos', 'o que teve de diferente no mês' ou pedir a lista de itens em vez de um total.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), tipo?: "despesa" | "entrada" | "todos" }' },
  { nome: "maioresVariacoes", descricao: "Compara todas as linhas do DRE entre dois meses e mostra as que mais subiram e as que mais caíram. Use para 'por que o resultado caiu?', 'o que mudou de um mês para o outro?', 'o que subiu?'. O mês A é o de referência (antes) e o B é o comparado (depois).", argumentos: '{ unidade?: string, anoA: number, mesA: number (1-12), anoB: number, mesB: number (1-12), quantidade?: number }' },
  { nome: "maioresDespesas", descricao: "As maiores despesas de um mês, ordenadas, com o peso de cada uma. Use para 'onde mais gastamos?', 'quais as maiores despesas?'.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), quantidade?: number }' },
  { nome: "detalharGrupo", descricao: "Abre um grupo do DRE e lista todas as linhas dentro dele. Use para 'o que tem dentro de Folha e encargos?', 'detalha a ocupação'.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), grupo: string }' },
  { nome: "buscarLancamento", descricao: "Procura um termo livre entre as linhas do DRE e os lançamentos extras de um mês. Use quando a pergunta citar um nome que pode não ser uma linha oficial.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), termo: string }' },
  { nome: "completudeDoMes", descricao: "Mostra quais meses estão fechados, quais estão incompletos e o que falta lançar. Use para 'o que falta lançar?', 'quais meses estão fechados?', 'o mês está completo?'.", argumentos: '{ unidade?: string, ano?: number }' },
  { nome: "detalharContrato", descricao: "Abre UM contrato de financiamento: banco, titular, taxa, CET, parcela, posição (parcela N de M), saldo devedor, juros que faltam pagar e último vencimento. Use para 'como está o contrato do Santander?', 'quanto falta do contrato X?', 'qual a taxa daquele financiamento?'.", argumentos: '{ unidade?: string, contrato: string (nome, banco ou número do contrato) }' },
  { nome: "cronogramaParcelas", descricao: "O que vence nos próximos meses, mês a mês, separando amortização de juros e dizendo quantos contratos ainda estão vivos. Use para 'quanto vou pagar de financiamento nos próximos meses?', 'como fica o cronograma?', 'quanto disso é juro?'.", argumentos: '{ unidade?: string, meses?: number (padrão 12) }' },
  { nome: "historicoAmortizacoes", descricao: "Amortizações antecipadas já feitas, agrupadas por lote, com data, valor pago, parcelas eliminadas e economia. Diz também quando NÃO houve nenhuma. Use para 'quanto já amortizamos?', 'qual foi a última amortização?', 'quanto economizamos amortizando?'.", argumentos: '{ unidade?: string, ano?: number }' },
  { nome: "custoDaDivida", descricao: "Quanto a dívida custa: taxa de cada contrato, quanto da parcela do mês é juro, juros futuros totais e custo médio ponderado a.m. Use para 'quanto pago de juros?', 'qual contrato é mais caro?', 'qual o custo da dívida?'.", argumentos: '{ unidade?: string }' },
  { nome: "listarDespesasFixas", descricao: "Despesas fixas cadastradas (locação, IPTU e demais fixas) com valor mensal, início, fim e total vigente. Use para 'quais são as despesas fixas?', 'quanto pago de aluguel por mês?', 'o que é fixo aqui?'.", argumentos: '{ unidade?: string, tipo?: "locacao" | "iptu" | "outras" | "todas" }' },
  { nome: "listarInvestimentos", descricao: "Investimentos cadastrados, com parcelamento, valor total e quanto cai em cada mês do ano. Use para 'quais investimentos temos?', 'quanto ainda falta de investimento?', 'quanto investimos esse ano?'.", argumentos: '{ unidade?: string, ano?: number }' },
  { nome: "projecaoSimples", descricao: "Projeção dos próximos meses pela MÉDIA dos meses que têm lançamento (sem inventar cenário). Avisa quando a média usa poucos meses. Use para 'como fecha o ano?', 'quanto devo faturar nos próximos meses?', 'qual a tendência?'.", argumentos: '{ unidade?: string, meses?: number (padrão 6) }' },
  { nome: "fechamentoDoMes", descricao: "Pacote de fechamento do mês com os MESMOS números do e-mail mensal: faturamento, receita líquida, EBITDA, despesa total, resultado, margem e o abaixo da linha (principal, CAPEX e aportes). Use para 'como fechou o mês?', 'me dá o fechamento de março', 'o que foi no e-mail de fechamento?'.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12) }' },
  { nome: "participacaoSocio", descricao: "Participação dos sócios no resultado do mês. Papéis de leitura (viewer e sócio investidor) veem SOMENTE a própria fatia. Use para 'quanto é a minha parte?', 'quanto cada sócio recebe?', 'qual minha participação no resultado?', 'quanto é a parte do Fulano?'. Quando a pergunta citar o nome de um sócio, preencha `socio` com esse nome.", argumentos: '{ unidade?: string, ano: number, mes: number (1-12), socio?: string }' },
  { nome: "statusIntegracaoEvo", descricao: "O que foi importado do EVO e quando: registros de vendas e depósitos, data da última importação e meses do ano sem importação. Use para 'o EVO está atualizado?', 'quando foi a última importação?', 'faltou importar algum mês?'.", argumentos: '{ unidade?: string }' },

];

type Args = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : undefined);
const num = (v: unknown, fallback?: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(String(v).replace(/[^\d.-]/g, "")) : NaN;
  if (isFinite(n)) return n;
  if (fallback !== undefined) return fallback;
  throw new ToolError("argumento numérico inválido");
};
/**
 * Argumento monetário: aceita número, "80 mil", "R$ 80.000,00", "80k", "1,5 milhão".
 * Nunca confia no modelo — a normalização é feita aqui.
 */
const dinheiro = (v: unknown, rotulo: string, fallback?: number) => {
  const n = paraDinheiro(v);
  if (n === undefined) {
    if (fallback !== undefined) return fallback;
    throw new ToolError(erroDeValor(rotulo, v));
  }
  if (n === null) throw new ToolError(erroDeValor(rotulo, v));
  return n;
};

/** Executa a ferramenta escolhida pelo modelo. Mês chega 1-12 e é convertido dentro. */
export async function executarFerramenta(ctx: Ctx, nome: string, a: Args): Promise<ToolOutput> {
  // BARREIRA REAL: o prompt não é barreira. Nada executa sem papel suficiente.
  if (!podeUsarFerramenta(ctx.papel, nome)) {
    throw new ToolDeniedError(nome);
  }
  const mesAtualHumano = ctx.month + 1;
  switch (nome) {

    case "resumoDoMes":
      return resumoDoMes(ctx, { unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano) });
    case "linhaDoMes":
      return linhaDoMes(ctx, {
        unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        alvo: s(a.alvo) ?? "",
      });
    case "compararMeses":
      return compararMeses(ctx, {
        unidade: s(a.unidade), alvo: s(a.alvo) ?? "",
        anoA: num(a.anoA, ctx.year), mesA: num(a.mesA, mesAtualHumano),
        anoB: num(a.anoB, ctx.year), mesB: num(a.mesB, mesAtualHumano),
      });
    case "compararUnidades":
      return compararUnidades(ctx, {
        alvo: s(a.alvo) ?? "", ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        unidades: Array.isArray(a.unidades) ? (a.unidades as unknown[]).map(String) : null,
      });
    case "serieHistorica":
      return serieHistorica(ctx, { unidade: s(a.unidade), alvo: s(a.alvo) ?? "", ano: num(a.ano, ctx.year) });
    case "posicaoDivida":
      return posicaoDivida(ctx, { unidade: s(a.unidade) });
    case "simularAmortizacao":
      return simularAmortizacaoTool(ctx, {
        unidade: s(a.unidade), valorMensal: dinheiro(a.valorMensal, "valor mensal", 0),
        tetoMensal: dinheiro(a.tetoMensal, "teto mensal", 0), modo: s(a.modo),
        estrategia: s(a.estrategia), reinvestir: a.reinvestir === true,
        faixas: a.faixas, aportes: a.aportes,
        prazoAlvoMeses: Number(a.prazoAlvoMeses) || null, mesAlvo: s(a.mesAlvo),
      });
    case "planoDeAmortizacao":
      return planoDeAmortizacao(ctx, {
        unidade: s(a.unidade), valorMensal: dinheiro(a.valorMensal, "valor mensal", 0),
        tetoMensal: dinheiro(a.tetoMensal, "teto mensal", 0), modo: s(a.modo),
        estrategia: s(a.estrategia), reinvestir: a.reinvestir === true,
        escopo: s(a.escopo), contrato: s(a.contrato),
        usarPlanoVigente: a.usarPlanoVigente === true,
        faixas: a.faixas, aportes: a.aportes,
        prazoAlvoMeses: Number(a.prazoAlvoMeses) || null, mesAlvo: s(a.mesAlvo),
      });
    case "listarContratos":
      return listarContratos(ctx, { unidade: s(a.unidade) });
    case "listarExtrasDoMes":
      return listarExtrasDoMes(ctx, {
        unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        tipo: s(a.tipo),
      });
    case "maioresVariacoes":
      return maioresVariacoes(ctx, {
        unidade: s(a.unidade),
        anoA: num(a.anoA, ctx.year), mesA: num(a.mesA, mesAtualHumano === 1 ? 12 : mesAtualHumano - 1),
        anoB: num(a.anoB, ctx.year), mesB: num(a.mesB, mesAtualHumano),
        quantidade: num(a.quantidade, 5),
      });
    case "maioresDespesas":
      return maioresDespesas(ctx, {
        unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        quantidade: num(a.quantidade, 10),
      });
    case "detalharGrupo":
      return detalharGrupo(ctx, {
        unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        grupo: s(a.grupo) ?? s(a.alvo) ?? "",
      });
    case "buscarLancamento":
      return buscarLancamento(ctx, {
        unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano),
        termo: s(a.termo) ?? s(a.alvo) ?? "",
      });
    case "completudeDoMes":
      return completudeDoAno(ctx, { unidade: s(a.unidade), ano: num(a.ano, ctx.year) });

    case "detalharContrato":
      return detalharContrato(ctx, { unidade: s(a.unidade), contrato: s(a.contrato) ?? s(a.alvo) ?? s(a.termo) ?? "" });
    case "cronogramaParcelas":
      return cronogramaParcelas(ctx, { unidade: s(a.unidade), meses: num(a.meses, 12) });
    case "historicoAmortizacoes":
      return historicoAmortizacoes(ctx, {
        unidade: s(a.unidade),
        ano: a.ano === undefined || a.ano === null ? null : num(a.ano, ctx.year),
      });
    case "custoDaDivida":
      return custoDaDivida(ctx, { unidade: s(a.unidade) });
    case "listarDespesasFixas":
      return listarDespesasFixas(ctx, { unidade: s(a.unidade), tipo: s(a.tipo) ?? s(a.alvo) ?? null });
    case "listarInvestimentos":
      return listarInvestimentos(ctx, { unidade: s(a.unidade), ano: num(a.ano, ctx.year) });
    case "projecaoSimples":
      return projecaoSimples(ctx, { unidade: s(a.unidade), meses: num(a.meses, 6) });
    case "fechamentoDoMes":
      return fechamentoDoMes(ctx, { unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano) });
    case "participacaoSocio":
      return participacaoSocio(ctx, { unidade: s(a.unidade), ano: num(a.ano, ctx.year), mes: num(a.mes, mesAtualHumano), socio: s(a.socio) });
    case "statusIntegracaoEvo":
      return statusIntegracaoEvo(ctx, { unidade: s(a.unidade) });
    case "pagoAteAqui":
      return pagoAteAqui(ctx, { unidade: s(a.unidade) });
    case "explicarCriterios":
      return explicarCriterios(ctx);
    case "explicarTermo":
      return explicarTermo(ctx, { termo: s(a.termo) ?? s(a.alvo) ?? s(a.contrato) ?? "" });

    default:
      throw new ToolError(`ferramenta desconhecida: ${nome}`);
  }
}

/* ----------------------- catálogo e sugestões por papel ----------------------- */

/** Catálogo injetado no prompt: só o que aquele papel pode executar. */
export function specsPara(papel: PapelIA) {
  return TOOL_SPECS.filter((t) => podeUsarFerramenta(papel, t.nome));
}

const MES_HUMANO = (m0: number) => MONTHS_FULL[m0]!.toLowerCase();

/**
 * Perguntas clicáveis de próximo passo. São montadas por CÓDIGO a partir da
 * ferramenta que rodou e do papel — o modelo não inventa sugestão.
 */
export function sugestoesPara(
  papel: PapelIA,
  ferramenta: string | null,
  ctx: { year: number; month: number },
): string[] {
  const mes = MES_HUMANO(ctx.month);
  const ant = MES_HUMANO((ctx.month + 11) % 12);
  const cand: { q: string; tool: string }[] = [];

  switch (ferramenta) {
    case "resumoDoMes":
      cand.push(
        { q: `como foi ${ant} comparado com ${mes}?`, tool: "compararMeses" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
        { q: "como está a dívida da unidade?", tool: "posicaoDivida" },
        { q: `quanto gastamos de folha em ${mes}?`, tool: "linhaDoMes" },
      );
      break;
    case "linhaDoMes":
      cand.push(
        { q: `e em ${ant}?`, tool: "compararMeses" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
      );
      break;
    case "compararMeses":
      cand.push(
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
        { q: "compare as unidades neste mês", tool: "compararUnidades" },
      );
      break;
    case "listarExtrasDoMes":
      cand.push(
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `e em ${ant}?`, tool: "compararMeses" },
        { q: "como está a dívida da unidade?", tool: "posicaoDivida" },
      );
      break;
    case "posicaoDivida":
      cand.push(
        { q: "quais são os contratos ativos?", tool: "listarContratos" },
        { q: "quando as dívidas acabam se eu amortizar R$ 80 mil por mês?", tool: "simularAmortizacao" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
      );
      break;
    case "simularAmortizacao":
    case "listarContratos":
      cand.push(
        { q: "como está a posição da dívida hoje?", tool: "posicaoDivida" },
        { q: "quando as dívidas acabam se eu amortizar R$ 50 mil por mês?", tool: "simularAmortizacao" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
      );
      break;
    case "compararUnidades":
      cand.push(
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `e em ${ant}?`, tool: "compararMeses" },
        { q: "como está a dívida da unidade?", tool: "posicaoDivida" },
      );
      break;
    case "maioresVariacoes":
      cand.push(
        { q: `quais foram as maiores despesas de ${mes}?`, tool: "maioresDespesas" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
      );
      break;
    case "maioresDespesas":
      cand.push(
        { q: `o que mudou de ${ant} para ${mes}?`, tool: "maioresVariacoes" },
        { q: "o que tem dentro de Folha e encargos?", tool: "detalharGrupo" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
      );
      break;
    case "detalharGrupo":
      cand.push(
        { q: `quais foram as maiores despesas de ${mes}?`, tool: "maioresDespesas" },
        { q: `o que mudou de ${ant} para ${mes}?`, tool: "maioresVariacoes" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
      );
      break;
    case "buscarLancamento":
      cand.push(
        { q: `quais foram as maiores despesas de ${mes}?`, tool: "maioresDespesas" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
      );
      break;
    case "completudeDoMes":
      cand.push(
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `quais foram as maiores despesas de ${mes}?`, tool: "maioresDespesas" },
        { q: `o que mudou de ${ant} para ${mes}?`, tool: "maioresVariacoes" },
      );
      break;
    default:
      cand.push(
        { q: `como ficou o resultado de ${mes}?`, tool: "resumoDoMes" },
        { q: `quanto gastamos de folha em ${mes}?`, tool: "linhaDoMes" },
        { q: "como está a dívida da unidade?", tool: "posicaoDivida" },
        { q: `o que tivemos de despesas extras em ${mes}?`, tool: "listarExtrasDoMes" },
        { q: "quais são os contratos ativos?", tool: "listarContratos" },
      );
  }

  return cand
    .filter((c) => podeUsarFerramenta(papel, c.tool))
    .map((c) => c.q)
    .slice(0, 3);
}
