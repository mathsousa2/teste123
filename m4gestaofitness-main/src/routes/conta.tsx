import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * `/conta` (Meu perfil) foi para dentro de Configurações em 09/12/2026
 * (decisão do Gustavo: «perfil vai para configurações»). O endereço continua
 * vivo para link antigo e favorito: manda para o item certo, levando o retorno
 * do Google (`?google=`) junto.
 */
export const Route = createFileRoute("/conta")({
  validateSearch: (s: Record<string, unknown>): { secao?: string; google?: string } => ({
    ...(typeof s.secao === "string" ? { secao: s.secao } : {}),
    ...(typeof s.google === "string" ? { google: s.google } : {}),
  }),
  beforeLoad: ({ search }) => {
    const item =
      search.secao === "assessor" || search.secao === "conectores"
        ? "assessor"
        : search.secao === "notificacoes"
          ? "avisos"
          : "perfil";
    throw redirect({ to: "/configuracoes", search: { item, ...(search.google ? { google: search.google } : {}) } });
  },
});
