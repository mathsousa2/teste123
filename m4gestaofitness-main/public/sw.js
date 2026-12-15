// M4 GYM Finance — service worker
// HTML/navegação: NETWORK-FIRST (preserva auto-update).
// Assets estáticos (JS/CSS/fontes/imagens em /assets/ e /icons/): CACHE-FIRST
// (nomes com hash são imutáveis, então é seguro).
// API/Supabase/auth/_serverFn: bypass total.
//
// Background Sync (`m4-outbox-flush`): acorda o SW quando o sinal volta e sobe
// a fila do outbox (m4-outbox-v1) mesmo com o app fechado. Reaproveita a
// MESMA idempotência da página (client_event_id / client_report_id +
// Prefer: resolution=ignore-duplicates) para nunca duplicar.

// Preview e deploys da Vercel (atrás do login dela) NÃO usam service worker: lá a busca da página
// nova pode cair no login, e o SW servia a cópia velha (16/10: o Gustavo precisava limpar os dados do
// site a cada atualização). O register-sw já não registra nesses hosts; este bloco desfaz um SW que
// ficou instalado de antes — o navegador busca o sw.js de novo a cada navegação, instala este,
// e ele apaga os caches, se desregistra e recarrega as abas abertas.
const SEM_SW = self.location.hostname.startsWith("preview.") || self.location.hostname.endsWith(".vercel.app");
if (SEM_SW) {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
        await self.registration.unregister();
        const abas = await self.clients.matchAll({ type: "window" });
        for (const aba of abas) aba.navigate(aba.url).catch(() => {});
      })(),
    );
  });
}

const HTML_CACHE = "m4-html-v1";
// v3 (11/11/2026): ícones novos do M4 — o cache antigo de /icons/ sai na ativação.
// v4 (12/11/2026): assets pedidos sem cookie (ver o fetch de /assets/).
const ASSET_CACHE = "m4-assets-v4";
const CURRENT_CACHES = new Set([HTML_CACHE, ASSET_CACHE]);

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("m4-") && !CURRENT_CACHES.has(n))
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

function shouldBypass(url) {
  return (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_serverFn") ||
    url.pathname.startsWith("/__l5e/") ||
    url.hostname.endsWith(".supabase.co") ||
    url.hostname.endsWith(".supabase.in") ||
    url.pathname.includes("/auth/")
  );
}

// /assets/ tem hash real no nome -> imutável, cache-first.
function isImmutableAsset(url) {
  const p = url.pathname;
  if (p.startsWith("/assets/")) return true;
  if (p.startsWith("/fonts/")) return true;
  return false;
}

// Caminhos estáveis de public/ (sem hash): /icons/, manifests e arquivos da
// raiz. Servem do cache na hora, mas revalidam em paralelo (SWR).
function isRevalidatingAsset(url) {
  const p = url.pathname;
  if (isImmutableAsset(url)) return false;
  if (p.startsWith("/icons/")) return true;
  if (/^\/[^/]*manifest[^/]*\.webmanifest$/i.test(p)) return true;
  return /\.(?:js|mjs|css|woff2?|ttf|otf|eot|png|jpg|jpeg|gif|svg|webp|avif|ico)$/i.test(p);
}

self.addEventListener("fetch", (event) => {
  if (SEM_SW) return;
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (shouldBypass(url)) return;

  const isNav =
    req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html");

  if (isNav) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(HTML_CACHE);
          cache.put(req, fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cached = await caches.match(req);
          if (cached) return cached;
          const fallback = await caches.match("/");
          if (fallback) return fallback;
          return new Response("Offline", { status: 503 });
        }
      })(),
    );
    return;
  }

  if (isImmutableAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          // 12/11/2026: arquivo de /assets/ é público — pede SEM cookies. Um
          // cookie de fixação de versão da Vercel prendia o Chrome do Gustavo a
          // um deploy antigo: o HTML vinha novo e os .js davam 404 (site preso
          // na tela de carregamento). Medido: com cookies 404, sem cookies 200.
          let fresh = await fetch(req.url, { credentials: "omit", cache: req.cache === "only-if-cached" ? "default" : req.cache });
          if (!fresh.ok) fresh = await fetch(req);
          if (fresh && fresh.ok && (fresh.type === "basic" || fresh.type === "default")) {
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const any = await caches.match(req);
          if (any) return any;
          return new Response("Offline asset", { status: 504 });
        }
      })(),
    );
    return;
  }

  if (isRevalidatingAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(req);
        const network = fetch(req)
          .then((fresh) => {
            if (fresh && fresh.ok && (fresh.type === "basic" || fresh.type === "default")) {
              cache.put(req, fresh.clone()).catch(() => {});
            }
            return fresh;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(network);
          return cached;
        }
        const fresh = await network;
        if (fresh) return fresh;
        const any = await caches.match(req);
        if (any) return any;
        return new Response("Offline asset", { status: 504 });
      })(),
    );
  }
});

