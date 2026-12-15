import { createFileRoute } from "@tanstack/react-router";
import { antesDoHub } from "@/components/marca/HubPagina";
import { AbrirModuloNoPainel } from "@/components/marca/AbrirModuloNoPainel";

/** /m4/equipe — abre o módulo no painel da M4 (10/12/2026). */
export const Route = createFileRoute("/m4_/$modulo")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 Gestão Fitness" }] }),
  beforeLoad: antesDoHub,
  component: Pagina,
});

function Pagina() {
  const { modulo } = Route.useParams();
  return <AbrirModuloNoPainel chave="m4" modulo={modulo} />;
}
