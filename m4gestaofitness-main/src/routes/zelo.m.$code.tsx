import { createFileRoute } from "@tanstack/react-router";
import { MODULES } from "@/lib/modules/registry";
import { MaquinaDoQR } from "@/components/care/MaquinaDoQR";

export const Route = createFileRoute("/zelo/m/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "M4 Zelo — Máquina" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  component: Pagina,
});

/** Etiquetas antigas (/care/m/… e /zelo/m/…): a mesma página de manutenção da peça. */
function Pagina() {
  const { code } = Route.useParams();
  return <MaquinaDoQR code={code} />;
}
