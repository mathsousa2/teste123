import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { MercesTela } from "@/components/projetos/merces/MercesTela";

export const Route = createFileRoute("/projetos/mercespharma")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Mercês Pharma - 3D";
    const desc =
      "Mercês Pharma: farmácia, recepção, dois andares de academia e estacionamento na Rua Nossa Senhora das Mercês, Saúde — 1.554 m² em duas matrículas.";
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
  component: MercesPharmaPagina,
});

function MercesPharmaPagina() {
  const { convidado } = Route.useRouteContext();
  // projeto novo (pedido do Gustavo, 06/10): «preciso montar um projeto como fizemos com o
  // /shopping/», com as matrículas 141.610 e 25.016 e a Vila Prudente como base. Endereço
  // trocado (06/10: «quero o projeto da farmácia como mercespharma e apenas academia como merces»)
  return <MercesTela convidado={convidado} versao="farmacia" />;
}
