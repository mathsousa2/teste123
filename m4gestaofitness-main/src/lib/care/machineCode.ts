// Códigos de máquina do M4 Care.
// Formatos aceitos pelo parser:
//   - "RDP-MAQ-002" (legado, exibido na UI e codificado no QR da ficha)
//   - "RDP-002"     (forma com hífen simples)
//   - "RDP002"      (compacto, impresso nas etiquetas físicas)
//   - "/care/m/<código>" (caminho relativo)
//   - URLs de QR contendo "/care/m/<código>" no CAMINHO — somente se o host
//     estiver na allowlist (ver qrHostAllowed). Query/hash nunca contam.
// Formato canônico (saída de canonicalMachineCode): "RDP-MAQ-002".

/** Origem oficial das etiquetas de QR (fonte única; etiquetaOficial re-exporta). */
export const BASE_QR = "https://m4gestaofitness.com.br";

/**
 * Hosts aceitos num QR em forma de URL absoluta. Um QR impresso por terceiros
 * apontando para outro domínio NÃO vale como verificação de presença.
 */
function qrHostAllowed(hostname: string): boolean {
  const h = hostname.toLowerCase();
  let oficial: string;
  try {
    oficial = new URL(BASE_QR).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (h === oficial || h === `www.${oficial}`) return true;
  if (h === "localhost" || h === "127.0.0.1") return true; // desenvolvimento
  return false;
}

/**
 * Extrai o código de dentro de uma URL de QR, se for o caso.
 * Devolve null quando a entrada é uma URL absoluta de host desconhecido.
 */
function stripQrUrl(raw: string): string | null {
  let s = raw.trim();
  const absolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) || s.startsWith("//");
  if (absolute) {
    let u: URL | null = null;
    try {
      u = new URL(s.startsWith("//") ? `https:${s}` : s);
    } catch {
      u = null;
    }
    if (!u || !qrHostAllowed(u.hostname)) return null;
    // Só o caminho conta: "?next=/care/m/RDP002" não é QR de máquina.
    s = u.pathname;
  }
  // Dois marcadores: o das etiquetas JÁ IMPRESSAS (`/care/m/`, para sempre) e
  // o endereço novo do M4 Zelo (`/zelo/m/`, desde 08/12/2026).
  const baixo = s.toLowerCase();
  for (const marca of ["/zelo/m/", "/care/m/"]) {
    const idx = baixo.lastIndexOf(marca);
    if (idx >= 0) {
      s = s.slice(idx + marca.length);
      break;
    }
  }
  s = s.split("?")[0].split("#")[0];
  return s.replace(/^[/\s]+|[/\s]+$/g, "");
}

export function parseMachineCode(raw: string | null | undefined): { unitCode: string; seq: number } | null {
  if (!raw) return null;
  const cleaned = stripQrUrl(String(raw));
  if (!cleaned || /[/:\s]/.test(cleaned)) return null;
  const s = cleaned.toUpperCase();
  const m =
    s.match(/^(.+)-MAQ-(\d{1,4})$/) ??
    s.match(/^([A-Z]{2,10})-(\d{1,4})$/) ??
    s.match(/^([A-Z]{2,10})(\d{1,4})$/);
  if (!m) return null;
  const seq = parseInt(m[2], 10);
  if (!Number.isFinite(seq) || seq <= 0) return null;
  return { unitCode: m[1], seq };
}

/**
 * QR novo do inventário (D-24, 12/12/2026): `https://m4gestaofitness.com.br/gavioes/riodaspedras/inventario/maquinas/30`
 * (ou só o caminho). Devolve o caminho a abrir, ou null se não for QR de peça do M4. Host fora da lista não vale.
 */
export function caminhoDoQrDeInventario(raw: string | null | undefined): string | null {
  const t = String(raw ?? "").trim();
  if (!t) return null;
  let caminho = t;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t) || t.startsWith("//")) {
    try {
      const u = new URL(t.startsWith("//") ? `https:${t}` : t);
      if (!qrHostAllowed(u.hostname)) return null;
      caminho = u.pathname;
    } catch {
      return null;
    }
  }
  caminho = caminho.split("?")[0].split("#")[0].replace(/\/+$/, "");
  if (/^\/i\/[0-9A-Za-z]{6}\/\d+$/.test(caminho)) return caminho.replace(/^\/i\/([0-9A-Za-z]{6})/, (_, c: string) => `/i/${c.toUpperCase()}`);
  return /^\/[a-z0-9-]+(\/[a-z0-9-]+)?\/inventario(\/[a-z0-9-]+)+\/\d+$/.test(caminho) ? caminho : null;
}

export function normalizeMachineCode(raw: string): string {
  return (raw ?? "").trim().toUpperCase();
}

/** Forma canônica ("RDP-MAQ-002"), aceita de volta pelo parseMachineCode. */
export function canonicalMachineCode(raw: string | null | undefined): string | null {
  const p = parseMachineCode(raw);
  return p ? `${p.unitCode}-MAQ-${String(p.seq).padStart(3, "0")}` : null;
}
