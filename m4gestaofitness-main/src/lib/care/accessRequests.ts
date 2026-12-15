import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/lib/care/localUser";

export type CareAccessRequest = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  unit_id: string;
  machine_code: string | null;
  status: "pending" | "handled" | "dismissed";
  handled_by: string | null;
  handled_at: string | null;
  created_at: string;
};

const COLS =
  "id, name, email, phone, unit_id, machine_code, status, handled_by, handled_at, created_at";

export async function fetchAccessRequests(
  status: Array<CareAccessRequest["status"]>,
  unitId?: string | null,
): Promise<CareAccessRequest[]> {
  let query = (supabase as any)
    .from("care_access_requests")
    .select(COLS)
    .in("status", status)
    .order("created_at", { ascending: false });
  if (unitId) query = query.eq("unit_id", unitId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as CareAccessRequest[];
}

export async function dismissAccessRequest(id: string): Promise<void> {
  const { data: user } = await getLocalUser();
  const uid = user.user?.id ?? null;
  const { error } = await (supabase as any)
    .from("care_access_requests")
    .update({
      status: "dismissed",
      handled_by: uid,
      handled_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export function openInviteFromRequest(r: CareAccessRequest) {
  window.dispatchEvent(
    new CustomEvent("care:prefill-invite", {
      detail: { name: r.name, email: r.email, unit_id: r.unit_id, request_id: r.id },
    }),
  );
}
