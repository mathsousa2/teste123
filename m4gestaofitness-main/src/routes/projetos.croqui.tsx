import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { CroquiGenerico } from "@/components/projetos/croqui/CroquiGenerico";

// Croqui de qualquer projeto: /projetos/croqui?p=<projeto>&v=<versão>&volta=<página do 3D> (o botão
// «Croqui» das telas de /projetos monta o link). Público como as páginas dos projetos (Gustavo, 16/10).
export const Route = createFileRoute("/projetos/croqui")({
  ssr: false,
  head: () => {
    const titulo = "Croqui";
    const desc =
      "Plantas cotadas do projeto: implantação, térreo e andares, com o quadro de áreas.";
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
  beforeLoad: async () => ({ convidado: await ehConvidado() }),
  component: CroquiGenerico,
});
