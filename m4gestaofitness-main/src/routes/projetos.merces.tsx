import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { MercesSubsoloTela } from "@/components/projetos/merces/subsolo/MercesSubsoloTela";

export const Route = createFileRoute("/projetos/merces")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Mercês - 3D";
    const desc =
      "Mercês: academia de 1.082 m² com 10 m de pé-direito e mezanino de 450 m² no fundo, estacionamento no subsolo — Rua Nossa Senhora das Mercês, Saúde, 1.554 m² em duas matrículas.";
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
  component: MercesPagina,
});

function MercesPagina() {
  const { convidado } = Route.useRouteContext();
  // o Mercês com subsolo (pedido do Gustavo, 15/10): academia de 1.087 m² no térreo com 10 m de
  // pé-direito, mezanino em U (460 m²; 18/10: 450 m² no fundo) e o estacionamento no subsolo, no relevo do GeoSampa. A
  // versão anterior (dois andares, 62 vagas no térreo) ficou em /projetos/merces2
  return <MercesSubsoloTela convidado={convidado} />;
}
