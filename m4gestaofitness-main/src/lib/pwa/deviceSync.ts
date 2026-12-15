// Batimento de "saúde da sincronização": lê o estado da outbox e faz upsert
// em care_device_sync. NUNCA lança, NUNCA entra na fila offline: se falhar,
// silencia. É apenas telemetria pra gestão saber que existe registro preso
// em algum aparelho.

import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/lib/care/localUser";
import { getCareUnitState } from "@/components/care/careUnitStore";
import { listAll, subscribeOutbox, type OutboxItem } from "@/lib/pwa/outbox";
import { getDeviceId, getPlatformLabel } from "@/lib/pwa/deviceId";

function truncate(s: string | null | undefined, n = 200): string | null {
  if (!s) return null;
  const t = String(s);
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}

function summarize(items: OutboxItem[]) {
  let pending = 0;
  let errors = 0;
  let oldestPending: number | null = null;
  let lastError: { at: number; msg: string | null } | null = null;
  for (const it of items) {
    if (it.status === "pending" || it.status === "syncing") {
      pending += 1;
      if (oldestPending === null || it.createdAt < oldestPending) oldestPending = it.createdAt;
    } else if (it.status === "error") {
      errors += 1;
      const at = it.createdAt;
      if (!lastError || at > lastError.at) lastError = { at, msg: it.lastError ?? null };
    }
  }
  return { pending, errors, oldestPending, lastError };
}

export async function reportDeviceSync(): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const { data: udata } = await getLocalUser();
    const uid = udata.user?.id;
    if (!uid) return;

    const items = await listAll().catch(() => [] as OutboxItem[]);
    const { pending, errors, oldestPending, lastError } = summarize(items);

    const unitId = getCareUnitState().unitId ?? null;
    const deviceId = getDeviceId();
    const nowIso = new Date().toISOString();

    await supabase
      .from("care_device_sync")
      .upsert(
        {
          user_id: uid,
          device_id: deviceId,
          unit_id: unitId,
          pending_count: pending,
          error_count: errors,
          oldest_pending_at: oldestPending ? new Date(oldestPending).toISOString() : null,
          last_error: truncate(lastError?.msg ?? null, 200),
          platform: getPlatformLabel(),
          last_seen_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "user_id,device_id" },
      );
  } catch {
    /* best-effort */
  }
}

let installed = false;
export function installDeviceSyncReporter() {
  if (installed) return;
  if (typeof window === "undefined") return;
  installed = true;

  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = (delay = 10_000) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void reportDeviceSync();
    }, delay);
  };

  // Boot: envia logo (curto atraso pra deixar a app hidratar)
  schedule(1500);

  // Mudanças na fila -> debounce 10s
  subscribeOutbox(() => schedule(10_000));

  // Voltou online -> envia rápido
  window.addEventListener("online", () => schedule(500));
}
