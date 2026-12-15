/**
 * Trava de senha: quem chega pelo link de convite entra COM SESSÃO e SEM
 * SENHA. Se nada obrigar a passar pela tela de criação de senha, a pessoa
 * navega para qualquer URL e entra no app sem senha nenhuma — e nunca mais
 * consegue entrar numa segunda vez.
 *
 * A regra é a mesma nos dois guardas (`_authenticated` e `/onboarding`) e
 * mora aqui para não divergir.
 */

/** Única rota isenta da trava — senão o redirecionamento vira laço. */
export const ROTA_CRIAR_SENHA = "/contas/convite";

/**
 * Deve redirecionar para a tela de criação de senha?
 * - sem senha e fora da rota de criação → sim
 * - sem senha, já na rota de criação → não (não há laço)
 * - com senha → nunca
 */
export function precisaCriarSenha(temSenha: boolean, pathname: string): boolean {
  if (temSenha) return false;
  return !pathname.startsWith(ROTA_CRIAR_SENHA);
}

export type EstadoVerificacao =
  | { estado: "ok"; temSenha: boolean }
  | { estado: "erro" };

/**
 * Verificação de senha da tela de convite. Falha FECHANDO: se não deu para
 * saber, não adivinha (nem "tem", nem "não tem") — devolve erro e a tela
 * pede para tentar de novo. "Na dúvida, não pede senha" é o padrão errado
 * justamente na tela cuja função é criar senha.
 */
export async function verificarSenha(
  consultar: () => Promise<{ temSenha: boolean }>,
  opts?: { tentativas?: number; espera?: (ms: number) => Promise<void> },
): Promise<EstadoVerificacao> {
  const tentativas = opts?.tentativas ?? 3;
  const espera = opts?.espera ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await consultar();
      return { estado: "ok", temSenha: !!r.temSenha };
    } catch {
      if (i < tentativas - 1) await espera(400 * 2 ** i);
    }
  }
  return { estado: "erro" };
}
