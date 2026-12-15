import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { hasAnyCareRole, acceptCareInvites } from "@/lib/care/access.functions";
import { PaginaEntrada } from "@/components/landing/PaginaEntrada";

export const Route = createFileRoute("/")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { care_invite?: string } => ({
    care_invite: typeof s.care_invite === "string" ? s.care_invite : undefined,
  }),
  head: () => ({
    meta: [
      // título e descrição escolhidos pelo Gustavo em 12/11 (antes: «Plataforma de
      // gestão de academias» e um texto anterior à marca nova)
      { title: "M4 Gestão Fitness — Gestão que aprende" },
      {
        name: "description",
        content:
          "Todos os setores numa base só. Dados cruzados viram decisão. Mais métricas, projeções mais firmes e segurança para continuar crescendo.",
      },
      { property: "og:title", content: "M4 Gestão Fitness" },
      {
        property: "og:description",
        content:
          "Todos os setores numa base só. Dados cruzados viram decisão. Mais métricas, projeções mais firmes e segurança para continuar crescendo.",
      },
      { property: "og:type", content: "website" },
      // Nome do site no Google (12/11): sem isto a busca mostrava o domínio
      // «m4gestaofitness.com.br» no lugar do nome. WebSite.name dá o nome;
      // Organization.logo reforça o ícone M4.
      { property: "og:site_name", content: "M4 Gestão Fitness" },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": "https://m4gestaofitness.com.br/#website",
              name: "M4 Gestão Fitness",
              alternateName: ["M4", "M4 Gestão"],
              url: "https://m4gestaofitness.com.br/",
              publisher: { "@id": "https://m4gestaofitness.com.br/#org" },
            },
            {
              "@type": "Organization",
              "@id": "https://m4gestaofitness.com.br/#org",
              name: "M4 Gestão Fitness",
              url: "https://m4gestaofitness.com.br/",
              logo: "https://m4gestaofitness.com.br/icons/m4-512.png",
            },
          ],
        },
      },
      // Imagem de prévia (12/11): sem ela o iPhone (e o WhatsApp) escolhiam a
      // maior foto da página — a fachada de Rio das Pedras. É o ÍCONE do app,
      // QUADRADO: a 1ª versão (banner 1200×630) saía cortada no meio na
      // miniatura quadrada do iPhone («Gestão qu…»).
      { property: "og:image", content: "https://m4gestaofitness.com.br/og-m4-icone.png" },
      { property: "og:image:width", content: "512" },
      { property: "og:image:height", content: "512" },
      { property: "og:image:alt", content: "M4 Gestão Fitness" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:image", content: "https://m4gestaofitness.com.br/og-m4-icone.png" },
      { name: "twitter:title", content: "M4 Gestão Fitness — Gestão que aprende" },
      {
        name: "twitter:description",
        content:
          "Todos os setores numa base só. Dados cruzados viram decisão. Mais métricas, projeções mais firmes e segurança para continuar crescendo.",
      },
    ],
  }),
  beforeLoad: async ({ search, context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return; // visitante anônimo vê a landing

    // SEMPRE tenta aceitar convites pendentes do Care ANTES dos redirects por papel.
    // Idempotente: sem convites pendentes retorna { accepted: 0 } e o fluxo normal segue.
    let paramInvite: string | undefined = (search as any)?.care_invite;
    let storedInvite: string | undefined;
    try {
      storedInvite = localStorage.getItem("m4care_pending_invite") || undefined;
    } catch {
      /* ignore */
    }

    const res = await acceptCareInvites().catch(() => ({ accepted: 0 }));
    const cameFromInvite = res.accepted > 0 || !!paramInvite || !!storedInvite;

    if (cameFromInvite) {
      try {
        localStorage.removeItem("m4care_pending_invite");
      } catch {
        /* ignore */
      }
      const care = await hasAnyCareRole().catch(() => false);
      if (care) throw redirect({ to: "/zelo" });
    }

    const { profile } = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    // Usuário só-Care (sem papel Finance) vai direto pro /care, pulando onboarding/aprovação do Finance.
    if (profile.role === null) {
      const care = await hasAnyCareRole().catch(() => false);
      if (care) throw redirect({ to: "/zelo" });
    }
    if (!profile.onboarded) throw redirect({ to: "/onboarding" });
    if (profile.status !== "approved") throw redirect({ to: "/aguardando-aprovacao" });
    if (profile.role === "viewer" || profile.role === "socio_investidor") {
      const alsoCare = await hasAnyCareRole().catch(() => false);
      if (!alsoCare) throw redirect({ to: "/contas/portal" });
      // viewer + care → hub (multi-módulo)
    }
    // Se o login veio pela porta do Finance (/contas), pula o hub
    let nextPath: string | null = null;
    try {
      nextPath = sessionStorage.getItem("m4_post_login_next");
      if (nextPath) sessionStorage.removeItem("m4_post_login_next");
    } catch {
      /* ignore */
    }
    if (nextPath === "/contas/lancamentos") throw redirect({ to: "/contas/lancamentos" });
    throw redirect({ to: "/hub" });
  },
  component: PaginaEntrada,
});
