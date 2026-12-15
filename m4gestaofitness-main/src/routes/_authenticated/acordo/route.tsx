import { createFileRoute, Outlet } from "@tanstack/react-router";
import { crachaLegalQueryOptions } from "@/lib/legal/cracha";
import { SemPapelModulo } from "@/components/app/SemPapelModulo";
import { MolduraAcordo } from "@/components/legal/MolduraAcordo";

/**
 * Layout das rotas internas do M4 Legal (`/acordo/contratos`,
 * `/acordo/contratos/$contratoId`, `/acordo/usuarios`).
 *
 * Quem tem conta no M4 mas NÃO tem crachá no Legal não vê listas vazias em
 * silêncio (a RLS devolve zero linhas e parece defeito): vê a tela de
 * sem-crachá, que explica que o acesso é por convite.
 *
 * ⚠️ A defesa do dado continua sendo a RLS — esta tela é para a pessoa
 * entender, não para proteger o dado.
 *
 * ⚠️ Não lançamos `redirect`: mandar a pessoa para outro lugar esconde o
 * motivo, e o motivo é o ponto da tela. A URL fica onde está.
 *
 * ⚠️ As telas públicas do Legal NÃO passam por aqui e não podem passar:
 * `/acordo/login`, `/acordo/convite` e `/acordo/reset-password` são rotas de
 * raiz, fora do `_authenticated`. Se alguma delas caísse sob este layout, o
 * aceite do convite quebraria — quem aceita ainda não tem crachá no instante
 * em que abre a página.
 */
export const Route = createFileRoute("/_authenticated/acordo")({
  beforeLoad: async ({ context }) => {
    // O context.user vem do beforeLoad do `_authenticated`, que já rodou —
    // não repetimos a consulta de sessão. A pergunta do crachá é uma,
    // cacheada (SESSAO_STALE_MS), e falha de rede deixa passar.
    const temCracha = await context.queryClient.ensureQueryData(
      crachaLegalQueryOptions(context.user.id),
    );
    return { temCracha };
  },
  component: LegalLayout,
});

function LegalLayout() {
  const { temCracha } = Route.useRouteContext();
  if (!temCracha) return <SemPapelModulo moduleKey="legal" />;
  // Moldura própria do Acordo (design-m4 v2, 14/12/2026) — o AppShell deixa /acordo sem a barra comum.
  return (
    <MolduraAcordo>
      <Outlet />
    </MolduraAcordo>
  );
}
