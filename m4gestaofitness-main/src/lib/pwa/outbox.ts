// Offline-first outbox stored in IndexedDB.
// Escopo: "preventive_done" (care_maintenance_events) e "occurrence_report" (care_occurrences).
// Idempotência: usamos client_event_id / client_report_id (uuid) e ON CONFLICT DO NOTHING no DB
// (índices únicos parciais). Uma tentativa de insert com o mesmo id vira no-op.

import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { statusesAbaixoDe } from "@/lib/care/statusMaquina";
import {
  MAX_TRIES,
  decidirFalha,
  incrementosNetFails,
  type ResultadoRodadaItem,
} from "@/lib/pwa/outboxPolitica";

const KEY = "m4-outbox-v1";

export type PreventiveCompletionMethod = "qr" | "qr_damaged" | "manual" | "link";

export type PreventiveDonePayload = {
  machine_id: string;
  rule_key: string;
  done_by: string | null;
  done_at: string; // ISO — otimista/local
  station_label?: string | null;
  notes?: string | null;
  verified_by_qr?: boolean;
  completion_method?: PreventiveCompletionMethod;
  antecipada?: boolean;
  // Foto (opcional em 'qr'; OBRIGATÓRIA em 'qr_damaged'; ausente em 'manual').
  // Guardada como Blob no IndexedDB até o upload.
  photo?: {
    blob: Blob;
    name: string;
    type: string;
  } | null;
  // Preenchido depois do upload bem-sucedido, para reidratar caso a próxima tentativa
  // falhe no insert e a gente já ter enviado a foto.
  uploaded_photo_url?: string | null;
};

export type OccurrenceReportPayload = {
  machine_id: string;
  unit_id: string;
  reported_by: string;
  symptoms: string[];
  description: string | null;
  usage_answer: "ressalva" | "interditar";
  station_label: string | null;
  status: string; // 'aberta' | 'avaliacao'
  interdiction_status: string | null;
  interdiction_by: string | null;
  interdiction_at: string | null;
  assumed_by: string | null;
  assumed_at: string | null;
  events: any[] | null;
  new_machine_status: string; // ok | manutencao | parado | interdicao_solicitada
  notify_user_ids?: string[]; // enviados ao flush online (assinatura direcionada)
  notify_title?: string | null;
  notify_body?: string | null;
  // Foto (opcional). Guardada como Blob no IndexedDB até o upload.
  photo?: {
    blob: Blob;
    name: string;
    type: string;
  } | null;
  // Preenchido depois do upload bem-sucedido, para reidratar caso a próxima tentativa
  // falhe no insert e a gente já ter enviado a foto.
  uploaded_photo_url?: string | null;
};

type OutboxItemBase = {
  id: string;
  createdAt: number;
  status: "pending" | "syncing" | "done" | "error";
  tries: number;
  // Falhas com cara de rede em rodadas onde a rede comprovadamente funcionou
  // (algum item foi aceito). Apenas DIAGNÓSTICO: nunca vira "error", nunca
  // tira o item da fila. O estado visível de "preso" vem da idade (ver
  // outboxPolitica.isItemStuck). Zera no retryItem.
  netFails?: number;
  lastError?: string | null;
};

export type PreventiveDoneItem = OutboxItemBase & {
  type: "preventive_done";
  payload: PreventiveDonePayload;
};
export type OccurrenceReportItem = OutboxItemBase & {
  type: "occurrence_report";
  payload: OccurrenceReportPayload;
};
export type OutboxItem = PreventiveDoneItem | OccurrenceReportItem;

type Listener = (items: OutboxItem[]) => void;
const listeners = new Set<Listener>();
let cache: OutboxItem[] | null = null;
let flushing = false;
let queryClientRef: QueryClient | null = null;

