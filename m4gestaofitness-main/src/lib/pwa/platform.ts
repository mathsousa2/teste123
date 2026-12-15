// Detecção de plataforma para as instruções de instalação.
// Nunca mostrar passos de um sistema para quem está em outro.

export type InstallPlatform = "ios" | "android" | "desktop" | "unknown";

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mm = window.matchMedia?.("(display-mode: standalone)").matches;
  const ios = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return Boolean(mm || ios);
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined" || typeof document === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (/Mac/.test(ua) && "ontouchend" in document);
}

export function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent || "");
}

export function isMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  return uaMobile || coarse || isIOS();
}

/**
 * Plataforma para o passo a passo de instalação.
 * - ios: Safari (iPhone/iPad) — Compartilhar → Adicionar à Tela de Início
 * - android: Chrome/Samsung Internet — menu → Instalar app
 * - desktop: barra de endereço / menu do navegador
 * - unknown: navegador sem suporte conhecido (in-app browsers, Firefox iOS etc.)
 */
export function detectInstallPlatform(): InstallPlatform {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent || "";

  if (isIOS()) {
    // Instalação só existe no Safari do iOS. Chrome/Firefox/in-app: sem suporte.
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    return isSafari ? "ios" : "unknown";
  }

  if (isAndroid()) {
    const chromium = /Chrome|Chromium|SamsungBrowser|Edg/i.test(ua);
    // Navegadores dentro de apps (Instagram, Facebook, WhatsApp) não instalam.
    const inApp = /FBAN|FBAV|Instagram|Line\/|wv\)/i.test(ua);
    return chromium && !inApp ? "android" : "unknown";
  }

  if (isMobileDevice()) return "unknown";

  const desktopChromium = /Chrome|Chromium|Edg/i.test(ua) && !/OPR/i.test(ua);
  return desktopChromium ? "desktop" : "unknown";
}
