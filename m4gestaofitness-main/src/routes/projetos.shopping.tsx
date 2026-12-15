import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { PetropolisTela } from "@/components/projetos/petropolis/PetropolisTela";

export const Route = createFileRoute("/projetos/shopping")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Petrópolis - 3D";
    const desc =
      "Petrópolis: terreno da academia no estacionamento do River Shopping, 1.633 m² em degraus, com o entorno do DXF.";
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
  component: PetropolisPagina,
});

function PetropolisPagina() {
  const { convidado } = Route.useRouteContext();
  // projeto novo (pedido do Gustavo, 05/10): «preciso iniciar esse projeto novo chamado
  // Petropolis»; o endereço é /projetos/shopping («coloque em m4 /projetos/ como: /shopping/»)
  return <PetropolisTela convidado={convidado} />;
}
