// Gravação e remoção do retrato da dívida (`divida_congelada`).
//
// Invariante: o retrato existe se e somente se o mês está fechado. Fechar de
// novo substitui a foto; reabrir apaga.
import type { Sb } from "./extras.server";

export interface ContratoParaRetrato {
  id: string;
  titular?: string | null;
  titular_cnpj?: string | null;
  label?: string | null;
  banco?: string | null;
  nro_contrato?: string | null;
  taxa_am?: number | string | null;
  saldo_devedor?: number | string | null;
  saldo_devedor_em?: string | null;
  cronograma_importado_em?: string | null;
}

const num = (v: unknown) => {
  const x = Number(v);
  return isFinite(x) ? x : 0;
};

/**
 * Grava um retrato por contrato da unidade — TODOS os contratos, qualquer
 * status, independente de `mostrar_no_portal`. O filtro do portal é leitura.
 *
 * `somaAberta` vem da trava (c) do fechamento (soma de `saldo_atual` das
 * parcelas com status 'a_pagar'), para não repetir a consulta.
 */
export async function gravarRetratoDivida(
  supabase: Sb,
  args: {
    unitId: string;
    year: number;
    /** 0-indexed, igual a resultado_congelado.mes */
    month: number;
    userId: string;
    contratos: ContratoParaRetrato[];
    somaAberta: Map<string, number>;
  },
): Promise<number> {
  const { unitId, year, month, userId, contratos, somaAberta } = args;
  if (!contratos.length) return 0;

  const ids = contratos.map((c) => c.id);
  const mm = String(month + 1).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const ini = `${year}-${mm}-01`;
  const fim = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;

  const { data: parcelas, error } = await supabase
    .from("financiamento_parcelas")
    .select("financiamento_id, vencimento, valor_parcela, amortizacao, status")
    .in("financiamento_id", ids)
    .limit(50000);
  if (error) throw new Error(`Falha ao montar o retrato da dívida: ${error.message}`);

  const agg = new Map<string, { pm: number; am: number; total: number; pagas: number }>();
  for (const id of ids) agg.set(id, { pm: 0, am: 0, total: 0, pagas: 0 });
  for (const p of parcelas ?? []) {
    const a = agg.get(p.financiamento_id);
    if (!a) continue;
    a.total += 1;
    if (p.status !== "a_pagar") a.pagas += 1;
    const v = String(p.vencimento).slice(0, 10);
    // Encargos MORATÓRIOS não entram: juros = parcela − amortização (regra do DRE).
    if (v >= ini && v <= fim && p.status !== "quitada_antecipado") {
      a.pm += num(p.valor_parcela);
      a.am += num(p.amortizacao);
    }
  }

  const congeladoEm = new Date().toISOString();
  const rows = contratos.map((c) => {
    const a = agg.get(c.id) ?? { pm: 0, am: 0, total: 0, pagas: 0 };
    return {
      unit_id: unitId,
      ano: year,
      mes: month,
      financiamento_id: c.id,
      titular: c.titular ?? null,
      titular_cnpj: c.titular_cnpj ?? null,
      label: c.label ?? null,
      banco: c.banco ?? null,
      nro_contrato: c.nro_contrato ?? null,
      taxa_am: c.taxa_am === null || c.taxa_am === undefined ? null : num(c.taxa_am),
      saldo_devedor:
        c.saldo_devedor === null || c.saldo_devedor === undefined ? null : num(c.saldo_devedor),
      saldo_devedor_em: c.saldo_devedor_em ?? null,
      a_pagar_total: somaAberta.get(c.id) ?? 0,
      parcela_mes: a.pm,
      amortizacao_mes: a.am,
      juros_mes: a.pm - a.am,
      parcelas_pagas: a.pagas,
      parcelas_total: a.total,
      cronograma_importado_em: c.cronograma_importado_em ?? null,
      congelado_em: congeladoEm,
      congelado_por: userId,
      origem: "fechamento",
    };
  });

  const { error: upErr } = await supabase
    .from("divida_congelada")
    .upsert(rows, { onConflict: "unit_id,ano,mes,financiamento_id" });
  if (upErr) {
    // Mês fechado sem retrato é exatamente o bug que isto evita: falha junto.
    throw new Error(`Fechamento cancelado: não foi possível gravar o retrato da dívida (${upErr.message}).`);
  }
  return rows.length;
}

export async function apagarRetratoDivida(
  supabase: Sb,
  unitId: string,
  year: number,
  month: number,
): Promise<void> {
  const { error } = await supabase
    .from("divida_congelada")
    .delete()
    .eq("unit_id", unitId)
    .eq("ano", year)
    .eq("mes", month);
  if (error) throw new Error(`Falha ao apagar o retrato da dívida: ${error.message}`);
}
