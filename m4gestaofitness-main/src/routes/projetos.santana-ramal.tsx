import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { SantanaTela } from "@/components/projetos/santana/SantanaTela";

export const Route = createFileRoute("/projetos/santana-ramal")({
  ssr: false,
  // og:/twitter: próprios: sem eles o __root.tsx põe «M4 Finance» na prévia do link
  head: () => {
    const titulo = "Santana · vagas de frente - 3D";
    const desc =
      "Santana, versão alternativa: a academia de 1.680 m² com 48 vagas no subsolo e mais vagas de frente na Ramal dos Menezes e na descida da Moreira de Barros (depende do piso drenante contar como permeável).";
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
  // Link público como os outros projetos: sem sessão, entra como convidado e vê só o modelo
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: SantanaRamalPagina,
});

function SantanaRamalPagina() {
  const { convidado } = Route.useRouteContext();
  // pedido do Gustavo (27/11): vagas de frente na Ramal, até os fundos
  return <SantanaTela convidado={convidado} versao="ramal" />;
}
