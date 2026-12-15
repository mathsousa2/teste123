import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

export const Route = createFileRoute("/projetos/vilaprudentemais85")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Vila Prudente · terreno +8,5 m - 3D";
    const desc =
      "Vila Prudente com 8,5 m a mais de frente (38,50 m): o mesmo prédio, com mais vagas.";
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
  component: Mais85Pagina,
});

function Mais85Pagina() {
  const { convidado } = Route.useRouteContext();
  // a versão publicada com 8,5 m a mais de frente, para mais vagas, e as farmácias de 200 e
  // 250 m² que aproveitam a faixa perdida junto da divisa (pedidos do Gustavo, 29/09);
  // substitui a simulação antiga de /projetos/vilaprudenteterrenomaior
  return (
    <VilaPrudenteTela
      convidado={convidado}
      versoes={["terreno-mais85", "farmacia-200", "farmacia-250"]}
    />
  );
}
