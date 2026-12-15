/**
 * O CONVITE PARA DE ENTREGAR A URL CRUA DO SUPABASE.
 *
 * O endpoint `/auth/v1/verify` do Supabase consome o token no PRIMEIRO GET —
 * de quem quer que seja. Pré-visualização de WhatsApp e varredura de segurança
 * da Microsoft abrem links antes da pessoa, e o convite morre em minutos.
 *
 * A partir daqui o que circula é um endereço NOSSO, carregando UM parâmetro só:
 * `?c=<tipo>.<hashed_token>`. Tipo e token andam juntos porque `&` é
 * exatamente onde WhatsApp e Outlook cortam endereço — separados, um link
 * `invite` truncado viraria um `magiclink` que sempre falha.
 *
 * Abrir a página não gasta nada: só o clique chama
 * `verifyOtp({ token_hash, type })`.
 */

export type TipoConvite = "invite" | "magiclink" | "recovery";

const TIPOS: readonly TipoConvite[] = ["invite", "magiclink", "recovery"];

export interface ConviteToken {
  tokenHash: string;
  tipo: TipoConvite;
}

/** Tipo conhecido ou nada. NUNCA chuta `magiclink`. */
export function tipoValido(t: string | null | undefined): TipoConvite | null {
  const v = (t ?? "").trim().toLowerCase();
  return (TIPOS as readonly string[]).includes(v) ? (v as TipoConvite) : null;
}

/** `invite.abc123` — um parâmetro só, indivisível. */
export function montarCodigo(tipo: TipoConvite, tokenHash: string): string {
  return `${tipo}.${tokenHash}`;
}

/** Monta o link que vai por e-mail/WhatsApp. Nunca a URL do Supabase. */
export function montarLinkConvite(
  origin: string,
  tokenHash: string,
  tipo: string,
  caminho = "/contas/convite",
): string {
  const t = tipoValido(tipo);
  if (!t) throw new Error(`Tipo de convite desconhecido: ${tipo}`);
  const base = origin.replace(/\/+$/, "");
  return `${base}${caminho}?c=${encodeURIComponent(montarCodigo(t, tokenHash))}`;
}

export type LeituraConvite =
  | { estado: "ok"; token: ConviteToken }
  | { estado: "sem_token" }
  | { estado: "invalido"; motivo: string };

/** Lê `c=<tipo>.<hash>`. Formato quebrado é RECUSA, não palpite. */
export function lerCodigo(c: string | null | undefined): LeituraConvite {
  const v = (c ?? "").trim();
  if (!v) return { estado: "sem_token" };
  const i = v.indexOf(".");
  if (i <= 0) return { estado: "invalido", motivo: "código sem o tipo (formato tipo.token)" };
  const tipo = tipoValido(v.slice(0, i));
  const hash = v.slice(i + 1).trim();
  if (!tipo) return { estado: "invalido", motivo: `tipo desconhecido: "${v.slice(0, i)}"` };
  if (!hash) return { estado: "invalido", motivo: "código sem o token" };
  return { estado: "ok", token: { tokenHash: hash, tipo } };
}

/**
 * Lê o token da URL da página do convite.
 * Formato novo: `c=<tipo>.<hash>`. Formato antigo (`th` + `t`) continua
 * valendo porque já há links circulando — mas SEM `t` é recusa, não palpite.
 */
export function lerConviteDaUrl(
  search: { c?: string; th?: string; t?: string } | URLSearchParams,
): LeituraConvite {
  const get = (k: "c" | "th" | "t") =>
    search instanceof URLSearchParams ? search.get(k) ?? undefined : search[k];

  const c = get("c");
  if (c != null && String(c).trim() !== "") return lerCodigo(c);

  const th = (get("th") ?? "").trim();
  if (!th) return { estado: "sem_token" };
  const t = get("t");
  if (t == null || String(t).trim() === "") {
    return { estado: "invalido", motivo: "link antigo sem o tipo (t) — provavelmente truncado" };
  }
  const tipo = tipoValido(t);
  if (!tipo) return { estado: "invalido", motivo: `tipo desconhecido: "${t}"` };
  return { estado: "ok", token: { tokenHash: th, tipo } };
}

export type EstadoResgate =
  | "sem_token"
  | "invalido"
  | "aguardando_clique"
  | "resgatando"
  | "resgatado"
  | "morto";

/**
 * O estado em que a página NASCE. Com token, nasce esperando o clique — nunca
 * "resgatando". É esta regra que impede robô de queimar o convite.
 */
export function estadoInicial(leitura: LeituraConvite): EstadoResgate {
  if (leitura.estado === "ok") return "aguardando_clique";
  if (leitura.estado === "invalido") return "invalido";
  return "sem_token";
}

export type VerificarOtp = (args: {
  token_hash: string;
  type: TipoConvite;
}) => Promise<{ error?: { message?: string } | null }>;

/** O clique. Único ponto do sistema que consome o token. */
export async function resgatar(
  token: ConviteToken,
  verificar: VerificarOtp,
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  try {
    const r = await verificar({ token_hash: token.tokenHash, type: token.tipo });
    if (r?.error) return { ok: false, motivo: r.error.message ?? "link inválido" };
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : "falha ao verificar o link" };
  }
}
