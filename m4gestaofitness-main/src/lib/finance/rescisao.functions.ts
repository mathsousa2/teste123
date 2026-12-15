import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const listInput = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
  rowId: z.string().min(1).default("rescisoes"),
});

const saveInput = listInput.extend({
  itens: z.array(
    z.object({
      nome: z.string().default(""),
      valor: z.number(),
    }),
  ),
});

export const listRescisaoItens = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => listInput.parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("rescisao_itens")
      .select("id, nome, valor, created_at, updated_at")
      .eq("unit_id", data.unitId)
      .eq("year", data.year)
      .eq("month", data.month)
      .eq("row_id", data.rowId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      nome: (r.nome ?? "") as string,
      valor: Number(r.valor ?? 0),
    }));
  });

export const saveRescisaoItens = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => saveInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error: delErr } = await context.supabase
      .from("rescisao_itens")
      .delete()
      .eq("unit_id", data.unitId)
      .eq("year", data.year)
      .eq("month", data.month)
      .eq("row_id", data.rowId);
    if (delErr) throw new Error(delErr.message);

    const clean = data.itens
      .map((it) => ({ nome: (it.nome ?? "").trim(), valor: Number(it.valor) || 0 }))
      .filter((it) => it.nome.length > 0 || it.valor !== 0);

    if (clean.length === 0) return { ok: true as const, count: 0 };

    const { error: insErr } = await context.supabase
      .from("rescisao_itens")
      .insert(
        clean.map((it) => ({
          unit_id: data.unitId,
          year: data.year,
          month: data.month,
          row_id: data.rowId,
          nome: it.nome,
          valor: it.valor,
          created_by: context.userId,
        })),
      );
    if (insErr) throw new Error(insErr.message);
    return { ok: true as const, count: clean.length };
  });
