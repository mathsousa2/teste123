// Registro guardado do service worker. Nunca roda em preview/dev/iframe.
// Suporta ?sw=off como kill switch.
//
// Estratégia de auto-update:
// - O sw.js já faz skipWaiting() + clientsClaim() na ativação, então um SW
//   recém instalado assume o controle imediatamente.
// - Aqui forçamos checagens frequentes (intervalo curto + on focus/visibility)
//   para que abas abertas há muito tempo peguem novos deploys, mostramos um
//   toast curto quando uma nova versão for detectada e recarregamos a página
//   assim que o novo SW assume o controle (controllerchange).

import { toast } from "sonner";

const SW_URL = "/sw.js";
const UPDATE_INTERVAL_MS = 60 * 1000;

function shouldRegister(): boolean {
  if (typeof window === "undefined") return false;
  if (!("serviceWorker" in navigator)) return false;
  if (!import.meta.env.PROD) return false;

  try {
    if (window.self !== window.top) return false;
  } catch {
    return false;
  }

  const host = window.location.hostname;
  // preview fixo e deploys da Vercel ficam atrás do login da Vercel: a busca da página nova cai no
  // login, o SW trata como «offline» e serve a cópia velha para sempre (medido em 15/10 — o Gustavo
  // via a versão anterior em cada endereço que já tinha aberto). O comentário do topo já dizia
  // «nunca roda em preview»; faltava esta checagem
  if (host.startsWith("preview.") || host.endsWith(".vercel.app") || host === "localhost") return false;

  const params = new URLSearchParams(window.location.search);
  if (params.get("sw") === "off") return false;

  return true;
}

async function unregisterMatching() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
          return url.endsWith(SW_URL);
        })
        .map((r) => r.unregister()),
    );
  } catch {
    /* noop */
  }
}

let updateToastShown = false;
function notifyUpdating() {
  if (updateToastShown) return;
  updateToastShown = true;
  try {
    toast.message("Atualizando para a nova versão…", { duration: 4000 });
  } catch {
    /* noop */
  }
}

function watchForUpdates(reg: ServiceWorkerRegistration) {
  const handleInstalling = (sw: ServiceWorker | null) => {
    if (!sw) return;
    sw.addEventListener("statechange", () => {
      if (sw.state === "installed" && navigator.serviceWorker.controller) {
        // Nova versão pronta. O sw.js chama skipWaiting() no install, então
        // ele vai ativar e disparar controllerchange logo em seguida.
        notifyUpdating();
        // Garante a troca mesmo se algum SW antigo não fizer skipWaiting.
        try { sw.postMessage({ type: "SKIP_WAITING" }); } catch { /* noop */ }
      }
    });
  };

  if (reg.waiting && navigator.serviceWorker.controller) {
    notifyUpdating();
    try { reg.waiting.postMessage({ type: "SKIP_WAITING" }); } catch { /* noop */ }
  }
  handleInstalling(reg.installing);
  reg.addEventListener("updatefound", () => handleInstalling(reg.installing));
}

export function registerServiceWorker() {
  if (!shouldRegister()) {
    void unregisterMatching();
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(SW_URL, { scope: "/" })
      .then((reg) => {
        watchForUpdates(reg);

        // Checagem imediata e periódica curta para pegar deploys novos.
        reg.update().catch(() => {});
        setInterval(() => reg.update().catch(() => {}), UPDATE_INTERVAL_MS);

        // Também checa quando a aba volta ao foco / fica visível.
        const checkNow = () => reg.update().catch(() => {});
        window.addEventListener("focus", checkNow);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checkNow();
        });

        // Quando o novo SW assume o controle, recarrega para servir os assets novos.
        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      })
      .catch(() => {
        /* noop */
      });
  });
}
