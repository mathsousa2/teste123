// Identidade estável do aparelho para o batimento de sincronização.
// Persistida em localStorage; se falhar (privado/sem storage), gera uma
// por sessão em memória — nunca lança.

const KEY = "m4-device-id";
let memId: string | null = null;

function uuid(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return (crypto as any).randomUUID();
    }
  } catch { /* noop */ }
  // fallback simples
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getDeviceId(): string {
  if (typeof window === "undefined") {
    return memId ?? (memId = uuid());
  }
  try {
    const cur = window.localStorage.getItem(KEY);
    if (cur && cur.length > 0) return cur;
    const id = uuid();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return memId ?? (memId = uuid());
  }
}

export function getPlatformLabel(): string {
  if (typeof navigator === "undefined") return "Desktop";
  const ua = navigator.userAgent || "";
  let os = "Desktop";
  if (/iPad|iPhone|iPod/.test(ua)) os = "iPhone";
  else if (/Android/.test(ua)) os = "Android";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X/.test(ua)) os = "Mac";
  else if (/Linux/.test(ua)) os = "Linux";

  let br = "Browser";
  if (/Edg\//.test(ua)) br = "Edge";
  else if (/OPR\//.test(ua)) br = "Opera";
  else if (/Chrome\//.test(ua) && !/Edg\/|OPR\//.test(ua)) br = "Chrome";
  else if (/Firefox\//.test(ua)) br = "Firefox";
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) br = "Safari";

  return `${os} · ${br}`;
}