// ============================================================
// Background Sync — flush do outbox sem aba aberta.
// ============================================================

const OUTBOX_KEY = "m4-outbox-v1";
const AUTH_KEY = "m4-auth";
const IDB_DB = "keyval-store";
const IDB_STORE = "keyval";
const MAX_TRIES = 8;
// Espelho do outboxPolitica.ts (página): falha com cara de rede NUNCA vira
// "error" e nunca tira o item da fila. netFails só conta em rodada em que
// algum item foi aceito (rede comprovadamente funcionou) e é só diagnóstico.

self.addEventListener("sync", (event) => {
  if (event.tag === "m4-outbox-flush") {
    event.waitUntil(flushOutboxInSW());
  }
});

// Mensagem manual (debug/fallback): permite disparar o mesmo flush por postMessage.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "M4_SYNC_OUTBOX") {
    event.waitUntil(flushOutboxInSW().catch(() => {}));
  }
});

// ---------- IndexedDB helpers (compatíveis com idb-keyval) ----------

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB, 1);
    req.onupgradeneeded = () => {
      try {
        req.result.createObjectStore(IDB_STORE);
      } catch { /* já existe */ }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbSet(key, value) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---------- classificação de erro ----------

const NON_RETRYABLE_CODES = new Set([
  "42501", "23502", "23503", "23514", "22P02", "23505",
  "PGRST100", "PGRST101", "PGRST102", "PGRST103", "PGRST106", "PGRST202", "PGRST204",
]);

function isNetworkError(err) {
  const msg = (err && (err.message || String(err))) || "";
  return /network|failed to fetch|load failed|offline|timeout|timed out|ECONN|ENOTFOUND/i.test(msg);
}

async function classifyHttp(resp) {
  // 2xx: ok. 409/duplicate: tratamos como ok (ignore-duplicates).
  if (resp.ok) return { ok: true };
  if (resp.status === 409) return { ok: true };
  let body = "";
  try { body = await resp.text(); } catch { /* noop */ }
  let code = "";
  try {
    const parsed = JSON.parse(body);
    code = parsed && (parsed.code || parsed.error) || "";
    if (parsed && /duplicate|unique/i.test(parsed.message || "")) return { ok: true };
  } catch { /* body não-json */ }
  const retryable = resp.status === 408 || resp.status === 429 || resp.status >= 500;
  if (NON_RETRYABLE_CODES.has(code)) return { ok: false, retry: false, msg: `HTTP ${resp.status} ${code} ${body}` };
  return { ok: false, retry: retryable, msg: `HTTP ${resp.status} ${body}` };
}

// ---------- auth (SW não renova token; deixa a página cuidar disso) ----------

function isAccessTokenFresh(auth) {
  if (!auth || !auth.access_token || !auth.expires_at) return false;
  const now = Math.floor(Date.now() / 1000);
  return auth.expires_at - 30 > now;
}

function authHeaders(auth, extra) {
  const h = {
    "apikey": auth.anonKey,
    "Authorization": `Bearer ${auth.access_token}`,
  };
  if (extra) Object.assign(h, extra);
  return h;
}

// ---------- Web Locks: serializa mutações do outbox com a página ----------

async function withOutboxLock(fn) {
  try {
    if (self.locks && typeof self.locks.request === "function") {
      return await self.locks.request("m4-outbox-lock", fn);
    }
  } catch { /* fallthrough */ }
  return fn();
}

// Modifica APENAS o item alvo por id na fila fresca, preservando concorrentes.
async function mutateItemInPlace(itemId, patch) {
  await withOutboxLock(async () => {
    let cur;
    try { cur = await idbGet(OUTBOX_KEY); } catch { return; }
    if (!Array.isArray(cur)) return;
    const next = cur.map((x) => (x && x.id === itemId ? { ...x, ...patch } : x));
    await idbSet(OUTBOX_KEY, next);
  });
}

async function removeItemById(itemId) {
  await withOutboxLock(async () => {
    let cur;
    try { cur = await idbGet(OUTBOX_KEY); } catch { return; }
    if (!Array.isArray(cur)) return;
    await idbSet(OUTBOX_KEY, cur.filter((x) => !x || x.id !== itemId));
  });
}

// ---------- upload de foto (compartilhado por preventiva e ocorrência) ----------

async function uploadCarePhotoSW(photo, subdir, ownerId, itemId, auth) {
  const rawExt = ((photo.name || "").split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ext = rawExt || (((photo.type || "image/jpg").split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "")) || "jpg";
  const path = `${subdir}/${ownerId || "anon"}/${Date.now()}-${itemId.slice(0, 8)}.${ext}`;
  const contentType = photo.type || `image/${ext}`;

  const upResp = await fetch(`${auth.supabaseUrl}/storage/v1/object/care-photos/${encodeURI(path)}`, {
    method: "POST",
    headers: authHeaders(auth, {
      "Content-Type": contentType,
      "x-upsert": "false",
      "cache-control": "3600",
    }),
    body: photo.blob,
  });
  if (!upResp.ok && upResp.status !== 409) {
    let txt = ""; try { txt = await upResp.text(); } catch {}
    if (!/already exists|Duplicate/i.test(txt)) {
      const retry = upResp.status >= 500 || upResp.status === 408 || upResp.status === 429;
      return { ok: false, retry, msg: `upload HTTP ${upResp.status} ${txt}` };
    }
  }

  return { ok: true, url: path };
}

// ---------- send: preventive_done ----------

async function sendPreventiveDone(item, auth) {
  const p = item.payload;
  const method = p.completion_method || (p.verified_by_qr === true ? "qr" : "manual");

  // 1) foto: upload se ainda não subiu (opcional em qr, obrigatória em qr_damaged)
  let photoUrl = p.uploaded_photo_url || null;
  if (p.photo && p.photo.blob && !photoUrl) {
    const up = await uploadCarePhotoSW(p.photo, "preventives", p.done_by || "anon", item.id, auth);
    if (!up.ok) return { ok: false, retry: up.retry, msg: up.msg };
    photoUrl = up.url || null;
    if (photoUrl) {
      // Persiste o path já enviado no MESMO item, sem estampar snapshot do array inteiro.
      await mutateItemInPlace(item.id, {
        payload: { ...p, uploaded_photo_url: photoUrl },
      });
    }
  }

  const body = {
    client_event_id: item.id,
    machine_id: p.machine_id,
    rule_key: p.rule_key,
    done_by: p.done_by,
    done_at: p.done_at,
    station_label: p.station_label != null ? p.station_label : null,
    notes: p.notes != null ? p.notes : null,
    verified_by_qr: method === "qr",
    completion_method: method,
    antecipada: p.antecipada === true,
    photo_url: photoUrl,
  };
  const resp = await fetch(`${auth.supabaseUrl}/rest/v1/care_maintenance_events`, {
    method: "POST",
    headers: authHeaders(auth, {
      "Content-Type": "application/json",
      "Prefer": "resolution=ignore-duplicates,return=minimal",
    }),
    body: JSON.stringify(body),
  });
  return classifyHttp(resp);
}

// ---------- send: occurrence_report ----------

async function uploadOccurrencePhoto(item, auth) {
  const p = item.payload;
  if (!p.photo || !p.photo.blob) return { ok: true, url: p.uploaded_photo_url || "" };
  if (p.uploaded_photo_url) return { ok: true, url: p.uploaded_photo_url };
  return uploadCarePhotoSW(p.photo, "occurrences", p.reported_by, item.id, auth);
}

// Espelho em JS puro de src/lib/care/statusMaquina.ts (o SW não importa módulos).
const ORDEM_STATUS = { ok: 0, manutencao: 1, interdicao_solicitada: 2, parado: 3 };
function statusesAbaixoDe(novo) {
  const rank = Object.prototype.hasOwnProperty.call(ORDEM_STATUS, novo) ? ORDEM_STATUS[novo] : 0;
  return Object.keys(ORDEM_STATUS).filter((s) => ORDEM_STATUS[s] < rank);
}

async function sendOccurrenceReport(item, auth) {
  const p = item.payload;

  let photoUrl = p.uploaded_photo_url || null;
  if (p.photo && !photoUrl) {
    const up = await uploadOccurrencePhoto(item, auth);
    if (!up.ok) return { ok: false, retry: up.retry, msg: up.msg };
    photoUrl = up.url || null;
    if (photoUrl) {
      await mutateItemInPlace(item.id, {
        payload: { ...p, uploaded_photo_url: photoUrl },
      });
    }
  }

  const body = {
    client_report_id: item.id,
    machine_id: p.machine_id,
    reported_by: p.reported_by,
    symptoms: Array.isArray(p.symptoms) ? p.symptoms : [],
    description: p.description != null ? p.description : null,
    photo_url: photoUrl,
    usage_answer: p.usage_answer,
    status: p.status,
    station_label: p.station_label != null ? p.station_label : null,
    interdiction_status: p.interdiction_status != null ? p.interdiction_status : null,
    interdiction_by: p.interdiction_by != null ? p.interdiction_by : null,
    interdiction_at: p.interdiction_at != null ? p.interdiction_at : null,
    assumed_by: p.assumed_by != null ? p.assumed_by : null,
    assumed_at: p.assumed_at != null ? p.assumed_at : null,
    events: Array.isArray(p.events) ? p.events : [],
    created_at: new Date(item.createdAt).toISOString(),
  };

  const occResp = await fetch(`${auth.supabaseUrl}/rest/v1/care_occurrences`, {
    method: "POST",
    headers: authHeaders(auth, {
      "Content-Type": "application/json",
      "Prefer": "resolution=ignore-duplicates,return=minimal",
    }),
    body: JSON.stringify(body),
  });
  const cls = await classifyHttp(occResp);
  if (!cls.ok) return cls;

  // update do status da máquina — best-effort, só "escala"
  // (parado > interdicao_solicitada > manutencao > ok). O filtro
  // status=in.(...) impede que um relato sincronizado fora de ordem
  // rebaixe o status de uma máquina mais grave.
  try {
    const abaixo = statusesAbaixoDe(p.new_machine_status);
    if (abaixo.length > 0) {
      await fetch(`${auth.supabaseUrl}/rest/v1/care_machines?id=eq.${encodeURIComponent(p.machine_id)}&status=in.(${abaixo.join(",")})`, {
        method: "PATCH",
        headers: authHeaders(auth, {
          "Content-Type": "application/json",
          "Prefer": "return=minimal",
        }),
        body: JSON.stringify({ status: p.new_machine_status }),
      });
    }
  } catch { /* noop */ }

  // notificação direcionada — best-effort
  if (p.notify_user_ids && p.notify_user_ids.length > 0) {
    try {
      const rows = p.notify_user_ids.filter(Boolean).map((uid) => ({
        user_id: uid,
        type: "occurrence_directed",
        title: p.notify_title || "Ocorrência direcionada a você",
        body: p.notify_body || null,
        link_machine_id: p.machine_id,
        unit_id: p.unit_id,
      }));
      if (rows.length > 0) {
        await fetch(`${auth.supabaseUrl}/rest/v1/care_notifications`, {
          method: "POST",
          headers: authHeaders(auth, {
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
          }),
          body: JSON.stringify(rows),
        });
      }
    } catch { /* noop */ }
  }

  return { ok: true };
}

// ---------- flush ----------

async function flushOutboxInSW() {
  // 1) checa se há algo pendente e credencial VÁLIDA (sem renovar token no SW).
  let snapshot;
  try {
    snapshot = await idbGet(OUTBOX_KEY);
  } catch {
    return;
  }
  if (!Array.isArray(snapshot) || snapshot.length === 0) return;

  let auth;
  try {
    auth = await idbGet(AUTH_KEY);
  } catch { /* noop */ }
  if (!auth || !auth.supabaseUrl || !auth.anonKey) return;

  // SW nunca chama /auth/v1/token — rotacionar refresh_token do SW desloga o usuário.
  // Se o access_token estiver expirado, aborta silenciosamente e deixa a página resolver.
  if (!isAccessTokenFresh(auth)) return;

  // 2) planejamento: pega IDs pendentes num snapshot inicial.
  //    Cada envio relê a fila fresca (dentro do lock) para não sobrescrever concorrentes.
  const targetIds = snapshot
    .filter((it) => it && it.id && it.status !== "done" && it.status !== "error" && it.status !== "syncing")
    .map((it) => it.id);

  let networkFailure = false;
  const resultados = [];

  for (const itemId of targetIds) {
    // Relê fresh + marca "syncing" apenas nesse item (sob lock).
    let current;
    await withOutboxLock(async () => {
      let cur;
      try { cur = await idbGet(OUTBOX_KEY); } catch { return; }
      if (!Array.isArray(cur)) return;
      const found = cur.find((x) => x && x.id === itemId);
      if (!found) { current = null; return; }
      if (found.status === "syncing") { current = null; return; } // página está enviando
      if (found.status === "done" || found.status === "error") { current = null; return; }
      current = { ...found, status: "syncing" };
      const next = cur.map((x) => (x && x.id === itemId ? current : x));
      await idbSet(OUTBOX_KEY, next);
    });
    if (!current) continue;

    let result;
    try {
      if (current.type === "preventive_done") {
        result = await sendPreventiveDone(current, auth);
      } else if (current.type === "occurrence_report") {
        result = await sendOccurrenceReport(current, auth);
      } else {
        result = { ok: false, retry: false, msg: "unknown type" };
      }
    } catch (e) {
      if (isNetworkError(e)) {
        result = { ok: false, retry: true, msg: "offline" };
      } else {
        result = { ok: false, retry: false, msg: (e && e.message) || String(e) };
      }
    }

    const isNet = result && !result.ok && result.retry && (result.msg === "offline" || isNetworkError({ message: result.msg }));

    if (result.ok) {
      resultados.push({ id: itemId, ok: true, netFail: false });
      await removeItemById(itemId);
    } else if (isNet) {
      const offline = typeof navigator === "undefined" || navigator.onLine === false;
      if (offline) {
        // Sinal ruim de verdade: NÃO incrementa contadores — item volta a
        // "pending" e a fila para; o Background Sync re-agenda quando voltar.
        await mutateItemInPlace(itemId, { status: "pending", lastError: result.msg });
        networkFailure = true;
        break;
      }
      // Online com falha com cara de rede: item volta a "pending" e a fila
      // segue — NUNCA vira "error". netFails é contado no fim da rodada e só
      // se algum item passou (rede comprovadamente funcionou).
      resultados.push({ id: itemId, ok: false, netFail: true });
      await mutateItemInPlace(itemId, { status: "pending", lastError: result.msg });
    } else if (result.retry && (current.tries || 0) + 1 < MAX_TRIES) {
      resultados.push({ id: itemId, ok: false, netFail: false });
      await mutateItemInPlace(itemId, {
        status: "pending",
        tries: (current.tries || 0) + 1,
        lastError: result.msg,
      });
    } else {
      resultados.push({ id: itemId, ok: false, netFail: false });
      await mutateItemInPlace(itemId, {
        status: "error",
        tries: (current.tries || 0) + 1,
        lastError: result.msg,
      });
    }
  }

  // netFails: só incrementa nos itens que falharam com cara de rede numa
  // rodada em que algum item foi aceito (a falha é do item, não da rede).
  // Rodada em que nada passou = Wi-Fi mentiroso: não pune ninguém.
  if (resultados.some((r) => r.ok)) {
    for (const r of resultados) {
      if (r.ok || !r.netFail) continue;
      await withOutboxLock(async () => {
        let cur;
        try { cur = await idbGet(OUTBOX_KEY); } catch { return; }
        if (!Array.isArray(cur)) return;
        const next = cur.map((x) =>
          x && x.id === r.id && x.status !== "done" && x.status !== "error"
            ? { ...x, netFails: (x.netFails || 0) + 1 }
            : x,
        );
        await idbSet(OUTBOX_KEY, next);
      });
    }
  }

  // Avisa páginas abertas (se houver) pra invalidarem os caches do React Query.
  try {
    const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
    for (const c of clientsList) {
      c.postMessage({ type: "M4_OUTBOX_FLUSHED" });
    }
  } catch { /* noop */ }

  if (networkFailure) {
    throw new Error("network-retry");
  }
}
