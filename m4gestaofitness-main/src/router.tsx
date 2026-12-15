import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { instalarRecarregaAoFaltarChunk } from "./lib/pwa/recarregarAoFaltarChunk";

export const getRouter = () => {
  // Chunk de rota que a build nova não tem (aba com o HTML do deploy anterior):
  // recarrega uma vez em vez de cair em «This page didn't load». O porquê, com
  // a medição de 16/09/2026, está no módulo. No servidor não faz nada.
  instalarRecarregaAoFaltarChunk();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000,
        gcTime: 30 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 5 * 60_000,
    defaultPreloadDelay: 30,
  });

  return router;
};
