import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

export const Route = createFileRoute("/projetos/vilaprudente2")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Vila Prudente 2 - 3D";
    const desc =
      "Vila Prudente com terreno de 38,50 m de frente: farmácia de 250 m², academia de 1.582 m², 67 vagas e 23 de moto.";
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
  component: VilaPrudente2Pagina,
});

function VilaPrudente2Pagina() {
  const { convidado } = Route.useRouteContext();
  // a versão com terreno de +8,5 m e farmácia de 250 m², academia rente à lateral dela e
  // vagas de moto (pedido do Gustavo, 29/09); só ela, com o título «Vila Prudente»
  return <VilaPrudenteTela convidado={convidado} versaoFixa="farmacia-250" soNome />;
}
