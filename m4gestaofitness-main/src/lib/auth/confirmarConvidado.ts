/**
 * Quando o admin define a senha de alguém, confirmar (ou não) o e-mail.
 *
 * O caminho de credenciais só confirmava o e-mail quando o e-mail estava sendo
 * ALTERADO. Resultado: quem foi convidado e recebeu senha do admin ficava com
 * senha válida e `email_confirmed_at` nulo — `signInWithPassword` devolvia
 * "Email not confirmed" para sempre.
 *
 * O convite prova que o e-mail é da pessoa. Sem convite, nada muda.
 */
export function deveConfirmarEmailAoDefinirSenha(u: {
  invitedAt?: string | null;
  emailConfirmedAt?: string | null;
}): boolean {
  if (u.emailConfirmedAt) return false;
  return !!u.invitedAt;
}
