import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

// Meia esquina v2 (Gustavo, 26/09): a farmácia avança e recepção e academia recuam
// juntas meia farmácia (7,675 m); fundos a 3 m da divisa, totem na entrada. A v1 (6,43 m)
// segue em /projetos/vilaprudentemeiaesquina; todas as versões, em /projetos/vilaprudente.
export const Route = createFileRoute("/projetos/vilaprudentemeiaesquinav2")({
  ssr: false,
  // og:/twitter: próprios, como em /projetos/vilaprudente
  head: () => {
    const titulo = "Vila Prudente · Meia esquina v2 - 3D";
    const desc =
      "Estudo volumétrico de Vila Prudente com esquina falsa: farmácia à frente, recepção e academia recuadas meia farmácia (7,675 m) e totem na entrada.";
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
  component: MeiaEsquinaV2Pagina,
});

function MeiaEsquinaV2Pagina() {
  const { convidado } = Route.useRouteContext();
  return <VilaPrudenteTela convidado={convidado} versaoFixa="esquina-meia-junto" />;
}
