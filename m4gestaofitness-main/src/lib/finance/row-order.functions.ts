import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listRowOrder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("row_order")
      .select("group_id,row_id,sort_order");
    if (error) throw new Error(error.message);
    return (data ?? []) as { group_id: string; row_id: string; sort_order: number }[];
  });

export const saveRowOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      groupId: z.string().min(1),
      rowIds: z.array(z.string().min(1)),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const rows = data.rowIds.map((row_id, idx) => ({
      group_id: data.groupId,
      row_id,
      sort_order: idx,
      updated_at: now,
      updated_by: context.userId,
    }));
    if (rows.length === 0) return { ok: true };
    const { error } = await context.supabase
      .from("row_order")
      .upsert(rows, { onConflict: "group_id,row_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
