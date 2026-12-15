import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Toaster } from "sonner";
import { registerServiceWorker } from "../lib/pwa/register-sw";
import { queryPersister, persistBuster } from "../lib/pwa/query-persister";
import { installOutboxAutoFlush } from "../lib/pwa/outbox";
import { installDeviceSyncReporter } from "../lib/pwa/deviceSync";
import { installAuthMirror } from "../lib/pwa/sw-auth-mirror";
// Efeito de módulo: captura beforeinstallprompt já na avaliação do bundle,
// antes de qualquer useEffect (o Chrome dispara esse evento muito cedo).
import "../lib/pwa/installPrompt";

import { LoadingSplash } from "@/components/app/LoadingSplash";
import { NeutralSplash } from "@/components/app/NeutralSplash";
import { TelaAviso, botaoPrincipal, botaoSecundario } from "@/components/marca/TelaAviso";
import { CareSplash } from "@/components/app/CareSplash";
import { LegalSplash } from "@/components/legal/LegalSplash";
import { AuthLinkErrorScreen } from "@/components/app/AuthLinkErrorScreen";
import { DemoraAviso, useDemora } from "@/components/app/StuckGuard";
import { FaviconSwitcher } from "@/components/app/FaviconSwitcher";
import { MODULES, DEFAULT_THEME_COLOR, DEFAULT_APPLE_TITLE, moduleForPath, type ModuleKey } from "@/lib/modules/registry";

// A tela de carregamento sai da ficha do módulo — nunca `if (modulo)` aqui.
// Módulos sem splash próprio (human, supply) caem no NeutralSplash.
const SPLASHES: Partial<Record<ModuleKey, ComponentType>> = {
  finance: LoadingSplash,
  care: CareSplash,
  legal: LegalSplash,
};

function BootSplash() {
  // A rota vem do router, não de window: no SSR o router já resolveu a URL
  // da requisição, então o servidor emite o mesmo splash que o cliente
  // renderiza primeiro. Ler window aqui fazia o servidor emitir sempre o
  // NeutralSplash ("/" fixo) e o cliente divergir — erro de hidratação.
  const path = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr ?? "" });
  // Caso especial: /auth?care_invite=… é o aceite do Care e vem antes de
  // qualquer olhada no caminho — "/auth" não é de módulo nenhum.
  const hasCareInvite = /[?&]care_invite=/.test(search);
  if (hasCareInvite) {
    return <CareSplash />;
  }
  const mod = moduleForPath(path);
  const Splash = mod ? SPLASHES[mod.key] : undefined;
  return Splash ? <Splash /> : <NeutralSplash />;
}

/**
 * Rede de segurança do carregamento: enquanto o roteador estiver pendente
 * (por exemplo, um beforeLoad esperando rede que nunca responde), passados
 * 10s aparece o aviso de demora e, aos 30s, o de falha — sempre com saída.
 * Vale para Finance e Care, já que vive na raiz.
 */
function BootStuck() {
  const status = useRouterState({ select: (s) => s.status });
  const pendente = status === "pending";
  const fase = useDemora(pendente);
  if (!pendente || fase === 0) return null;
  return (
    <div
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: "calc(28px + env(safe-area-inset-bottom))",
        zIndex: 9999,
        display: "flex",
        justifyContent: "center",
        padding: "0 24px",
        pointerEvents: "none",
      }}
    >
      <DemoraAviso fase={fase} />
    </div>
  );
}

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <TelaAviso
      destaque="404"
      titulo="Página não encontrada"
      texto="O endereço pode ter mudado ou não existe mais."
    >
      <Link to="/" style={botaoPrincipal}>
        Voltar ao início
      </Link>
    </TelaAviso>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <TelaAviso
      titulo="Esta página não carregou"
      texto="Algo deu errado do nosso lado. Tente de novo ou volte ao início."
    >
      <button
        type="button"
        style={botaoPrincipal}
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Tentar de novo
      </button>
      <a href="/" style={botaoSecundario}>
        Voltar ao início
      </a>
    </TelaAviso>
  );
}

const getCurrentPathnameServer = createIsomorphicFn()
  .client(() => "/")
  .server(() => {
    try {
      const req = getRequest();
      return new URL(req.url).pathname;
    } catch {
      return "/";
    }
  });

function getCurrentPathname(): string {
  if (typeof window !== "undefined") return window.location.pathname;
  return getCurrentPathnameServer();
}

function isCarePath(pathname: string): boolean {
  return pathname === "/zelo" || pathname.startsWith("/zelo/") || pathname.startsWith("/zelo.");
}

