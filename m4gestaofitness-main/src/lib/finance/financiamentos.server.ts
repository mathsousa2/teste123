// Consultas de financiamento reaproveitáveis no servidor (telas + assistente de IA).
// Todas rodam com a sessão do usuário (RLS aplicado) — nunca service_role.
import type { Sb } from "./extras.server";
import type { SimContrato, SimParcela } from "./amortizacaoSim";
import { acumularPago, PAGO_ZERO, type PagoAteAqui } from "./pago";
import {
  hojeSaoPaulo, presumirBaixas, diasEntreDatas,
  DIAS_POSICAO_ENVELHECIDA, DIAS_PRESUNCAO_MAXIMA,
} from "./baixaPorVencimento";

export interface SimData {
  contratos: SimContrato[];
  parcelas: SimParcela[];
}

export async function loadSimData(supabase: Sb, unitId: string | null): Promise<SimData> {
  let q = supabase
    .from("financiamentos")
    .select(
      "id,label,titular,taxa_am,saldo_devedor_em,nro_contrato,prazo_meses,capitalizacao_valor,data_liberacao,data_contratacao",
    )
    .eq("status", "ativo");
  if (unitId) q = q.eq("unit_id", unitId);
  const { data: rows, error } = await q;
  if (error) throw new Error(error.message);
  const contratos: SimContrato[] = (rows ?? []).map((c) => ({
    id: c.id,
    label: c.label || c.nro_contrato,
    nro_contrato: c.nro_contrato,
    titular: c.titular,
    taxa_am: c.taxa_am === null ? null : Number(c.taxa_am),
    saldo_devedor_em: c.saldo_devedor_em,
    prazo_meses: c.prazo_meses === null ? null : Number(c.prazo_meses),
    capitalizacao: c.capitalizacao_valor === null ? 0 : Number(c.capitalizacao_valor),
    // A correção da TR do título retido corre desde a liberação do dinheiro.
    inicio: c.data_liberacao ?? c.data_contratacao ?? null,
  }));
  if (!contratos.length) return { contratos, parcelas: [] };

  const { data: ps, error: e2 } = await supabase
    .from("financiamento_parcelas")
    .select("financiamento_id,nro,vencimento,valor_parcela,saldo_atual")
    .in("financiamento_id", contratos.map((c) => c.id))
    .eq("status", "a_pagar")
    .order("vencimento")
    .limit(20000);
  if (e2) throw new Error(e2.message);
  const parcelas: SimParcela[] = (ps ?? []).map((p) => ({
    financiamento_id: p.financiamento_id,
    vencimento: String(p.vencimento).slice(0, 10),
    valor_parcela: Number(p.valor_parcela),
    saldo_atual: Number(p.saldo_atual),
    nro: p.nro === null ? null : Number(p.nro),
  }));
  return { contratos, parcelas };
}

export interface ResumoDivida {
  contratos: number;
  saldoTotal: number;
  aPagarTotal: number;
  jurosFuturos: number;
  custoMedioAm: number;
  cetMedioAm: number;
  proximaQuitacao: string | null;
  /** Nome do contrato que quita primeiro. */
  proximaQuitacaoLabel: string | null;
  /** Data do último vencimento entre todos os contratos ativos. */
  ultimoVencimento: string | null;
  ultimoVencimentoLabel: string | null;
  parcelaMes: number;
  amortMes: number;
  jurosMes: number;
  jaAmortizado: number;
  operacoes: number;
  parcelasEliminadas: number;
  valorEliminado: number;
  economia: number;
  /** Soma do valor liberado pelos bancos nos contratos ativos. */
  creditoLiberado: number;
  /** Soma de (financiado − liberado): IOF, TAC, seguro e juros de carência. */
  custoEntradaTotal: number;
  /** Soma da capitalização retida dos contratos ativos — volta ao caixa na liquidação. */
  capitalizacaoRetida: number;
  /* --- lado PAGO (histórico, inclui contratos já quitados) --- */
  pagoPrincipal: number;
  pagoJuros: number;
  pagoMora: number;
  pagoTotal: number;
  parcelasPagas: number;
  /** posição do documento do banco (maior `saldo_devedor_em`) — NÃO é "hoje" */
  posicaoEm: string | null;
  /* --- baixa por vencimento (presunção de leitura, nada é gravado) --- */
  /** Quantas parcelas foram presumidas pagas nesta leitura. */
  presumidasQtd: number;
  /** Soma do `valor_parcela` das presumidas (o que saiu do caixa). */
  presumidasValor: number;
  /** Saldo devedor SEM a presunção — a posição crua do documento do banco. */
  saldoSemPresuncao: number;
  /** Vencimento mais recente entre as presumidas. */
  presumidaUltimoVencimento: string | null;
  /* --- freio da presunção (idade da posição do banco) --- */
  /** Contratos ativos com posição a 45+ dias — a tela avisa. */
  posicoesEnvelhecidasQtd: number;
  /** Contratos a mais de 90 dias — a presunção foi SUSPENSA para eles. */
  presuncaoSuspensaQtd: number;
  /** Data da posição mais antiga entre os ativos. */
  posicaoMaisAntiga: string | null;
  /** Idade, em dias, da posição mais antiga. */
  posicaoMaisAntigaDias: number;
}

