import { createFileRoute } from "@tanstack/react-router";
import { HubPage, antesDoHub } from "@/components/marca/HubPagina";

/**
 * Painel de uma unidade: /gavioes/aricanduva (09/12/2026). O endereço é só nome — a lista dos
 * painéis vem do banco; endereço que não é painel da pessoa mostra o aviso no próprio seletor.
 */
export const Route = createFileRoute("/$rede/$unidade")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 Gestão Fitness — Hub" }] }),
  beforeLoad: antesDoHub,
  component: Pagina,
});

function Pagina() {
  const { rede, unidade } = Route.useParams();
  return <HubPage painel={`${rede}/${unidade}`} />;
}
