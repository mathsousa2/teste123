import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { PeriodProvider } from "@/components/app/PeriodContext";
import { FinanceAssistant } from "@/components/finance/FinanceAssistant";
import { precisaCriarSenha, ROTA_CRIAR_SENHA } from "@/lib/auth/guardSenha";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { moduleForPath } from "@/lib/modules/registry";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    // Descobre o módulo pelo caminho antes de qualquer decisão — a porta de
    // entrada e as regras de papel são do módulo, não globais.
    const mod = moduleForPath(location.pathname);
    const isFinance = mod?.key === "finance";

    // UMA identidade por navegação: a entrada ["sessao"] é semeada aqui e
    // lida por useMyProfile (AppShell, WelcomeSplash) e pelos beforeLoad
    // filhos via context.profile. Dentro de 30 s, trocar de aba (ou o
    // preload no hover) não refaz a pergunta ao servidor.
    let sessao;
    try {
      sessao = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    } catch {
      const login = mod?.loginPath ?? "/contas/login";
      throw redirect({
        href: `${login}?redirect=${encodeURIComponent(location.href)}`,
      });
    }
    const { user, profile } = sessao;
    // Senha antes de tudo: antes do onboarded, do status e do papel. Quem
    // entrou pelo link do convite e não criou senha volta para a tela de
    // criação (que fica FORA de _authenticated, logo não há laço).
    if (precisaCriarSenha(profile.temSenha, location.pathname)) {
      throw redirect({ to: ROTA_CRIAR_SENHA });
    }
    if (!profile.onboarded) {
      throw redirect({ to: "/onboarding" });
    }

    if (profile.status !== "approved") {
      throw redirect({ to: "/aguardando-aprovacao" });
    }

    // As regras abaixo são do M4 Finance e só se aplicam quando o caminho
    // pertence a esse módulo. Rotas de outros módulos (Legal, Care etc.)
    // deixam a defesa do acesso para a RLS e para os guards específicos de
    // cada módulo.
    if (isFinance) {
      // Isolamento: quem não tem papel do Finance não acessa rota do Finance.
      // Gerentes, técnicos e professores do Care caem aqui e vão para o Care.
      //
      // 🔴 ISTO ERA UMA LISTA DE QUATRO PAPÉIS ESCRITA À MÃO, e era a QUARTA
      // cópia da mesma lista no projeto. Em 09/09/2026, quando `diretor` virou
      // papel próprio, ela teria expulsado a diretora do módulo inteiro — para
      // o `/zelo`, onde ela não tem nada — e nenhuma tela diria por quê.
      //
      // ⭐ A pergunta que a guarda faz de verdade é «tem papel do Finance?», e
      // `papelPrincipal` só devolve valor quando tem: ele resolve pela
      // `HIERARQUIA` ou devolve null. Perguntar pelo null não envelhece quando
      // um papel novo entra — a lista de quatro envelheceu na primeira vez.
      if (!profile.role) {
        throw redirect({ to: "/zelo" });
      }
      // Viewers (investidores): só portal, perfil ou tela de seleção de unidade
      if (profile.role === "viewer") {
        const isAllowed =
          location.pathname.startsWith("/contas/portal") ||
          location.pathname.startsWith("/contas/perfil") ||
          location.pathname.startsWith("/contas/selecionar-unidade");
        if (!isAllowed) throw redirect({ to: "/contas/selecionar-unidade" });
        // Forçar seleção de unidade uma vez por sessão antes de entrar no portal
        if (
          location.pathname.startsWith("/contas/portal") &&
          typeof window !== "undefined" &&
          !window.sessionStorage.getItem("m4:unit_selected")
        ) {
          throw redirect({ to: "/contas/selecionar-unidade" });
        }
      }
      // Sócio-investidor: portal + as telas de leitura do painel "Explorar".
      // Tudo o que não estiver nesta lista volta para o portal.
      if (profile.role === "socio_investidor") {
        const permitidas = [
          "/contas/portal",
          "/contas/perfil",
          "/contas/selecionar-unidade",
          "/contas/historico",
          "/contas/analise",
          "/contas/projecao",
          "/contas/divida",
          "/contas/quitacao",
        ];
        const isAllowed = permitidas.some((p) => location.pathname.startsWith(p));
        if (!isAllowed) throw redirect({ to: "/contas/portal" });
      }
      // 🔴 A DIREÇÃO NÃO ABRE O MENU DE ADMINISTRAÇÃO, e esconder a entrada
      // não basta: a URL continua digitável. Aqui é onde a regra vira regra.
      //
      // O Gustavo definiu o cargo em 09/09/2026 como «vê tudo que o admin vê,
      // só não acessa as chaves de integração nem as altera». Na prática a
      // lista é maior que integrações, e não por escolha minha: TODA server fn
      // atrás destas telas checa `has_role(admin)`. Deixar a diretora entrar
      // daria uma tela onde nenhum botão funciona — pior que não deixar entrar.
      if (profile.role === "diretor") {
        const soDeAdmin = [
          "/contas/integracao-banco",
          "/contas/integracao-evo",
          "/contas/usuarios",
          "/contas/unidades",
          "/contas/backup",
        ];
        if (soDeAdmin.some((p) => location.pathname.startsWith(p))) {
          throw redirect({ to: "/contas/dashboard" });
        }
      }
      // Se um admin/manager cair em /portal ou no seletor, mandar para dashboard
      // (exceto admin em preview de investidor: /portal?as=<userId>)
      if (
        profile.role !== "viewer" &&
        profile.role !== "socio_investidor" &&
        (location.pathname.startsWith("/contas/portal") || location.pathname.startsWith("/contas/selecionar-unidade"))
      ) {
        const sStr = (location.searchStr as string | undefined) ?? "";
        let asParam: string | null = null;
        try { asParam = new URLSearchParams(sStr).get("as"); } catch { asParam = null; }
        if (!asParam && location.search && typeof (location.search as Record<string, unknown>).as === "string") {
          asParam = (location.search as Record<string, unknown>).as as string;
        }
        const isAdminPreview = profile.role === "admin" && location.pathname.startsWith("/contas/portal") && !!asParam;
        if (!isAdminPreview) throw redirect({ to: "/hub" });
      }
    }

    return { user, profile };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <PeriodProvider>
      <AppShell>
        <Outlet />
      </AppShell>
      <FinanceAssistant />
      {/* Sem a tela «Seja bem-vindo» ao entrar nos módulos (Gustavo, 15/12/2026): a saudação mora no hub e no
          topo de cada módulo. `clearWelcomeFlag` continua exportado (o «Sair» do AppShell o chama). */}
    </PeriodProvider>
  );
}