function isBrowser() {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

async function readAll(): Promise<OutboxItem[]> {
  if (cache) return cache;
  if (!isBrowser()) return (cache = []);
  try {
    const items = (await get(KEY)) as OutboxItem[] | undefined;
    cache = Array.isArray(items) ? items : [];
  } catch {
    cache = [];
  }
  return cache;
}

async function _readFresh(): Promise<OutboxItem[]> {
  if (!isBrowser()) return [];
  try {
    const items = (await get(KEY)) as OutboxItem[] | undefined;
    return Array.isArray(items) ? items.slice() : [];
  } catch {
    return [];
  }
}

async function _persist(items: OutboxItem[], throwOnError = false) {
  cache = items;
  if (isBrowser()) {
    try {
      await set(KEY, items);
    } catch (e) {
      if (throwOnError) {
        notify();
        throw e;
      }
      // best-effort — storage cheio/bloqueado; mantém em memória.
    }
  }
  notify();
}

async function writeAll(items: OutboxItem[]) {
  await _persist(items, false);
}

// Serializa mutações do outbox entre página e Service Worker (mesmo lock manager por origem).
// Feature-detect: sem Web Locks (navegador antigo), cai no comportamento atual sem lock.
async function withOutboxLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks: any =
    typeof navigator !== "undefined" ? (navigator as any).locks : null;
  if (!locks || typeof locks.request !== "function") return fn();
  return locks.request("m4-outbox-lock", fn);
}

function notify() {
  const snapshot = (cache ?? []).slice();
  for (const l of listeners) {
    try { l(snapshot); } catch { /* noop */ }
  }
}

export function subscribeOutbox(l: Listener): () => void {
  listeners.add(l);
  readAll().then(notify);
  return () => { listeners.delete(l); };
}

export async function listAll(): Promise<OutboxItem[]> {
  return (await readAll()).slice();
}

export async function listPending(): Promise<OutboxItem[]> {
  return (await readAll()).filter((i) => i.status === "pending" || i.status === "syncing");
}

export async function pendingCount(): Promise<number> {
  return (await listPending()).length;
}

export async function listErrors(): Promise<OutboxItem[]> {
  return (await readAll()).filter((i) => i.status === "error");
}

export async function retryItem(id: string): Promise<void> {
  await updateItem(id, { status: "pending", tries: 0, netFails: 0, lastError: null });
  void flush();
}

export async function discardItem(id: string): Promise<void> {
  await removeItem(id);
}

