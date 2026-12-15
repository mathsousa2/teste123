import { supabase } from "@/integrations/supabase/client";

/**
 * Quem abriu a página de projeto sem sessão entra como convidado (decisão do Gustavo, 23/09).
 *
 * Lê a sessão guardada no aparelho (`getSession`) em vez de validar na rede (`getUser`): a
 * página só precisa saber se mostra o rail, não precisa de identidade conferida. E põe um
 * prazo: com sessão, o `beforeLoad` ficou esperando o supabase-js (outra aba do M4 aberta
 * disputando a renovação do token) e o aviso «Alguma coisa não foi bem ao abrir o app» caiu
 * por cima do modelo (29/09). Se a sessão não puder ser lida a tempo, trata como convidado —
 * nunca abre a navegação por engano.
 */
export async function ehConvidado(prazoMs = 3000): Promise<boolean> {
  const sessao = supabase.auth
    .getSession()
    .then(({ data, error }) => !!error || !data.session)
    .catch(() => true);
  const prazo = new Promise<boolean>((r) => setTimeout(() => r(true), prazoMs));
  return Promise.race([sessao, prazo]);
}

/**
 * Quem vê o botão «Baixar» das páginas de projeto (GLB, USDZ, OBJ, STL, PNG, DXF): só o Gustavo
 * («quem vê hoje, apenas eu», 03/10). Não é segurança — o modelo já está no navegador de quem
 * abre a página —, é não oferecer o botão a outros logados.
 */
export const DONO_PROJETOS = "medeirosmoreiragustavo@gmail.com";

export async function ehDonoProjetos(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.email?.toLowerCase() === DONO_PROJETOS;
  } catch {
    return false;
  }
}
