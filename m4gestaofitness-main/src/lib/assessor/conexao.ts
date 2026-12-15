// A conexão da agenda PRÓPRIA de uma pessoa, pelo link que o Matheus IV manda no
// WhatsApp. Puro: a conferência do domínio e a página de volta.
//
// O app do Google é «Interno» (só contas do Workspace do M4 conseguem dar o
// consentimento) — e o retorno confere de novo: e-mail fora do domínio não é
// guardado, e o token recebido é revogado.

/** O e-mail é de uma conta do domínio? (sem diferenciar maiúsculas; subdomínio não vale) */
export function emailDoDominio(email: string | null | undefined, dominio: string): boolean {
  if (!email) return false;
  const partes = email.trim().toLowerCase().split("@");
  return partes.length === 2 && partes[0].length > 0 && partes[1] === dominio.toLowerCase();
}

export type ResultadoConexao = "ok" | "recusado" | "expirado" | "invalido" | "dominio" | "erro";

const TEXTOS: Record<ResultadoConexao, { titulo: string; texto: string }> = {
  ok: { titulo: "Agenda conectada", texto: "Pronto. Pode voltar ao WhatsApp: o Matheus IV já usa a sua agenda." },
  recusado: { titulo: "Conexão cancelada", texto: "A conexão foi cancelada na tela do Google. Para tentar de novo, mande «conectar minha agenda» ao Matheus IV." },
  expirado: { titulo: "Link vencido", texto: "O link vale 10 minutos e uma vez só. Mande «conectar minha agenda» ao Matheus IV para receber outro." },
  invalido: { titulo: "Link inválido", texto: "O Google voltou sem os dados da conexão. Mande «conectar minha agenda» ao Matheus IV para tentar de novo." },
  dominio: { titulo: "Conta errada", texto: "Use a sua conta do M4 (@m4gestaofitness.com.br). Mande «conectar minha agenda» ao Matheus IV e entre com ela." },
  erro: { titulo: "Não deu certo", texto: "Não consegui concluir a conexão. Mande «conectar minha agenda» ao Matheus IV para tentar de novo." },
};

/** A página que a pessoa vê no navegador do celular — fixa, sem nada vindo da requisição. */
export function paginaDeConexao(resultado: ResultadoConexao): Response {
  const t = TEXTOS[resultado];
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.titulo} — Matheus IV</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0a0a0a;color:#f5f5f5;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}main{max-width:420px}h1{font-size:22px;margin:0 0 12px}p{font-size:16px;line-height:1.5;color:#c8c8c8;margin:0}</style></head><body><main><h1>${t.titulo}</h1><p>${t.texto}</p></main></body></html>`;
  return new Response(html, {
    status: resultado === "ok" ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// ── Conectores do app (06/12) ────────────────────────────────────────────────
//
// Pelo app, qualquer conta Google serve (decisão de 06/12, «qualquer conta
// gmail»), por DOIS logins: o interno só aceita conta da M4 e o público só as
// outras (o retorno confere). Uma conta por pessoa: outra conta, com uma já
// ligada, é recusada.

export type ResultadoConector =
  | "ok"
  | "recusado"
  | "expirado"
  | "invalido"
  | "escopo"
  | "outra_conta"
  | "conta_de_fora"
  | "conta_da_m4"
  | "erro";

const TEXTOS_CONECTOR: Record<ResultadoConector, (nome: string) => { titulo: string; texto: string }> = {
  ok: (n) => ({ titulo: `${n} ligado`, texto: "Pronto. Pode fechar esta página." }),
  recusado: () => ({ titulo: "Conexão cancelada", texto: "A conexão foi cancelada na tela do Google. Nada foi ligado." }),
  expirado: () => ({ titulo: "Link vencido", texto: "O link vale 10 minutos e uma vez só. Peça de novo: no site (Meu perfil › Meus conectores), no app ou no WhatsApp." }),
  invalido: () => ({ titulo: "Link inválido", texto: "O Google voltou sem os dados da conexão. Tente de novo pelo site, pelo app ou pelo WhatsApp." }),
  escopo: (n) => ({
    titulo: "Faltou a permissão",
    texto: `Na tela do Google, a caixa de ${n} ficou desmarcada, então nada foi ligado. Tente de novo e deixe a caixa marcada.`,
  }),
  outra_conta: () => ({
    titulo: "Outra conta Google",
    texto: "Você já tem uma conta Google ligada ao Matheus IV, e entrou com outra. Use a mesma conta — ou desligue a atual antes (no site, no app ou com «desconectar o google» no WhatsApp).",
  }),
  conta_de_fora: () => ({
    titulo: "Use a conta da M4",
    texto: "Este login é só para contas @m4gestaofitness.com.br. Para outra conta Google, use o app e escolha «Outra conta».",
  }),
  conta_da_m4: () => ({
    titulo: "Conta da M4",
    texto: "Esta é uma conta @m4gestaofitness.com.br: volte ao app e escolha «Conta da M4» — por ela o Matheus IV também lê os seus e-mails e o Drive.",
  }),
  erro: () => ({ titulo: "Não deu certo", texto: "Não consegui concluir a conexão. Tente de novo em alguns minutos." }),
};

/** A página de volta de um conector — o nome vem do catálogo, nunca da requisição. */
export function paginaDoConector(resultado: ResultadoConector, nome: string): Response {
  const t = TEXTOS_CONECTOR[resultado](nome);
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.titulo} — Matheus IV</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0a0a0a;color:#f5f5f5;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}main{max-width:420px}h1{font-size:22px;margin:0 0 12px}p{font-size:16px;line-height:1.5;color:#c8c8c8;margin:0}</style></head><body><main><h1>${t.titulo}</h1><p>${t.texto}</p></main></body></html>`;
  return new Response(html, {
    status: resultado === "ok" ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
