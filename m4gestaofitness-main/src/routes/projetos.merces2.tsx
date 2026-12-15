import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { MercesTela } from "@/components/projetos/merces/MercesTela";

export const Route = createFileRoute("/projetos/merces2")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Mercês (sem subsolo) - 3D";
    const desc =
      "Mercês: só academia — recepção, dois andares de academia e estacionamento na Rua Nossa Senhora das Mercês, Saúde — 1.554 m² em duas matrículas.";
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
  // Link público, como os da Vila Prudente: quem não tem sessão entra como convidado e vê
  // só o modelo (decisão do Gustavo, 23/09). Se a sessão não puder ser lida, trata como
  // convidado — nunca abre a navegação por engano.
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: Merces2Pagina,
});

function Merces2Pagina() {
  const { convidado } = Route.useRouteContext();
  // o Mercês só academia como estava até 15/10 (dois andares de 760 m², 62 vagas no térreo).
  // /projetos/merces passou a ser a versão com subsolo (academia de 1.087 m² no térreo, 10 m de
  // pé-direito, mezanino em U); esta fica para comparar
  return <MercesTela convidado={convidado} versao="academia" />;
}
