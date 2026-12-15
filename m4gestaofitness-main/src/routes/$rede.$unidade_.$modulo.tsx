import { createFileRoute } from "@tanstack/react-router";
import { antesDoHub } from "@/components/marca/HubPagina";
import { AbrirModuloNoPainel } from "@/components/marca/AbrirModuloNoPainel";

/** /gavioes/aricanduva/contas — abre o módulo já na unidade (10/12/2026). */
export const Route = createFileRoute("/$rede/$unidade_/$modulo")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 Gestão Fitness" }] }),
  beforeLoad: antesDoHub,
  component: Pagina,
});

function Pagina() {
  const { rede, unidade, modulo } = Route.useParams();
  return <AbrirModuloNoPainel chave={`${rede}/${unidade}`} modulo={modulo} />;
}
