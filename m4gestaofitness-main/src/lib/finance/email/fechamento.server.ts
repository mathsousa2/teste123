/**
 * Cálculo do fechamento do mês para o e-mail. Reusa exatamente o motor do DRE
 * (`calcMonth` + extras), para o e-mail nunca divergir da tela.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { calcMonth, activeCustomRows, MONTHS_FULL, SCHEMA, type DreGroup, type EntriesMap, type Papel } from "@/lib/finance/schema";
import { combineEntries, extrasByRowForMonth } from "@/lib/finance/combine";
import { loadExtras } from "@/lib/finance/extras.server";

type Sb = SupabaseClient<Database>;

/** Uma linha do DRE, já com valor do mês — usada no PDF anexo. */
export interface DreLinhaPdf {
  nome: string;
  valor: number;
}
export interface DreGrupoPdf {
  id: string;
  label: string;
  papel: Papel;
  /** receita 1, o resto −1 (caixa inclusive) — mantido só porque `PdfGrupo` (fechamentoPdf.ts) ainda pede `sign` */
  sign: 1 | -1;
  total: number;
  linhas: DreLinhaPdf[];
}

function sinalDoGrupo(g: DreGroup): 1 | -1 {
  return g.papel === "receita" ? 1 : -1;
}

export interface FechamentoResumo {
  unitId: string;
  unitName: string;
  mesLabel: string;
  /** = receitaBruta */
  faturamento: number;
  /** = despesaTotal (D3: receitaBruta − resultado — sem principal, sem CAPEX; com deduções e financeiro) */
  despesa: number;
  resultado: number;
  /** sobre a receita LÍQUIDA (D4) */
  margem: number;
  /** DRE completo do mês, grupo a grupo (para o PDF do e-mail) — o `caixa` («Abaixo da linha») vem por último. */
  grupos: DreGrupoPdf[];
  // a escada inteira, com os nomes de `MonthSummary` — o e-mail e a IA leem daqui (os velhos despesaOp/amortExtra/saidaCaixa morreram)
  receitaBruta: number;
  deducoes: number;
  receitaLiquida: number;
  variaveis: number;
  margemContribuicao: number;
  fixos: number;
  ebitda: number;
  da: number;
  ebit: number;
  financeiro: number;
  despesaTotal: number;
  pontoEquilibrio: number;
  /** saídas − entradas do grupo `caixa` (principal, amortização extra, CAPEX, aportes) — fora do resultado */
  abaixoDaLinha: number;
}

export function mesLabel(year: number, month: number): string {
  return `${MONTHS_FULL[month]}/${year}`;
}


export async function computeFechamento(
  supabase: Sb,
  unitId: string,
  year: number,
  month: number,
): Promise<FechamentoResumo> {
  const { data: unit } = await supabase.from("units").select("id, name").eq("id", unitId).maybeSingle();

  const { data: rows, error } = await supabase
    .from("monthly_entries")
    .select("row_id, value")
    .eq("unit_id", unitId)
    .eq("year", year)
    .eq("month", month);
  if (error) throw new Error(error.message);
  const entries: EntriesMap = {};
  (rows ?? []).forEach((r) => {
    entries[r.row_id] = Number(r.value);
  });

  const { data: custom } = await supabase
    .from("custom_rows")
    .select("id, group_id, name, active_until_year, active_until_month")
    .eq("unit_id", unitId);

  const extras = await loadExtras(supabase, unitId);
  const monthExtras = extrasByRowForMonth(extras, year, month, unitId);
  const combined = combineEntries(entries, monthExtras.totals, monthExtras.fixed);
  const customAtivas = activeCustomRows((custom ?? []) as never, year, month);
  const s = calcMonth(combined, month, customAtivas as never);

  const customList = (customAtivas as unknown as Array<{ id: string; group_id: string; name: string }>);
  const grupos: DreGrupoPdf[] = SCHEMA.map((g) => {
    const linhas: DreLinhaPdf[] = [];
    for (const r of g.rows) {
      if (r.onlyMonths !== undefined && !r.onlyMonths.includes(month)) continue;
      const v = combined[r.id] || 0;
      // linha de entrada (rendimentos, aportes) sai com sinal contrário, para as linhas continuarem a somar o total do grupo
      if (v !== 0) linhas.push({ nome: r.name, valor: r.entrada ? -v : v });
    }
    for (const cr of customList) {
      if (cr.group_id !== g.id) continue;
      const v = combined[cr.id] || 0;
      if (v !== 0) linhas.push({ nome: cr.name, valor: v });
    }
    const avulsos = combined[`__g_${g.id}`] || 0;
    if (avulsos !== 0) linhas.push({ nome: "Lançamentos avulsos", valor: avulsos });
    return { id: g.id, label: g.label, papel: g.papel, sign: sinalDoGrupo(g), total: s.byGroup[g.id] ?? 0, linhas };
  });

  return {
    unitId,
    unitName: unit?.name ?? unitId,
    mesLabel: mesLabel(year, month),
    faturamento: s.receitaBruta,
    despesa: s.despesaTotal,
    resultado: s.resultado,
    margem: s.margem,
    grupos,
    receitaBruta: s.receitaBruta,
    deducoes: s.deducoes,
    receitaLiquida: s.receitaLiquida,
    variaveis: s.variaveis,
    margemContribuicao: s.margemContribuicao,
    fixos: s.fixos,
    ebitda: s.ebitda,
    da: s.da,
    ebit: s.ebit,
    financeiro: s.financeiro,
    despesaTotal: s.despesaTotal,
    pontoEquilibrio: s.pontoEquilibrio,
    abaixoDaLinha: s.abaixoDaLinha,
  };

}

