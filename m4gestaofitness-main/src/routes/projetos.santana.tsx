import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { SantanaTela } from "@/components/projetos/santana/SantanaTela";

export const Route = createFileRoute("/projetos/santana")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Santana - 3D";
    const desc =
      "Santana: academia de 1.680 m² (térreo de 1.155 + mezanino de 525), 10 m de altura, placas solares, 48 vagas no subsolo e vagas de frente na Ramal dos Menezes e na descida da Rua Cons. Moreira de Barros.";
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
  component: SantanaPagina,
});

function SantanaPagina() {
  const { convidado } = Route.useRouteContext();
  // academia na esquina da Moreira de Barros com a Ramal dos Menezes e garagem no subsolo (pedidos do Gustavo, 15/10, 21/10 e 27/11);
  // 27/11: a versão principal passa a ser a das vagas de frente («coloque a versão do ramal nessa versão»)
  return <SantanaTela convidado={convidado} versao="ramal" />;
}
