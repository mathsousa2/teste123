import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RetratoDividaLinha } from "./dividaCongelada";

/**
 * Retrato da dívida de um mês fechado. Devolve vazio quando não existe retrato
 * (meses fechados antes desta mudança) — a tela cai no cálculo vivo.
 * `mostrar_no_portal` vem do contrato: controla só o que o investidor vê.
 */
export const getDividaCongelada = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1).nullable(),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<RetratoDividaLinha[]> => {
    if (!data.unitId) return [];
    const { data: rows, error } = await context.supabase
      .from("divida_congelada")
      .select("*")
      .eq("unit_id", data.unitId)
      .eq("ano", data.year)
      .eq("mes", data.month);
    if (error) throw new Error(error.message);
    if (!rows?.length) return [];

    const { data: contratos, error: cErr } = await context.supabase
      .from("financiamentos")
      .select("id, mostrar_no_portal")
      .in("id", rows.map((r) => r.financiamento_id));
    if (cErr) throw new Error(cErr.message);
    const mostrar = new Map((contratos ?? []).map((c) => [c.id, c.mostrar_no_portal !== false]));

    const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    return rows.map((r) => ({
      financiamento_id: r.financiamento_id,
      label: r.label,
      nro_contrato: r.nro_contrato,
      banco: r.banco,
      titular: r.titular,
      titular_cnpj: r.titular_cnpj,
      taxa_am: n(r.taxa_am),
      saldo_devedor: n(r.saldo_devedor),
      saldo_devedor_em: r.saldo_devedor_em,
      a_pagar_total: n(r.a_pagar_total),
      parcela_mes: n(r.parcela_mes),
      amortizacao_mes: n(r.amortizacao_mes),
      juros_mes: n(r.juros_mes),
      parcelas_pagas: r.parcelas_pagas,
      parcelas_total: r.parcelas_total,
      cronograma_importado_em: r.cronograma_importado_em,
      mostrar_no_portal: mostrar.get(r.financiamento_id) ?? true,
    }));
  });

/** Interruptor por contrato — só admin (RLS confirma). */
export const setMostrarNoPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), mostrar: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("financiamentos")
      .update({ mostrar_no_portal: data.mostrar })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
