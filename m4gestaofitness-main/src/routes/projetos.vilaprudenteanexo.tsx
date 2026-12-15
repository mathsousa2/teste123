import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

export const Route = createFileRoute("/projetos/vilaprudenteanexo")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Vila Prudente · anexo 1.961 - 3D";
    const desc =
      "Vila Prudente com o terreno da Rua Ibitirama, 1.961 somado na medida da matrícula: 40,00 m de frente, prédio igual e mais vagas.";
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
  component: AnexoPagina,
});

function AnexoPagina() {
  const { convidado } = Route.useRouteContext();
  // o Vila Prudente com o terreno da Rua Ibitirama, 1.961 na medida da matrícula (pedido do
  // Gustavo, 30/09); página de trabalho — depois ele decide se vira página própria ou o VP2
  // o VP2 (recepção 80, farmácia de 250 m² larga, academia) no terreno real da Rua Ibitirama
  // 1.961; a farmácia de 250 m² pelo fundo (recepção 60 m², +13 vagas); e o VP1 com o mesmo
  // terreno (pedidos do Gustavo, 30/09 e 03/10)
  return (
    <VilaPrudenteTela
      convidado={convidado}
      versoes={["anexo-farmacia-200", "vp2-1961", "anexo-farmacia-250", "terreno-1961"]}
    />
  );
}
