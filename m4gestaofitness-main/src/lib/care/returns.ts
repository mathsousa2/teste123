// Devolução de preventiva ("refazer") — leitura/escrita em care_maintenance_returns
// e care_maintenance_return_comments. O schema já existe; aqui só consultas.
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/lib/care/localUser";
import type { PreventiveReturnLite } from "@/lib/care/preventive";

export type MaintenanceReturn = PreventiveReturnLite & {
  canceled_at: string | null;
  canceled_by: string | null;
};

export type MaintenanceReturnComment = {
  id: string;
  return_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

const RETURN_COLS =
  "id, event_id, machine_id, rule_key, reason, photo_url, created_by, created_at, canceled_at, canceled_by";

/** Devoluções ATIVAS (não canceladas) das máquinas informadas. */
export async function fetchActiveReturns(machineIds: string[]): Promise<MaintenanceReturn[]> {
  if (machineIds.length === 0) return [];
  const { data, error } = await (supabase as any)
    .from("care_maintenance_returns")
    .select(RETURN_COLS)
    .in("machine_id", machineIds)
    .is("canceled_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as MaintenanceReturn[];
}

/** Todas as devoluções (inclusive canceladas) para os eventos informados. */
export async function fetchReturnsForEvents(eventIds: string[]): Promise<MaintenanceReturn[]> {
  if (eventIds.length === 0) return [];
  const { data, error } = await (supabase as any)
    .from("care_maintenance_returns")
    .select(RETURN_COLS)
    .in("event_id", eventIds)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as MaintenanceReturn[];
}

export async function fetchReturnComments(returnIds: string[]): Promise<MaintenanceReturnComment[]> {
  if (returnIds.length === 0) return [];
  const { data, error } = await (supabase as any)
    .from("care_maintenance_return_comments")
    .select("id, return_id, author_id, body, created_at")
    .in("return_id", returnIds)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as MaintenanceReturnComment[];
}

export async function uploadReturnPhoto(file: File | Blob, uid: string): Promise<string> {
  const type = (file as File).type || "image/jpeg";
  const ext = (type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `returns/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from("care-photos")
    .upload(path, file, { cacheControl: "3600", upsert: false, contentType: type });
  if (error) throw new Error(error.message);
  return path;
}

export async function createReturn(args: {
  eventId: string;
  machineId: string;
  ruleKey: string;
  reason: string;
  photo?: File | Blob | null;
}): Promise<void> {
  const { data: sess } = await getLocalUser();
  const uid = sess.user?.id;
  if (!uid) throw new Error("Sessão expirada.");
  const reason = args.reason.trim();
  if (reason.length < 5) throw new Error("Descreva o motivo (mínimo 5 caracteres).");
  let photo_url: string | null = null;
  if (args.photo) photo_url = await uploadReturnPhoto(args.photo, uid);
  const { error } = await (supabase as any).from("care_maintenance_returns").insert({
    event_id: args.eventId,
    machine_id: args.machineId,
    rule_key: args.ruleKey,
    reason,
    photo_url,
    created_by: uid,
  });
  if (error) throw new Error(error.message);
}

export async function cancelReturn(returnId: string): Promise<void> {
  const { data: sess } = await getLocalUser();
  const uid = sess.user?.id ?? null;
  const { error } = await (supabase as any)
    .from("care_maintenance_returns")
    .update({ canceled_at: new Date().toISOString(), canceled_by: uid })
    .eq("id", returnId);
  if (error) throw new Error(error.message);
}

export async function addReturnComment(returnId: string, body: string): Promise<void> {
  const { data: sess } = await getLocalUser();
  const uid = sess.user?.id;
  if (!uid) throw new Error("Sessão expirada.");
  const text = body.trim();
  if (!text) throw new Error("Escreva algo.");
  const { error } = await (supabase as any)
    .from("care_maintenance_return_comments")
    .insert({ return_id: returnId, author_id: uid, body: text });
  if (error) throw new Error(error.message);
}

/** Todas as devoluções ativas visíveis ao usuário (RLS limita o escopo). */
export async function fetchAllActiveReturns(): Promise<MaintenanceReturn[]> {
  const { data, error } = await (supabase as any)
    .from("care_maintenance_returns")
    .select(RETURN_COLS)
    .is("canceled_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as MaintenanceReturn[];
}
