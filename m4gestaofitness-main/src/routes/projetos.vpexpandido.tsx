import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

export const Route = createFileRoute("/projetos/vpexpandido")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Vila Prudente expandido - 3D";
    const desc =
      "Vila Prudente com o terreno da Rua Ibitirama, 1.961: 40,00 m de frente, farmácia de 200 m², recepção de 76 m² e 84 vagas.";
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
  // Link público, como o artifact de origem: quem não tem sessão entra como
  // convidado e vê só o modelo (decisão do Gustavo, 23/09). Se a sessão não
  // puder ser lida, trata como convidado — nunca abre a navegação por engano.
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: VpExpandidoPagina,
});

function VpExpandidoPagina() {
  const { convidado } = Route.useRouteContext();
  // o Vila Prudente com o anexo da Rua Ibitirama, 1.961 e a farmácia de 200 m² retangular
  // (pedido do Gustavo, 05/10: «inclua esse em m4 /projetos/ como /vpexpandido»); só ela,
  // com o título «Vila Prudente»
  return <VilaPrudenteTela convidado={convidado} versaoFixa="anexo-farmacia-200" soNome />;
}