export interface DestinatarioFechamento {
  userId: string;
  nome: string;
  email: string;
  participacaoPct: number;
  participacaoValor: number;
  status: string;
  optOut: boolean;
  jaEnviado: boolean;
  apto: boolean;
  motivo: string | null;
  /** cota espelhada (mesma cota de outra pessoa): aparece na lista, não conta na soma */
  cotaEspelhaDe: string | null;
}

/** Sócios da unidade + situação de cada um para o envio do fechamento. */
export async function listarDestinatarios(
  supabase: Sb,
  unitId: string,
  year: number,
  month: number,
  resultado: number,
): Promise<DestinatarioFechamento[]> {
  const { data: links, error } = await supabase
    .from("user_units")
    .select("user_id, participation_pct, cota_espelha_de")
    .eq("unit_id", unitId);
  if (error) throw new Error(error.message);
  const ids = (links ?? []).map((l) => l.user_id as string);
  if (ids.length === 0) return [];

  const { data: profs } = await supabase
    .from("profiles")
    .select("id, display_name, email, status, finance_email_mensal")
    .in("id", ids);
  const pMap = new Map(
    ((profs ?? []) as unknown as Record<string, unknown>[]).map((p) => [p.id as string, p]),
  );

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: sent } = await (supabaseAdmin as any)
    .from("finance_emails")
    .select("destinatario_email")
    .eq("tipo", "fechamento")
    .eq("unit_id", unitId)
    .eq("ano", year)
    .eq("mes", month)
    .eq("status", "enviado");
  const enviados = new Set(
    ((sent ?? []) as { destinatario_email: string }[]).map((r) => String(r.destinatario_email).toLowerCase()),
  );

  const out: DestinatarioFechamento[] = (links ?? []).map((l) => {
    const p = pMap.get(l.user_id as string) ?? {};
    const email = String((p.email as string) ?? "").toLowerCase();
    const status = String((p.status as string) ?? "pending");
    const optOut = (p.finance_email_mensal as boolean | undefined) === false;
    const pct = Number(l.participation_pct ?? 0);
    const ja = email ? enviados.has(email) : false;
    let motivo: string | null = null;
    if (!email) motivo = "sem e-mail cadastrado";
    else if (status !== "approved") motivo = `conta ${status === "suspended" ? "suspensa" : status}`;
    else if (optOut) motivo = "optou por não receber";
    return {
      userId: l.user_id as string,
      nome: (p.display_name as string) || email || "—",
      email,
      participacaoPct: pct,
      participacaoValor: (resultado * pct) / 100,
      status,
      optOut,
      jaEnviado: ja,
      apto: motivo === null,
      motivo,
      cotaEspelhaDe: (l as { cota_espelha_de?: string | null }).cota_espelha_de ?? null,
    };
  });
  out.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return out;
}

/** Contratos com amortização no mês cujo cronograma não foi reimportado. */
export async function contratosPendentesReimport(
  supabase: Sb,
  unitId: string,
  year: number,
  month: number,
): Promise<string[]> {
  const mm = String(month + 1).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const { data: contratos } = await supabase
    .from("financiamentos")
    .select("id, label, nro_contrato, saldo_devedor_em")
    .eq("unit_id", unitId);
  if (!contratos || contratos.length === 0) return [];
  const { data: amorts } = await supabase
    .from("financiamento_amortizacoes")
    .select("financiamento_id, data_pagamento")
    .in("financiamento_id", contratos.map((c) => c.id))
    .gte("data_pagamento", `${year}-${mm}-01`)
    .lte("data_pagamento", `${year}-${mm}-${String(lastDay).padStart(2, "0")}`);
  const nomes = new Set<string>();
  (amorts ?? []).forEach((a) => {
    const c = contratos.find((x) => x.id === a.financiamento_id);
    if (!c) return;
    const em = c.saldo_devedor_em ? String(c.saldo_devedor_em).slice(0, 10) : null;
    if (!em || em < String(a.data_pagamento).slice(0, 10)) {
      nomes.add(c.label?.trim() || c.nro_contrato);
    }
  });
  return [...nomes];
}
