import { toast } from "sonner";
import { onlineManager } from "@tanstack/react-query";

/**
 * Detecta Background Sync por FEATURE (não user-agent).
 * Android/Chrome: true. iPhone/Safari: false.
 */
export function hasBackgroundSync(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "SyncManager" in window;
}

export function isOnlineNow(): boolean {
  try {
    return onlineManager.isOnline();
  } catch {
    return typeof navigator !== "undefined" ? navigator.onLine !== false : true;
  }
}

/**
 * Rodapé (description) do toast, adaptado por plataforma.
 * ONLINE → undefined (sem rodapé pendente).
 */
export function pendingFooter(online = isOnlineNow()): string | undefined {
  if (online) return undefined;
  if (hasBackgroundSync()) {
    return "Salvo no aparelho — sobe sozinho quando o seu sinal de internet voltar.";
  }
  return "Salvo no aparelho — reabra o app com internet para enviar os registros pendentes.";
}

type ReportKind = "interditar" | "ressalva";

export function toastReport(opts: {
  kind: ReportKind;
  directedName?: string | null;
  autoConfirmed?: boolean;
  online?: boolean;
}) {
  const online = opts.online ?? isOnlineNow();
  const description = pendingFooter(online);

  if (opts.directedName) {
    const title = `Direcionada para ${opts.directedName}`;
    toast.success(title, description ? { description } : undefined);
    return;
  }

  if (opts.kind === "interditar") {
    const title = opts.autoConfirmed
      ? "Máquina interditada"
      : "Interdição solicitada — aguardando confirmação";
    toast.error(title, description ? { description } : undefined);
    return;
  }

  // ressalva
  toast.warning("Problema reportado · máquina em uso", description ? { description } : undefined);
}

type PreventiveMethod = "qr" | "qr_damaged" | "manual" | "link";

function methodSuffix(method: PreventiveMethod): string {
  if (method === "qr") return "· verificada por QR";
  if (method === "qr_damaged") return "· QR danificado (foto)";
  if (method === "link") return "· pelo link do QR";
  return "· manual, sem QR";
}

export function toastPreventiva(opts: {
  method: PreventiveMethod;
  count?: number; // para "Marcar tudo OK"
  online?: boolean;
}) {
  const online = opts.online ?? isOnlineNow();
  const description = pendingFooter(online);
  const base = opts.count && opts.count > 1
    ? `${opts.count} preventivas registradas`
    : "Preventiva registrada";
  const title = `${base} ${methodSuffix(opts.method)}`;
  const opts2 = description ? { description } : undefined;
  if (opts.method === "qr") toast.success(title, opts2);
  else toast.warning(title, opts2);
}
