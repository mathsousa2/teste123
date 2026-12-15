import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const KIND = z.enum(["locacao", "investimento", "financiamento", "despesa", "entrada", "iptu", "fixa"]);

/**
 * Lista os cadastros (extras) da unidade.
 *
 * FASE 2 — financiamento: as linhas `kind='financiamento'` da tabela `extras`
 * NÃO são mais somadas no DRE (ficam no banco como backup). No lugar delas,
 * geramos linhas sintéticas mês a mês a partir do cronograma real
 * (`financiamentos` + `financiamento_parcelas`):
 *   - parcela inteira (valor_parcela) -> linha `emprestimos`, uma por contrato,
 *     com a quebra amortização/juros no `meta`.
 * A linha `juros` NÃO recebe mais nada do cronograma: virou linha livre
 * ("Tarifas bancárias") para tarifa de banco, IOF avulso, TED, anuidade.
 * ATENÇÃO: `vencimento` é uma data real; o app usa mês 0-indexed. A conversão
 * é explícita aqui (getUTCMonth()).
 */
export const listExtras = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().nullable(), ano: z.number().int().optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { loadExtras } = await import("./extras.server");
    // `ano` é opcional: sem ele a resposta é a de sempre (todos os meses de
    // todos os contratos). Com ele, só as linhas sintéticas daquele ano —
    // os cadastros da tabela `extras` continuam vindo inteiros.
    return loadExtras(context.supabase, data.unitId, data.ano);
  });




const extraInput = z.object({
  id: z.string().uuid().optional().nullable(),
  unit_id: z.string().min(1),
  kind: KIND,
  label: z.string().min(1).max(120),
  row_id: z.string().min(1),
  monthly_value: z.number().finite(),
  start_year: z.number().int(),
  start_month: z.number().int().min(0).max(11),
  end_year: z.number().int().nullable(),
  end_month: z.number().int().min(0).max(11).nullable(),
  installments_total: z.number().int().positive().nullable(),
  notes: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
  // Chaves de `meta` que o formulário declara ser dono (ver `meta.ts`).
  metaChaves: z.array(z.string()).optional(),
  // Imóvel da unidade (0207) — locação e IPTU. Ausente = não mexe no que está gravado.
  imovel_id: z.string().uuid().nullable().optional(),
});

// O cadastro guarda em `meta` coisas que nenhum formulário edita — a ficha inteira
// de um financiamento, o rastro de uma reclassificação. Gravar a coluna por cima
// apagava 176 campos de 10 cadastros num clique em salvar. Só as chaves que o
// formulário declara ser dono são substituídas; o resto passa intacto.
export const saveExtra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => extraInput.parse(i))
  .handler(async ({ data, context }) => {
    if (data.imovel_id) {
      // O imóvel tem de ser da mesma unidade do cadastro.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: imo, error } = await (supabaseAdmin as never as { from: (t: string) => any }) // eslint-disable-line @typescript-eslint/no-explicit-any
        .from("m4_unidade_imoveis").select("id, m4_unidades!inner(legal_unit_id)").eq("id", data.imovel_id).maybeSingle();
      if (error) throw new Error("Não consegui conferir o imóvel: " + error.message);
      if (!imo || imo.m4_unidades?.legal_unit_id !== data.unit_id) throw new Error("Este imóvel não é desta unidade.");
    }
    const { gravarExtra } = await import("./extras.server");
    return gravarExtra(context.supabase, data as never, context.userId);
  });


export const moveExtraGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), row_id: z.string().min(1) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("extras")
      .update({ row_id: data.row_id, updated_by: context.userId })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteExtra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("extras").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setFixedExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      rowId: z.string().min(1),
      label: z.string().min(1).max(120),
      value: z.number().finite(),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { planSetFixed } = await import("./fixedPlan");
    const { data: rows, error } = await context.supabase
      .from("extras")
      .select("id, start_year, start_month, end_year, end_month")
      .eq("unit_id", data.unitId)
      .eq("kind", "fixa")
      .eq("row_id", data.rowId)
      .order("start_year")
      .order("start_month")
      .order("id");
    if (error) throw new Error(error.message);

    const plano = planSetFixed((rows ?? []) as never, data.year, data.month);

    if (plano.closeIds.length) {
      const { error: e } = await context.supabase
        .from("extras")
        .update({
          end_year: plano.closeAt.year,
          end_month: plano.closeAt.month,
          updated_by: context.userId,
        })
        .in("id", plano.closeIds);
      if (e) throw new Error(e.message);
    }
    if (plano.deleteIds.length) {
      const { error: e } = await context.supabase.from("extras").delete().in("id", plano.deleteIds);
      if (e) throw new Error(e.message);
    }
    if (plano.updateId) {
      const { error: e } = await context.supabase
        .from("extras")
        .update({ monthly_value: data.value, label: data.label, updated_by: context.userId })
        .eq("id", plano.updateId);
      if (e) throw new Error(e.message);
    }
    if (plano.insert) {
      const { error: e } = await context.supabase.from("extras").insert({
        unit_id: data.unitId,
        kind: "fixa",
        label: data.label,
        row_id: data.rowId,
        monthly_value: data.value,
        start_year: data.year,
        start_month: data.month,
        end_year: null,
        end_month: null,
        installments_total: null,
        meta: {},
        updated_by: context.userId,
      });
      if (e) throw new Error(e.message);
    }

    return { ok: true };
  });

export const unfixFixedExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      rowId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { planUnfix } = await import("./fixedPlan");
    const { data: rows, error } = await context.supabase
      .from("extras")
      .select("id, start_year, start_month, end_year, end_month")
      .eq("unit_id", data.unitId)
      .eq("kind", "fixa")
      .eq("row_id", data.rowId);
    if (error) throw new Error(error.message);

    const plano = planUnfix((rows ?? []) as never, data.year, data.month);
    if (plano.deleteIds.length) {
      const { error: e } = await context.supabase.from("extras").delete().in("id", plano.deleteIds);
      if (e) throw new Error(e.message);
    }
    if (plano.closeIds.length) {
      const { error: e } = await context.supabase
        .from("extras")
        .update({
          end_year: plano.closeAt.year,
          end_month: plano.closeAt.month,
          updated_by: context.userId,
        })
        .in("id", plano.closeIds);
      if (e) throw new Error(e.message);
    }

    return { ok: true };
  });
