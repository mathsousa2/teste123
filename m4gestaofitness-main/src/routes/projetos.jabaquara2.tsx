import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { JabaquaraTela } from "@/components/projetos/jabaquara/JabaquaraTela";

export const Route = createFileRoute("/projetos/jabaquara2")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Jabaquara 2 - 3D";
    const desc =
      "Jabaquara: só academia — recepção, dois andares de 760 m² em laje de 5 lados e estacionamento na Rua dos Marapés, Cupecê — área remanescente da matrícula 77.810.";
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
  // Link público, como os da Vila Prudente e do Mercês: quem não tem sessão entra como convidado e vê
  // só o modelo (decisão do Gustavo, 23/09). Se a sessão não puder ser lida, trata como
  // convidado — nunca abre a navegação por engano.
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: Jabaquara2Pagina,
});

function Jabaquara2Pagina() {
  const { convidado } = Route.useRouteContext();
  // a mesma academia com a laje de 5 lados (pedido do Gustavo, 07/10: o mais perto de 4 lados sem
  // perder área — opção «A»)
  return <JabaquaraTela convidado={convidado} versao="5lados" />;
}
