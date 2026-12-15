import { supabase } from "@/integrations/supabase/client";

export type NotifyPayload = {
  type: string;
  title: string;
  body?: string | null;
  link_machine_id?: string | null;
  link_occurrence_id?: string | null;
  unit_id?: string | null;
};

/**
 * Insert one care_notifications row per userId. RLS allows inserts;
 * SELECT/UPDATE are scoped to the row's user. Silently swallows errors —
 * a notification failure must never break the underlying flow.
 */
export async function notify(userIds: (string | null | undefined)[], p: NotifyPayload): Promise<void> {
  try {
    const uniq = Array.from(new Set(userIds.filter((x): x is string => !!x)));
    if (uniq.length === 0) return;
    const rows = uniq.map((uid) => ({
      user_id: uid,
      type: p.type,
      title: p.title,
      body: p.body ?? null,
      link_machine_id: p.link_machine_id ?? null,
      link_occurrence_id: p.link_occurrence_id ?? null,
      unit_id: p.unit_id ?? null,
    }));
    await (supabase as any).from("care_notifications").insert(rows);
  } catch {
    // ignore
  }
}

/** Approvers of machine changes for a unit: unit managers + GG + app admins. */
export async function fetchUnitApprovers(unitId: string | null | undefined): Promise<string[]> {
  const ids = new Set<string>();
  try {
    if (unitId) {
      const { data: mgr } = await (supabase as any)
        .from("care_user_roles").select("user_id")
        .eq("role", "gerente_unidade").eq("unit_id", unitId);
      (mgr ?? []).forEach((r: any) => r?.user_id && ids.add(r.user_id));
    }
    const { data: gg } = await (supabase as any)
      .from("care_user_roles").select("user_id").eq("role", "gerente_geral");
    (gg ?? []).forEach((r: any) => r?.user_id && ids.add(r.user_id));
    const { data: adm } = await (supabase as any)
      .from("user_roles").select("user_id").eq("role", "admin");
    (adm ?? []).forEach((r: any) => r?.user_id && ids.add(r.user_id));
  } catch {}
  return [...ids];
}

/** App admins only — for product-proposal approvals. */
export async function fetchAppAdmins(): Promise<string[]> {
  try {
    const { data } = await (supabase as any).from("user_roles").select("user_id").eq("role", "admin");
    return (data ?? []).map((r: any) => r.user_id).filter(Boolean);
  } catch { return []; }
}
