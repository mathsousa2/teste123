import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

export const Route = createFileRoute("/projetos/vilaprudente")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do
  // link (WhatsApp e afins leem o HTML cru, sem JS). Medido em 23/09.
  head: () => {
    // padrão «[nome do projeto] - 3D» (pedido do Gustavo, 23/09)
    const titulo = "Vila Prudente - 3D";
    const desc =
      "Estudo volumétrico de Vila Prudente: recepção, dois andares de academia e estacionamento.";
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
  component: VilaPrudentePagina,
});

function VilaPrudentePagina() {
  const { convidado } = Route.useRouteContext();
  // só a versão que estamos formatando — portal B com a faixa de pedestres no meio das
  // vagas —, sem o seletor de versões e com o título só «Vila Prudente», também para quem
  // está logado (pedido do Gustavo, 28/09). As outras versões seguem nas páginas próprias
  // (/projetos/vilaprudenteportal, …meiaesquina…).
  // 26/11 (pedidos do Gustavo): sem a farmácia; academia e recepção logo depois das vagas da rua,
  // com a faixa livre de 1,50 m (como na Mercês); 800 m² por andar; recepção de 80 m²; entrada de
  // 5,50 m. A versão com farmácia segue em /projetos/vilaprudenteportal.
  return <VilaPrudenteTela convidado={convidado} versaoFixa="sem-farmacia-frente" soNome />;
}
