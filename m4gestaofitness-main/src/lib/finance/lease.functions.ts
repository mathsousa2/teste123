import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listLeaseAdjustments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ extraId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("lease_adjustments")
      .select("*")
      .eq("extra_id", data.extraId)
      .order("effective_year", { ascending: false })
      .order("effective_month", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const adjInput = z.object({
  extraId: z.string().uuid(),
  effective_year: z.number().int(),
  effective_month: z.number().int().min(0).max(11),
  new_value: z.number().finite(),
  note: z.string().optional().nullable(),
  applyToExtra: z.boolean().optional().default(true),
});

export const addLeaseAdjustment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => adjInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("lease_adjustments").insert({
      extra_id: data.extraId,
      effective_year: data.effective_year,
      effective_month: data.effective_month,
      new_value: data.new_value,
      note: data.note ?? null,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);

    if (data.applyToExtra) {
      const { error: upErr } = await context.supabase
        .from("extras")
        .update({ monthly_value: data.new_value, updated_by: context.userId })
        .eq("id", data.extraId);
      if (upErr) throw new Error(upErr.message);
    }
    return { ok: true };
  });

export const deleteLeaseAdjustment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("lease_adjustments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
