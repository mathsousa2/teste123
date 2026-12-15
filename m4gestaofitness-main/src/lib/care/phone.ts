// Normaliza um telefone brasileiro para E.164 (+55DDDNUMERO).
// - Aceita entrada livre com máscara: "(11) 99999-9999", "11 99999 9999", "+55 11 99999-9999".
// - Se o usuário já vier com DDI (55...), respeita.
// - Se vier só com DDD + número (10 ou 11 dígitos), assume Brasil (+55).
// - Retorna null se não for possível montar um número válido.
export function normalizePhoneBR(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D+/g, "");
  if (!digits) return null;

  let national = digits;
  if (digits.length >= 12 && digits.startsWith("55")) {
    national = digits.slice(2);
  }

  // DDD (2) + número (8 fixo ou 9 celular) → 10 ou 11 dígitos
  if (national.length !== 10 && national.length !== 11) return null;
  const ddd = Number(national.slice(0, 2));
  if (!(ddd >= 11 && ddd <= 99)) return null;

  return `+55${national}`;
}

// Formata "+5511999998888" para "(11) 99999-8888" para exibição.
export function formatPhoneBR(e164: string | null | undefined): string {
  if (!e164) return "";
  const digits = String(e164).replace(/\D+/g, "");
  const nat = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (nat.length === 11) return `(${nat.slice(0, 2)}) ${nat.slice(2, 7)}-${nat.slice(7)}`;
  if (nat.length === 10) return `(${nat.slice(0, 2)}) ${nat.slice(2, 6)}-${nat.slice(6)}`;
  return e164;
}

// Session-scoped bypass of the phone verification gate. Only set when the
// WhatsApp provider is unreachable, so the user is not locked out of the app.
const PHONE_GATE_BYPASS_KEY = "care-phone-gate-bypass";
export function hasBypassedPhoneGate(userId: string | null | undefined): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(PHONE_GATE_BYPASS_KEY) === userId;
  } catch {
    return false;
  }
}
export function setBypassPhoneGate(userId: string) {
  if (typeof window === "undefined") return;
  try { window.sessionStorage.setItem(PHONE_GATE_BYPASS_KEY, userId); } catch {}
}
export function clearBypassPhoneGate() {
  if (typeof window === "undefined") return;
  try { window.sessionStorage.removeItem(PHONE_GATE_BYPASS_KEY); } catch {}
}

