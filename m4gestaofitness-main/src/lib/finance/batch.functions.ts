import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ORIGEM_NAO_TEM, origemAoCopiar } from "./dre/estadoDaLinha";

const target = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
});

/**
 * Copia todos os valores do mês anterior para o mês alvo (mesma unidade).
 *
 * A origem vai junto (leva 2e, 16/09/2026): «não tem» copia como «não tem» (`value = 0`); qualquer
 * outra origem — EVO, ajustado, manual, nula — grava `manual`, com `origem_ref`, `valor_origem` e
 * `ajuste_motivo` nulos. O valor copiado é estimativa de quem copiou, não medição do EVO deste mês;
 * antes disto a cópia chegava sem `origem`, e `estadoDaLinha` lia o «não tem» copiado como em branco.
 * A régua é `origemAoCopiar` (pura, testada em estadoDaLinha.test.ts).
 */
export const duplicatePreviousMonth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => target.parse(i))
  .handler(async ({ data, context }) => {
    const { assertMonthOpen } = await import("./monthLock.server");
    await assertMonthOpen(context.supabase, data.unitId, data.year, data.month);
    const prevMonth = data.month === 0 ? 11 : data.month - 1;
    const prevYear = data.month === 0 ? data.year - 1 : data.year;

    const { data: prev, error: e1 } = await context.supabase
      .from("monthly_entries")
      .select("row_id, value, origem")
      .eq("unit_id", data.unitId)
      .eq("year", prevYear)
      .eq("month", prevMonth);
    if (e1) throw new Error(e1.message);
    if (!prev || prev.length === 0) return { ok: true, copied: 0 };

    const agora = new Date().toISOString();
    const rows = prev.map((r) => {
      const origem = origemAoCopiar(r.origem);
      return {
        unit_id: data.unitId,
        year: data.year,
        month: data.month,
        row_id: r.row_id,
        value: origem === ORIGEM_NAO_TEM ? 0 : r.value,
        origem,
        origem_ref: null,
        valor_origem: null,
        ajuste_motivo: null,
        updated_by: context.userId,
        updated_at: agora,
      };
    });
    const { error } = await context.supabase
      .from("monthly_entries")
      .upsert(rows, { onConflict: "unit_id,year,month,row_id" });
    if (error) throw new Error(error.message);
    return { ok: true, copied: rows.length };
  });

/** Apaga todos os lançamentos do mês alvo (mesma unidade). */
export const clearMonth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => target.parse(i))
  .handler(async ({ data, context }) => {
    const { assertMonthOpen } = await import("./monthLock.server");
    await assertMonthOpen(context.supabase, data.unitId, data.year, data.month);
    const { error } = await context.supabase
      .from("monthly_entries")
      .delete()
      .eq("unit_id", data.unitId)
      .eq("year", data.year)
      .eq("month", data.month);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Apaga TODOS os dados financeiros (apenas admin). */
export const wipeAllFinance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("wipe_finance_data");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Apaga todos os dados financeiros de UMA unidade (apenas admin).
 *  Preserva: a própria unidade, usuários, papéis e participações (user_units). */
export const wipeUnitFinance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as any).rpc("wipe_unit_finance", {
      p_unit_id: data.unitId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

