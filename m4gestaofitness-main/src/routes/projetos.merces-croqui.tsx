import { createFileRoute } from "@tanstack/react-router";
import { ehConvidado } from "@/lib/projetos/convidado";
import { MercesCroqui } from "@/components/projetos/merces/subsolo/MercesCroqui";

// Croqui da Mercês: as plantas de todos os pavimentos, o corte pela rampa e o quadro de áreas,
// cotados a partir da mesma planta do 3D (Gustavo, 16/10). Público como o /projetos/merces.
export const Route = createFileRoute("/projetos/merces-croqui")({
  ssr: false,
  head: () => {
    const titulo = "Mercês - Croqui";
    const desc = "Mercês: plantas cotadas do subsolo, térreo, mezanino e cobertura, implantação e corte pela rampa.";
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
  component: MercesCroqui,
});
