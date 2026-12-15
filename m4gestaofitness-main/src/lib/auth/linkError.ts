// Erros de link mágico/convite do Supabase voltam no FRAGMENTO da URL
// (#error=...&error_code=...&error_description=...) e, às vezes, na query.
// Aqui a gente lê, traduz e limpa — nenhuma lógica de sessão é tocada.

export type AuthLinkError = {
  code: string;
  raw: string;
  titulo: string;
  texto: string;
};

function humanizar(desc: string): string {
  return decodeURIComponent(desc.replace(/\+/g, " ")).trim();
}

function traduzir(code: string, desc: string): { titulo: string; texto: string } {
  const c = code.toLowerCase();
  const d = humanizar(desc);
  if (c === "otp_expired" || /expired/i.test(d)) {
    return {
      titulo: "Este link de acesso expirou",
      texto:
        "Links de acesso valem por pouco tempo. Peça um novo para quem administra o M4 Contas. Se você já tem senha, entre direto pelo login.",
    };
  }
  if (/used|already/i.test(c) || /already been used|consumed/i.test(d)) {
    return {
      titulo: "Este link já foi usado",
      texto:
        "Cada link de acesso funciona uma única vez. Se você já criou sua senha, entre pelo login; se não, peça um convite novo.",
    };
  }
  if (c === "access_denied") {
    return {
      titulo: "Não foi possível validar seu acesso",
      texto: d || "O link não pôde ser verificado. Peça um novo link ou entre pelo login.",
    };
  }
  return {
    titulo: "Não foi possível entrar por este link",
    texto: d || "Tente novamente pelo login ou peça um novo link de acesso.",
  };
}

/**
 * Lê o erro de retorno de autenticação (fragmento e query) e limpa a URL
 * para a mensagem não reaparecer num recarregamento.
 */
export function lerErroDeLink(): AuthLinkError | null {
  if (typeof window === "undefined") return null;

  const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  const hp = new URLSearchParams(hash);
  const qp = new URLSearchParams(window.location.search);

  const erro = hp.get("error") || qp.get("error");
  const codigo = hp.get("error_code") || qp.get("error_code") || "";
  const desc = hp.get("error_description") || qp.get("error_description") || "";
  if (!erro && !codigo) return null;

  // Limpa fragmento e parâmetros de erro, preservando o resto da URL.
  try {
    for (const k of ["error", "error_code", "error_description"]) qp.delete(k);
    const q = qp.toString();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (q ? `?${q}` : ""),
    );
  } catch {
    /* ignore */
  }

  const code = codigo || erro || "";
  const { titulo, texto } = traduzir(code, desc);
  return { code, raw: humanizar(desc), titulo, texto };
}
