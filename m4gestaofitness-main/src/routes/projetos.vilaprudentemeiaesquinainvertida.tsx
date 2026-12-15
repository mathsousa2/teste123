import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

// Meia esquina com farmácia e recepção invertidas (Gustavo, 26/09): a mesma de
// /projetos/vilaprudentemeiaesquina, mas com a farmácia à direita, junto da entrada,
// e a recepção à esquerda, recuada 6,43 m com a academia alinhada a ela.
export const Route = createFileRoute("/projetos/vilaprudentemeiaesquinainvertida")({
  ssr: false,
  // og:/twitter: próprios, como em /projetos/vilaprudente
  head: () => {
    const titulo = "Vila Prudente · Meia esquina invertida - 3D";
    const desc =
      "Estudo volumétrico de Vila Prudente com esquina falsa: farmácia à frente junto da entrada, recepção à esquerda com a academia alinhada a ela e totem na entrada.";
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
  component: MeiaEsquinaInvertidaPagina,
});

function MeiaEsquinaInvertidaPagina() {
  const { convidado } = Route.useRouteContext();
  return <VilaPrudenteTela convidado={convidado} versaoFixa="esquina-invertida" />;
}