function isFinancePath(pathname: string): boolean {
  return pathname === "/contas" || pathname.startsWith("/contas/") || pathname.startsWith("/contas.");
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const pathname = getCurrentPathname();
    const care = isCarePath(pathname);
    const finance = isFinancePath(pathname);
    // theme-color e título do iOS saem do registry (fonte única, mesma que o
    // FaviconSwitcher lê no cliente).
    const themeColor = care
      ? MODULES.care.themeColor
      : finance
        ? MODULES.finance.themeColor
        : DEFAULT_THEME_COLOR;
    const appleTitle = care
      ? MODULES.care.appleTitle
      : finance
        ? MODULES.finance.appleTitle
        : DEFAULT_APPLE_TITLE;
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
        { title: care ? "M4 Zelo — Manutenção" : "M4 Contas — Gestão financeira" },
        { name: "description", content: "Plataforma de gestão financeira das unidades M4: DRE mensal, dashboard, projeções e cadastros de locações e financiamentos." },
        { name: "author", content: "M4 Contas" },
        { name: "theme-color", content: themeColor },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
        { name: "apple-mobile-web-app-title", content: appleTitle },
        { property: "og:title", content: care ? "M4 Zelo" : "M4 Contas" },
        { property: "og:description", content: "DRE, dashboard, análise e projeção financeira das unidades M4." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:title", content: care ? "M4 Zelo" : "M4 Contas" },
        { name: "twitter:description", content: "Gestão financeira." },
      ],
      links: [
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" },
        ...(care
          ? [
              { rel: "stylesheet", href: appCss },
              { rel: "manifest", href: "/manifest-care.webmanifest" },
              { rel: "icon", type: "image/svg+xml", href: "/icons/care.svg?v=2" },
              { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/care-180.png?v=2" },
            ]
          : finance
          ? [
              { rel: "stylesheet", href: appCss },
              { rel: "manifest", href: MODULES.finance.manifest! },
              { rel: "icon", type: "image/svg+xml", href: "/icons/finance.svg?v=2" },
              { rel: "icon", type: "image/png", sizes: "192x192", href: "/icons/finance-192.png?v=2" },
              { rel: "icon", type: "image/png", sizes: "512x512", href: "/icons/finance-512.png?v=2" },
              { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/finance-180.png?v=2" },
            ]
          : [
              { rel: "stylesheet", href: appCss },
              { rel: "manifest", href: "/manifest.webmanifest" },
              // /favicon.ico existe desde 12/11: o Google procura ali primeiro e,
              // com 404, seguia mostrando o «M4» preto antigo no resultado
              { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
              { rel: "icon", type: "image/svg+xml", href: "/icons/m4.svg" },
              { rel: "icon", type: "image/png", sizes: "192x192", href: "/icons/m4-192.png" },
              { rel: "icon", type: "image/png", sizes: "512x512", href: "/icons/m4-512.png" },
              { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/m4-180.png" },
            ]),
      ],
    };
  },

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        {/* Aparência (claro/escuro/auto) ANTES da 1ª pintura, em toda tela —
            desde o rebranding interno (08/12/2026) os módulos também seguem
            o casco M4. Mesma chave do Aparencia.tsx. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var v=localStorage.getItem('m4_aparencia');document.documentElement.dataset.m4Aparencia=(v==='escuro'||v==='auto')?v:'claro'}catch(e){document.documentElement.dataset.m4Aparencia='claro'}",
          }}
        />
      </head>
      {/* `.m4-marca .m4-tema` no corpo: TODA tela (e todo diálogo/menu que o
          Radix abre num portal fora da raiz da página) usa os tokens da M4. */}
      <body className="m4-marca m4-tema">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    registerServiceWorker();
    installOutboxAutoFlush(queryClient);
    installDeviceSyncReporter();
    installAuthMirror();
    setHydrated(true);
  }, [queryClient]);


  const inner = (
    <>
      <FaviconSwitcher />
      <BootSplash />
      <BootStuck />
      <AuthLinkErrorScreen />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" richColors offset="calc(1rem + env(safe-area-inset-top))" />
    </>
  );

  // SSR / primeiro render: usa QueryClientProvider comum (sem tocar IndexedDB).
  // Depois de hidratar no cliente, envolve com o persistidor pra reidratar o
  // cache salvo e persistir novas queries. Nada nas queries em si muda.
  if (!hydrated) {
    return <QueryClientProvider client={queryClient}>{inner}</QueryClientProvider>;
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: 24 * 60 * 60 * 1000,
        buster: persistBuster,
        // Identidade NÃO vai para o IndexedDB: é fresca demais (30 s) para
        // persistir e sensível demais para repousar no disco. Cada visita
        // começa com a pergunta feita ao servidor; o cache dela vale só por
        // navegação dentro da mesma sessão.
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => {
            const k0 = q.queryKey[0];
            return k0 !== "sessao" && k0 !== "myProfile" && k0 !== "my-profile";
          },
        },
      }}
    >
      {inner}
    </PersistQueryClientProvider>
  );
}