// Registra Background Sync se disponível (Android/Chrome). iOS/Safari: no-op.
// O SW acorda quando a conexão volta e chama flushOutboxInSW() sozinho.
async function requestBackgroundSync(): Promise<void> {
  try {
    if (typeof navigator === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (typeof (globalThis as any).SyncManager === "undefined") return;
    const reg = await navigator.serviceWorker.ready;
    const sync = (reg as any).sync;
    if (sync && typeof sync.register === "function") {
      await sync.register("m4-outbox-flush");
    }
  } catch {
    // best-effort — se falhar, o auto-flush em página continua cobrindo
  }
}



function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function enqueue(
  type: "preventive_done",
  payload: PreventiveDonePayload,
  opts?: { id?: string },
): Promise<OutboxItem>;
export async function enqueue(
  type: "occurrence_report",
  payload: OccurrenceReportPayload,
  opts?: { id?: string },
): Promise<OutboxItem>;
export async function enqueue(
  type: OutboxItem["type"],
  payload: any,
  opts?: { id?: string },
): Promise<OutboxItem> {
  // Validação estrita — não deixa entrar payload que vai bater em NOT NULL do DB.
  if (type === "occurrence_report") {
    const p = payload as OccurrenceReportPayload;
    const missing: string[] = [];
    if (!p?.machine_id) missing.push("machine_id");
    if (!p?.reported_by) missing.push("reported_by");
    if (!p?.usage_answer) missing.push("usage_answer");
    if (!p?.status) missing.push("status");
    if (!p?.new_machine_status) missing.push("new_machine_status");
    if (missing.length > 0) {
      throw new Error(`Não foi possível salvar o relato: campos obrigatórios ausentes (${missing.join(", ")}).`);
    }
    if (!Array.isArray(p.symptoms)) p.symptoms = [];
    if (!Array.isArray(p.events)) p.events = [];
  } else if (type === "preventive_done") {
    const p = payload as PreventiveDonePayload;
    const missing: string[] = [];
    if (!p?.machine_id) missing.push("machine_id");
    if (!p?.rule_key) missing.push("rule_key");
    if (!p?.done_at) missing.push("done_at");
    if (missing.length > 0) {
      throw new Error(`Não foi possível salvar a preventiva: campos obrigatórios ausentes (${missing.join(", ")}).`);
    }
    // Deriva completion_method a partir de verified_by_qr quando ausente (compat).
    if (!p.completion_method) {
      p.completion_method = p.verified_by_qr === true ? "qr" : "manual";
    }
    // 'qr_damaged' exige foto (regra anti-burla).
    if (p.completion_method === "qr_damaged" && !p.photo) {
      throw new Error("A foto é obrigatória quando o QR está danificado.");
    }
  }
  const item = {
    id: opts?.id ?? uuid(),
    type,
    payload,
    createdAt: Date.now(),
    status: "pending" as const,
    tries: 0,
    netFails: 0,
    lastError: null,
  } as OutboxItem;
  await withOutboxLock(async () => {
    const fresh = await _readFresh();
    try {
      await _persist([...fresh, item], true);
    } catch {
      throw new Error(
        "Não foi possível salvar no aparelho (armazenamento cheio). Mantenha o app aberto e tente novamente com internet.",
      );
    }
  });
  // Best-effort: pede ao SW pra subir a fila mesmo com o app fechado.
  void requestBackgroundSync();
  return item;
}



async function updateItem(id: string, patch: Partial<OutboxItem>) {
  await withOutboxLock(async () => {
    const fresh = await _readFresh();
    const next = fresh.map((i) => (i.id === id ? ({ ...i, ...patch } as OutboxItem) : i));
    await writeAll(next);
  });
}

async function patchPayload(id: string, patch: Partial<OccurrenceReportPayload>) {
  await withOutboxLock(async () => {
    const fresh = await _readFresh();
    const next = fresh.map((i) => {
      if (i.id !== id) return i;
      if (i.type !== "occurrence_report") return i;
      return { ...i, payload: { ...i.payload, ...patch } };
    });
    await writeAll(next);
  });
}

async function removeItem(id: string) {
  await withOutboxLock(async () => {
    const fresh = await _readFresh();
    await writeAll(fresh.filter((i) => i.id !== id));
  });
}

type SendResult = { ok: true } | { ok: false; retry: boolean; msg: string };

// Só retenta erros de rede/offline. Erros de payload/permission/constraint são finais.
const NON_RETRYABLE_PG_CODES = new Set([
  "42501",  // insufficient_privilege / RLS
  "23502",  // not_null_violation
  "23503",  // foreign_key_violation
  "23514",  // check_violation
  "22P02",  // invalid_text_representation (enum inválido)
  "23505",  // duplicate — tratado como sucesso abaixo
  "PGRST100", "PGRST101", "PGRST102", "PGRST103", "PGRST106", "PGRST202", "PGRST204",
]);

function isNetworkMsg(msg: string): boolean {
  return /network|failed to fetch|load failed|offline|timeout|timed out|ECONNRESET|ENOTFOUND/i.test(msg);
}

function classifyPgError(error: any): SendResult {
  const msg = error?.message || String(error);
  const code: string = error?.code || "";
  const status: number = Number(error?.status) || 0;
  if (code === "23505" || /duplicate key|unique/i.test(msg)) return { ok: true };
  if (NON_RETRYABLE_PG_CODES.has(code)) return { ok: false, retry: false, msg };
  if (/violates row-level|permission|forbidden|not-null|null value in column|violates check|violates foreign|invalid input syntax/i.test(msg)) {
    return { ok: false, retry: false, msg };
  }
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return { ok: false, retry: false, msg: `HTTP ${status}: ${msg}` };
  }
  if (status === 408 || status === 429 || (status >= 500 && status < 600)) {
    return { ok: false, retry: true, msg: `HTTP ${status}: ${msg}` };
  }
  const network = isNetworkMsg(msg);
  return { ok: false, retry: network, msg: network ? "offline" : msg };
}