export async function loadResumoDivida(
  supabase: Sb,
  unitId: string | null,
  year: number,
  /** mês 0-indexed (janeiro = 0) */
  month: number,
  /** 'YYYY-MM-DD' em America/Sao_Paulo — injetável só para teste. */
  hoje: string = hojeSaoPaulo(),
): Promise<ResumoDivida> {
  let fq = supabase
    .from("financiamentos")
    .select("id, label, nro_contrato, saldo_devedor, saldo_devedor_em, taxa_am, cet_am, data_ultimo_vencimento, status, valor_liberado, valor_financiado, capitalizacao_valor")
    .eq("status", "ativo");
  if (unitId) fq = fq.eq("unit_id", unitId);
  const { data: contratos, error } = await fq;
  if (error) throw new Error(error.message);
  const ids = (contratos ?? []).map((c) => c.id);

  // EXCEÇÃO DELIBERADA AO FILTRO `status = "ativo"`:
  // o lado PAGO é histórico. No dia em que o primeiro contrato quitar, ele sai
  // da consulta de contratos ativos e o "já pago" ENCOLHERIA — o histórico
  // andaria para trás. Por isso os acumuladores do lado pago (e as
  // amortizações já feitas) percorrem TODOS os contratos da unidade,
  // inclusive os quitados. Os números para a frente seguem só nos ativos.
  let hq = supabase.from("financiamentos").select("id");
  if (unitId) hq = hq.eq("unit_id", unitId);
  const { data: todosContratos, error: hErr } = await hq;
  if (hErr) throw new Error(hErr.message);
  const idsHistorico = (todosContratos ?? []).map((c) => c.id);

  const vazio: ResumoDivida = {
    contratos: 0, saldoTotal: 0, aPagarTotal: 0, jurosFuturos: 0,
    custoMedioAm: 0, cetMedioAm: 0, proximaQuitacao: null, proximaQuitacaoLabel: null,
    ultimoVencimento: null, ultimoVencimentoLabel: null,
    parcelaMes: 0, amortMes: 0, jurosMes: 0,
    jaAmortizado: 0, operacoes: 0, parcelasEliminadas: 0, valorEliminado: 0, economia: 0,
    creditoLiberado: 0, custoEntradaTotal: 0, capitalizacaoRetida: 0,
    ...PAGO_ZERO, posicaoEm: null,
    presumidasQtd: 0, presumidasValor: 0, saldoSemPresuncao: 0, presumidaUltimoVencimento: null,
    posicoesEnvelhecidasQtd: 0, presuncaoSuspensaQtd: 0, posicaoMaisAntiga: null, posicaoMaisAntigaDias: 0,
  };
  if (ids.length === 0 && idsHistorico.length === 0) return vazio;

  const { data: parcelas, error: pErr } = idsHistorico.length
    ? await supabase
      .from("financiamento_parcelas")
      .select("id, financiamento_id, vencimento, valor_parcela, amortizacao, status, encargos_remuneratorios, encargos_moratorios, total_pago, saldo_atual")
      .in("financiamento_id", idsHistorico)
      .limit(50000)
    : { data: [] as never[], error: null };
  if (pErr) throw new Error(pErr.message);

  const { data: amorts, error: aErr } = idsHistorico.length
    ? await supabase
      .from("financiamento_amortizacoes")
      .select("valor_pago, desconto_juros_obtido")
      .in("financiamento_id", idsHistorico)
    : { data: [] as never[], error: null };
  if (aErr) throw new Error(aErr.message);

  const n = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : 0);
  // mês 0-indexed -> mês de calendário na chave `YYYY-MM`
  const mesRef = `${year}-${String(month + 1).padStart(2, "0")}`;
  const ativo = new Set(ids);

  // Lado PAGO: histórico completo (todos os contratos da unidade).
  const pagoBanco = acumularPago((parcelas ?? []) as never[]);

  // Baixa por vencimento: parcelas de contratos ativos, `a_pagar`, vencidas
  // DEPOIS da posição do banco e até hoje são presumidas pagas (débito
  // automático). Presunção de LEITURA — nada é gravado; some sozinha quando
  // o PDF novo do banco chega. O acréscimo presumido entra por fora do
  // `acumularPago`, identificado: `total_pago` delas é nulo, usa `valor_parcela`.
  const presum = presumirBaixas(contratos ?? [], (parcelas ?? []) as never[], hoje);
  const pago: PagoAteAqui = {
    parcelasPagas: pagoBanco.parcelasPagas + presum.quantidade,
    pagoPrincipal: pagoBanco.pagoPrincipal + presum.amortizacao,
    pagoJuros: pagoBanco.pagoJuros + presum.encargos,
    pagoMora: pagoBanco.pagoMora,
    pagoTotal: pagoBanco.pagoTotal + presum.valorParcela,
  };

  let aPagarTotal = 0;
  let parcelaMes = 0;
  let amortMes = 0;
  let parcelasEliminadas = 0;
  let valorEliminado = 0;
  for (const p of parcelas ?? []) {
    // Daqui para a frente: só contratos ATIVOS.
    if (!ativo.has(p.financiamento_id)) continue;
    const v = n(Number(p.valor_parcela));
    if (p.status === "a_pagar") aPagarTotal += v;
    if (p.status === "quitada_antecipado") { parcelasEliminadas += 1; valorEliminado += v; }
    if (String(p.vencimento).slice(0, 7) === mesRef && p.status !== "quitada_antecipado") {
      parcelaMes += v;
      amortMes += n(Number(p.amortizacao));
    }
  }

  // O "a pagar" EXCLUI as presumidas — e o "já pago" subiu pelo mesmo valor
  // logo acima. Os dois andam juntos: o total do compromisso (pago + a pagar)
  // não se move porque uma parcela foi paga.
  aPagarTotal -= presum.valorParcela;

  if (ids.length === 0) {
    return { ...vazio, ...pago, jaAmortizado: (amorts ?? []).reduce((s, a) => s + n(Number(a.valor_pago)), 0),
      operacoes: (amorts ?? []).length,
      economia: (amorts ?? []).reduce((s, a) => s + n(Number(a.desconto_juros_obtido)), 0) };
  }

  const creditoLiberado = (contratos ?? []).reduce((s, c) => s + n(Number(c.valor_liberado)), 0);
  const custoEntradaTotal = (contratos ?? []).reduce(
    (s, c) => s + Math.max(0, n(Number(c.valor_financiado)) - n(Number(c.valor_liberado))), 0,
  );


  const capitalizacaoRetida = (contratos ?? []).reduce(
    (s, c) => s + Math.max(0, n(Number(c.capitalizacao_valor))), 0,
  );

  const saldoBanco = (contratos ?? []).reduce((s, c) => s + n(Number(c.saldo_devedor)), 0);
  // A presunção tira do saldo o `saldo_atual` das presumidas — o valor
  // presente da parcela na data da posição. No banco vale, por contrato,
  // Σ saldo_atual das a_pagar = saldo_devedor: tirar a parcela do conjunto
  // aberto derruba o saldo exatamente por ele.
  const saldoTotal = saldoBanco - presum.saldoAtual;
  // O custo médio ponderado continua na posição crua do banco.
  const peso = saldoBanco;
  const custoMedioAm = peso > 0
    ? (contratos ?? []).reduce((s, c) => s + n(Number(c.taxa_am)) * n(Number(c.saldo_devedor)), 0) / peso
    : 0;
  const cetMedioAm = peso > 0
    ? (contratos ?? []).reduce((s, c) => s + n(Number(c.cet_am)) * n(Number(c.saldo_devedor)), 0) / peso
    : 0;
  const comVenc = (contratos ?? [])
    .filter((c): c is typeof c & { data_ultimo_vencimento: string } => !!c.data_ultimo_vencimento)
    .map((c) => ({
      venc: String(c.data_ultimo_vencimento),
      label: (c.label && String(c.label).trim()) || c.nro_contrato || "Contrato",
    }))
    .sort((a, b) => a.venc.localeCompare(b.venc));
  const primeiro = comVenc[0] ?? null;
  const ultimo = comVenc[comVenc.length - 1] ?? null;

  const posicoes = (contratos ?? [])
    .map((c) => (c.saldo_devedor_em ? String(c.saldo_devedor_em).slice(0, 10) : null))
    .filter((v): v is string => !!v)
    .sort();

  // Freio da presunção: idade da posição de cada contrato ativo. Aos 45 dias
  // a tela avisa; aos 90 a presunção já parou (dentro de ehVencimentoPresumivel)
  // e o contrato volta a mostrar o número cru do banco.
  const idades = posicoes.map((em) => diasEntreDatas(em, hoje));
  const posicaoMaisAntiga = posicoes[0] ?? null;

  return {
    ...pago,
    posicaoEm: posicoes[posicoes.length - 1] ?? null,
    presumidasQtd: presum.quantidade,
    presumidasValor: presum.valorParcela,
    saldoSemPresuncao: saldoBanco,
    presumidaUltimoVencimento: presum.ultimoVencimento,
    posicoesEnvelhecidasQtd: idades.filter((d) => d >= DIAS_POSICAO_ENVELHECIDA).length,
    presuncaoSuspensaQtd: idades.filter((d) => d > DIAS_PRESUNCAO_MAXIMA).length,
    posicaoMaisAntiga,
    posicaoMaisAntigaDias: posicaoMaisAntiga ? diasEntreDatas(posicaoMaisAntiga, hoje) : 0,
    contratos: ids.length,

    creditoLiberado,
    custoEntradaTotal,
    capitalizacaoRetida,
    saldoTotal,
    aPagarTotal,
    jurosFuturos: Math.max(0, aPagarTotal - saldoTotal),
    custoMedioAm,
    cetMedioAm,
    proximaQuitacao: primeiro?.venc ?? null,
    proximaQuitacaoLabel: primeiro?.label ?? null,
    ultimoVencimento: ultimo?.venc ?? null,
    ultimoVencimentoLabel: ultimo?.label ?? null,
    parcelaMes,
    amortMes,
    jurosMes: parcelaMes - amortMes,
    jaAmortizado: (amorts ?? []).reduce((s, a) => s + n(Number(a.valor_pago)), 0),
    operacoes: (amorts ?? []).length,
    parcelasEliminadas,
    valorEliminado,
    economia: (amorts ?? []).reduce((s, a) => s + n(Number(a.desconto_juros_obtido)), 0),
  };
}

