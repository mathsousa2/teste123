import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { VilaPrudenteTela } from "@/components/projetos/vilaprudente/VilaPrudenteTela";

// Versão escolhida da esquina falsa (Gustavo, 25/09): farmácia avança, academia
// alinhada à recepção, fundos a 3 m da divisa, totem na entrada. Página própria,
// sem o seletor de versões; o estudo com todas as versões segue em /projetos/vilaprudente.
export const Route = createFileRoute("/projetos/vilaprudentemeiaesquina")({
  ssr: false,
  // og:/twitter: próprios, como em /projetos/vilaprudente
  head: () => {
    const titulo = "Vila Prudente · Meia esquina - 3D";
    const desc =
      "Estudo volumétrico de Vila Prudente com esquina falsa: farmácia à frente, academia alinhada à recepção e totem na entrada.";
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
  // link público, como /projetos/vilaprudente: sem sessão entra como convidado
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: MeiaEsquinaPagina,
});

function MeiaEsquinaPagina() {
  const { convidado } = Route.useRouteContext();
  return <VilaPrudenteTela convidado={convidado} versaoFixa="esquina-alinhada" />;
}
