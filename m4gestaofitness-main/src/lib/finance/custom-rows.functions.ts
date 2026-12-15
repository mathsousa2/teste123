import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listCustomRows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("custom_rows")
      .select("id, unit_id, group_id, name, sort_order, created_by, created_at, updated_at, source_extra_id, anchor_row_id, active_until_year, active_until_month")
      .order("group_id")
      .order("sort_order");
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const addCustomRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      groupId: z.string().min(1),
      name: z.string().min(1).max(80),
      sourceExtraId: z.string().uuid().nullable().optional(),
      anchorRowId: z.string().nullable().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: ins, error } = await context.supabase
      .from("custom_rows")
      .insert({
        unit_id: data.unitId,
        group_id: data.groupId,
        name: data.name,
        created_by: context.userId,
        source_extra_id: data.sourceExtraId ?? null,
        anchor_row_id: data.anchorRowId ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true, id: ins.id };
  });

export const createUtilityRowsForLocacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      extraId: z.string().uuid(),
      label: z.string().min(1).max(120),
      energia: z.boolean().optional().default(false),
      agua: z.boolean().optional().default(false),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const targets: { anchor: string; name: string }[] = [];
    if (data.energia) targets.push({ anchor: "energia", name: `Energia — ${data.label}` });
    if (data.agua) targets.push({ anchor: "agua", name: `Água — ${data.label}` });
    if (targets.length === 0) return { ok: true, created: [] as string[] };

    const { data: existing, error: exErr } = await context.supabase
      .from("custom_rows")
      .select("id, anchor_row_id")
      .eq("unit_id", data.unitId)
      .eq("source_extra_id", data.extraId);
    if (exErr) throw new Error(exErr.message);

    const existingAnchors = new Set((existing ?? []).map((r) => r.anchor_row_id));
    const created: string[] = [];
    for (const t of targets) {
      if (existingAnchors.has(t.anchor)) continue;
      const { data: ins, error } = await context.supabase
        .from("custom_rows")
        .insert({
          unit_id: data.unitId,
          group_id: "ocup",
          name: t.name,
          created_by: context.userId,
          source_extra_id: data.extraId,
          anchor_row_id: t.anchor,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      created.push(ins.id);
    }
    return { ok: true, created };
  });

export const endDateUtilityRows = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      sourceExtraId: z.string().uuid(),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("custom_rows")
      .update({
        active_until_year: data.year,
        active_until_month: data.month,
        updated_at: new Date().toISOString(),
      })
      .eq("source_extra_id", data.sourceExtraId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const renameCustomRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), name: z.string().min(1).max(80) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("custom_rows")
      .update({ name: data.name, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteCustomRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error: delEntriesErr } = await context.supabase
      .from("monthly_entries")
      .delete()
      .eq("row_id", data.id);
    if (delEntriesErr) throw new Error(delEntriesErr.message);
    const { error } = await context.supabase.from("custom_rows").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
