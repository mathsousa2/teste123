// Tradutor compartilhado de erro de autenticação (cópia exata do que o
// finance.login.tsx usava; Finance e Legal importam daqui).
//
// DÍVIDA: `care.login.tsx` e `auth.tsx` têm as versões próprias deles,
// com mensagens diferentes. Unificar mudaria mensagem que o usuário lê —
// decisão de produto para outro dia, não arrumação. Quando for feito,
// importar daqui e apagar as cópias locais.
export function traduzErroAuth(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("invalid login credentials") || m.includes("invalid credentials"))
    return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Seu e-mail ainda não foi confirmado.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("for security"))
    return "Muitas tentativas. Aguarde e tente de novo.";
  if (m.includes("invalid email") || m.includes("invalid format")) return "E-mail inválido.";
  if (m.includes("user not found")) return "Não encontramos uma conta com esse e-mail.";
  return msg || "Não foi possível concluir.";
}
