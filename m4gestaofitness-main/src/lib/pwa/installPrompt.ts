// Captura do beforeinstallprompt o mais cedo possível.
//
// O Chrome dispara `beforeinstallprompt` durante o carregamento da página —
// muitas vezes ANTES de qualquer componente React montar. Se o ouvinte só for
// registrado num useEffect, o evento se perde e o usuário nunca vê o
// instalador nativo (caindo nas instruções manuais).
//
// Este módulo é importado no ponto de entrada do cliente (src/routes/__root.tsx),
// então o ouvinte é instalado na avaliação do bundle.

export type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: BIPEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    emit();
  });
}

export function getInstallPrompt(): BIPEvent | null {
  return deferred;
}

export function wasInstalled(): boolean {
  return installed;
}

export function onInstallPromptChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Dispara o instalador nativo. Retorna true se o usuário aceitou. */
export async function triggerInstallPrompt(): Promise<boolean> {
  const evt = deferred;
  if (!evt) return false;
  try {
    await evt.prompt();
    const choice = await evt.userChoice;
    deferred = null;
    emit();
    return choice.outcome === "accepted";
  } catch {
    return false;
  }
}

/** Chrome/Android: detecta se o PWA já está instalado neste aparelho. */
export async function isAlreadyInstalled(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as unknown as {
    getInstalledRelatedApps?: () => Promise<Array<{ id?: string; url?: string }>>;
  };
  if (typeof nav.getInstalledRelatedApps !== "function") return false;
  try {
    const apps = await nav.getInstalledRelatedApps();
    return apps.length > 0;
  } catch {
    return false;
  }
}