export interface ContratoResumo {
  id: string;
  label: string;
  titular: string | null;
  nro_contrato: string | null;
  taxa_am: number | null;
  saldo_devedor: number;
  prazo_meses: number | null;
  parcelas_a_pagar: number;
  proxima_parcela: number | null;
  data_ultimo_vencimento: string | null;
}

export async function loadContratosAtivos(supabase: Sb, unitId: string | null): Promise<ContratoResumo[]> {
  let q = supabase
    .from("financiamentos")
    .select("id,label,titular,nro_contrato,taxa_am,saldo_devedor,prazo_meses,data_ultimo_vencimento")
    .eq("status", "ativo")
    .order("saldo_devedor", { ascending: false });
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (!rows.length) return [];

  const { data: ps, error: pErr } = await supabase
    .from("financiamento_parcelas")
    .select("financiamento_id,vencimento,valor_parcela")
    .in("financiamento_id", rows.map((c) => c.id))
    .eq("status", "a_pagar")
    .order("vencimento")
    .limit(20000);
  if (pErr) throw new Error(pErr.message);

  const count = new Map<string, number>();
  const proxima = new Map<string, number>();
  for (const p of ps ?? []) {
    count.set(p.financiamento_id, (count.get(p.financiamento_id) ?? 0) + 1);
    if (!proxima.has(p.financiamento_id)) proxima.set(p.financiamento_id, Number(p.valor_parcela) || 0);
  }

  return rows.map((c) => ({
    id: c.id,
    label: (c.label && String(c.label).trim()) || c.nro_contrato || "Contrato",
    titular: c.titular ?? null,
    nro_contrato: c.nro_contrato ?? null,
    taxa_am: c.taxa_am === null ? null : Number(c.taxa_am),
    saldo_devedor: Number(c.saldo_devedor) || 0,
    prazo_meses: c.prazo_meses === null ? null : Number(c.prazo_meses),
    parcelas_a_pagar: count.get(c.id) ?? 0,
    proxima_parcela: proxima.get(c.id) ?? null,
    data_ultimo_vencimento: c.data_ultimo_vencimento ?? null,
  }));
}