async function patchPreventivePayload(id: string, patch: Partial<PreventiveDonePayload>) {
  await withOutboxLock(async () => {
    const fresh = await _readFresh();
    const next = fresh.map((i) => {
      if (i.id !== id) return i;
      if (i.type !== "preventive_done") return i;
      return { ...i, payload: { ...i.payload, ...patch } };
    });
    await writeAll(next);
  });
}

type PhotoInput = {
  blob: Blob;
  name: string;
  type: string;
};

/**
 * Uploads a photo to the `care-photos` bucket and returns a long-lived signed URL.
 * Shared by both preventive_done and occurrence_report senders.
 * `subdir` distinguishes storage prefixes (occurrences/ vs preventives/).
 */
async function uploadCarePhoto(
  photo: PhotoInput,
  subdir: "occurrences" | "preventives",
  ownerId: string,
  itemId: string,
): Promise<{ ok: true; url: string } | { ok: false; retry: boolean; msg: string }> {
  try {
    const rawExt = (photo.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const ext = rawExt || (photo.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${subdir}/${ownerId || "anon"}/${Date.now()}-${itemId.slice(0, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage.from("care-photos").upload(path, photo.blob, {
      cacheControl: "3600", upsert: false, contentType: photo.type || `image/${ext}`,
    });
    if (upErr) {
      const msg = upErr.message || String(upErr);
      const isNetwork = isNetworkMsg(msg);
      if (/already exists|Duplicate/i.test(msg)) {
        // fall-through: sign existing path
      } else {
        return { ok: false, retry: isNetwork, msg };
      }
    }
    return { ok: true, url: path };
  } catch (e: any) {
    const msg = e?.message ?? String(e);
    const isNetwork = isNetworkMsg(msg);
    return { ok: false, retry: isNetwork, msg };
  }
}

async function sendPreventiveDone(item: PreventiveDoneItem): Promise<SendResult> {
  const p = item.payload;
  const method: PreventiveCompletionMethod =
    p.completion_method ?? (p.verified_by_qr === true ? "qr" : "manual");

  // 1) foto (opcional em 'qr', obrigatória em 'qr_damaged', nunca em 'manual')
  let photoUrl: string | null = p.uploaded_photo_url ?? null;
  if (p.photo && !photoUrl) {
    const up = await uploadCarePhoto(p.photo, "preventives", p.done_by || "anon", item.id);
    if (!up.ok) return { ok: false, retry: up.retry, msg: up.msg };
    photoUrl = up.url || null;
    if (photoUrl) await patchPreventivePayload(item.id, { uploaded_photo_url: photoUrl });
  }

  const { error } = await (supabase as any)
    .from("care_maintenance_events")
    .insert({
      client_event_id: item.id,
      machine_id: p.machine_id,
      rule_key: p.rule_key,
      done_by: p.done_by,
      done_at: p.done_at,
      station_label: p.station_label ?? null,
      notes: p.notes ?? null,
      verified_by_qr: method === "qr",
      completion_method: method,
      antecipada: p.antecipada === true,
      photo_url: photoUrl,
    });
  if (!error) return { ok: true };
  return classifyPgError(error);
}

async function uploadOccurrencePhoto(item: OccurrenceReportItem): Promise<
  { ok: true; url: string } | { ok: false; retry: boolean; msg: string }
> {
  const p = item.payload;
  if (!p.photo) return { ok: true, url: "" };
  if (p.uploaded_photo_url) return { ok: true, url: p.uploaded_photo_url };
  return uploadCarePhoto(p.photo, "occurrences", p.reported_by, item.id);
}


async function sendOccurrenceReport(item: OccurrenceReportItem): Promise<SendResult> {
  const p = item.payload;

  // 1) foto (se houver)
  let photoUrl: string | null = p.uploaded_photo_url ?? null;
  if (p.photo && !photoUrl) {
    const up = await uploadOccurrencePhoto(item);
    if (!up.ok) return { ok: false, retry: up.retry, msg: up.msg };
    photoUrl = up.url || null;
    if (photoUrl) await patchPayload(item.id, { uploaded_photo_url: photoUrl });
  }

  // 2) insert da ocorrência (idempotente por client_report_id)
  const insertPayload: any = {
    client_report_id: item.id,
    machine_id: p.machine_id,
    reported_by: p.reported_by,
    symptoms: Array.isArray(p.symptoms) ? p.symptoms : [],
    description: p.description ?? null,
    photo_url: photoUrl, // pode ser null (foto opcional)
    usage_answer: p.usage_answer,
    status: p.status,
    station_label: p.station_label ?? null,
    interdiction_status: p.interdiction_status ?? null,
    interdiction_by: p.interdiction_by ?? null,
    interdiction_at: p.interdiction_at ?? null,
    assumed_by: p.assumed_by ?? null,
    assumed_at: p.assumed_at ?? null,
    events: Array.isArray(p.events) ? p.events : [], // NOT NULL
    created_at: new Date(item.createdAt).toISOString(),
  };

  const { error: occErr } = await (supabase as any)
    .from("care_occurrences").insert(insertPayload);
  if (occErr) {
    const cls = classifyPgError(occErr);
    if (!cls.ok) return cls;
  }

  // 3) update do status da máquina — só "escala" (parado > interdicao_solicitada > manutencao > ok)
  try {
    const abaixo = statusesAbaixoDe(p.new_machine_status);
    if (abaixo.length > 0) {
      await (supabase as any)
        .from("care_machines")
        .update({ status: p.new_machine_status })
        .eq("id", p.machine_id)
        .in("status", abaixo);
    }
  } catch {
    // não bloqueia: se o update falhar isoladamente, o próprio insert já ficou; a máquina será
    // reconciliada no próximo boot/leitura.
  }

  // 4) notificação de direcionamento (best-effort, se houver)
  if (p.notify_user_ids && p.notify_user_ids.length > 0) {
    try {
      const rows = p.notify_user_ids.filter(Boolean).map((uid) => ({
        user_id: uid,
        type: "occurrence_directed",
        title: p.notify_title ?? "Ocorrência direcionada a você",
        body: p.notify_body ?? null,
        link_machine_id: p.machine_id,
        unit_id: p.unit_id,
      }));
      if (rows.length > 0) {
        await (supabase as any).from("care_notifications").insert(rows);
      }
    } catch { /* best-effort */ }
  }

  return { ok: true };
}

export function setQueryClient(qc: QueryClient) {
  queryClientRef = qc;
}

function invalidateAfterSuccess(item: OutboxItem) {
  if (!queryClientRef) return;
  if (item.type === "preventive_done") {
    queryClientRef.invalidateQueries({ queryKey: ["care", "maintenance_events"] });
  } else if (item.type === "occurrence_report") {
    queryClientRef.invalidateQueries({ queryKey: ["care", "occurrences", item.payload.machine_id] });
    queryClientRef.invalidateQueries({ queryKey: ["care", "machines"] });
    queryClientRef.invalidateQueries({ queryKey: ["care", "history_occurrences"] });
    queryClientRef.invalidateQueries({ queryKey: ["care", "unit_occurrences"] });
  }
}

export async function flush(): Promise<void> {
  if (flushing) return;
  if (!isBrowser()) return;
  if (!onlineManager.isOnline()) return;

  flushing = true;
  try {
    const items = (await readAll()).filter((i) => i.status !== "done" && i.status !== "error");
    const resultados: ResultadoRodadaItem[] = [];
    for (const it of items) {
      await updateItem(it.id, { status: "syncing" });
      let result: SendResult;
      try {
        if (it.type === "preventive_done") {
          result = await sendPreventiveDone(it);
        } else if (it.type === "occurrence_report") {
          result = await sendOccurrenceReport(it);
        } else {
          result = { ok: false, retry: false, msg: "unknown type" };
        }
      } catch (e: any) {
        const msg = e?.message ?? String(e);
        const isNetwork = isNetworkMsg(msg);
        result = { ok: false, retry: isNetwork, msg: isNetwork ? "offline" : msg };
      }

      if (result.ok) {
        resultados.push({ id: it.id, ok: true, netFail: false });
        invalidateAfterSuccess(it);
        await removeItem(it.id);
        continue;
      }

      const netFail =
        result.retry === true && (result.msg === "offline" || isNetworkMsg(result.msg));
      resultados.push({ id: it.id, ok: false, netFail });
      const decisao = decidirFalha({
        online: onlineManager.isOnline(),
        retry: result.retry === true,
        netFail,
        tries: it.tries,
      });
      if (decisao.acao === "parar_fila") {
        // Rede caiu de verdade no meio do flush: NÃO conta falha — o item
        // volta a "pending" e a fila para até o sinal retornar.
        await updateItem(it.id, { status: "pending", lastError: result.msg });
        break;
      }
      if (decisao.acao === "rede_continua") {
        // Falha com cara de rede estando online: item volta a "pending" e a
        // fila segue — um item ruim não tranca os que vêm atrás. NUNCA vira
        // "error"; netFails é decidido no fim da rodada.
        await updateItem(it.id, { status: "pending", lastError: result.msg });
        continue;
      }
      if (decisao.acao === "retentar") {
        // Erro retryable NÃO-rede (5xx/429/408): conta tries.
        await updateItem(it.id, {
          status: "pending",
          tries: it.tries + 1,
          lastError: result.msg,
        });
        continue;
      }
      // Recusa definitiva do banco/validação ou tries esgotadas.
      await updateItem(it.id, {
        status: "error",
        tries: it.tries + 1,
        lastError: result.msg,
      });
    }

    // netFails: só incrementa nos itens que falharam com cara de rede NUMA
    // RODADA EM QUE ALGUM ITEM FOI ACEITO — aí a falha é do item (ex.: foto
    // grande estourando o timeout), não da rede. Rodada em que nada passou =
    // Wi-Fi "conectado" sem internet (caso comum na academia): não pune
    // ninguém. netFails é diagnóstico — nunca vira "error" nem tira da fila.
    const incs = incrementosNetFails(resultados);
    if (incs.length > 0) {
      const atuais = await readAll();
      for (const id of incs) {
        const cur = atuais.find((i) => i.id === id);
        if (cur && cur.status !== "done" && cur.status !== "error") {
          await updateItem(id, { netFails: (cur.netFails ?? 0) + 1 });
        }
      }
    }
  } finally {
    flushing = false;
  }
}

let installed = false;
export function installOutboxAutoFlush(qc: QueryClient) {
  setQueryClient(qc);
  if (installed || !isBrowser()) return;
  installed = true;

  const kick = () => { void flush(); };

  onlineManager.subscribe((online) => {
    if (online) kick();
  });

  window.addEventListener("online", kick);
  window.addEventListener("focus", kick);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") kick();
  });

  if (onlineManager.isOnline()) {
    setTimeout(kick, 500);
  }

  // Quando o SW faz um flush em background e a página está aberta,
  // recarrega o cache do IndexedDB e invalida as queries do React Query.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "M4_OUTBOX_FLUSHED") {
        cache = null; // força releitura do outbox
        void readAll().then(notify);
        try {
          queryClientRef?.invalidateQueries({ queryKey: ["care", "maintenance_events"] });
          queryClientRef?.invalidateQueries({ queryKey: ["care", "occurrences"] });
          queryClientRef?.invalidateQueries({ queryKey: ["care", "machines"] });
        } catch { /* noop */ }
      }
    });
  }


  setInterval(() => {
    if (!onlineManager.isOnline()) return;
    void (async () => {
      const n = await pendingCount();
      if (n > 0) void flush();
    })();
  }, 30_000);
}
