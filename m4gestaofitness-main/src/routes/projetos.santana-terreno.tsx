import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { SantanaTela } from "@/components/projetos/santana/SantanaTela";

export const Route = createFileRoute("/projetos/santana-terreno")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Santana · terreno - 3D";
    const desc =
      "Terreno da Rua Cons. Moreira de Barros 2841, esquina da Ramal dos Menezes: o lote vazio, com o desnível, as medidas da matrícula, os recuos e os índices da zona.";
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
  // Link público, como os da Vila Prudente, do Mercês e do Jabaquara: quem não tem sessão entra como convidado e vê
  // só o modelo (decisão do Gustavo, 23/09). Se a sessão não puder ser lida, trata como
  // convidado — nunca abre a navegação por engano.
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: SantanaTerrenoPagina,
});

function SantanaTerrenoPagina() {
  const { convidado } = Route.useRouteContext();
  // só o terreno, sem construção, para a arquiteta desenhar em cima (pedido do Gustavo, 15/10)
  return <SantanaTela convidado={convidado} soTerreno />;
}
