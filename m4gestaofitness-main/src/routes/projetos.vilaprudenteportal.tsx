import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

// Sugestões de portal na entrada de carros (Gustavo, 26/09): sinalizar o estacionamento
// da academia e que as vagas da farmácia são as da frente. As três no seletor.
export const Route = createFileRoute("/projetos/vilaprudenteportal")({
  ssr: false,
  // og:/twitter: próprios, como em /projetos/vilaprudente
  head: () => {
    const titulo = "Vila Prudente · Portal da entrada - 3D";
    const desc =
      "Três sugestões de portal na entrada de carros de Vila Prudente: estacionamento da academia e vagas da farmácia na frente.";
    return {
      meta: [
        { title: titulo },
        { name: "description", content: desc },
        { property: "og:title", content: titulo },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:title", content: titulo },
        { name: "twitter:description", content: desc },
      ],
    };
  },
  // link público, como /projetos/vilaprudente: sem sessão entra como convidado
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: PortalPagina,
});

function PortalPagina() {
  const { convidado } = Route.useRouteContext();
  return (
    <VilaPrudenteTela
      convidado={convidado}
      versoes={["portal-a", "portal-b", "portal-c", "portal-b-meio"]}
    />
  );
}
