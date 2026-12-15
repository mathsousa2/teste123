import { createFileRoute } from "@tanstack/react-router";
import { antesDoHub } from "@/components/marca/HubPagina";
import { InventarioPorEndereco } from "@/components/inventario/InventarioPorEndereco";
import { PecaPorQR } from "@/components/inventario/PecaPorQR";

/** Peça numerada (QR): `…/inventario/maquinas/30`. Vale para o endereço curto e para o completo. */
const numeroNoFim = (splat: string | undefined) => {
  const m = /(?:^|\/)(\d+)\/?$/.exec(splat ?? "");
  return m ? Number(m[1]) : null;
};

/**
 * /gavioes/riodaspedras/inventario/equipamentos/treino/musculacao/maquinas/30 — a árvore e a peça (12/12/2026).
 * Peça numerada abre primeiro a aba Manutenção (D-22): qualquer pessoa com acesso à unidade, offline incluído,
 * e o professor só avisa ou relata problema (D-26). A ficha do inventário (?aba=inventario) e a árvore seguem só para o admin.
 */
export const Route = createFileRoute("/$rede/$unidade_/inventario/$")({
  ssr: false,
  head: () => ({ meta: [{ title: "Inventário — M4 Gestão Fitness" }] }),
  validateSearch: (s: Record<string, unknown>) => ({ aba: s.aba === "inventario" ? ("inventario" as const) : undefined }),
  beforeLoad: (ctx: any) => {
    const n = numeroNoFim(ctx.params?._splat);
    if (n !== null && ctx.search?.aba !== "inventario") return; // a página da manutenção cuida do login, sem rede
    return antesDoHub(ctx);
  },
  component: Pagina,
});

function Pagina() {
  const { rede, unidade, _splat } = Route.useParams();
  const { aba } = Route.useSearch();
  const n = numeroNoFim(_splat);
  if (n !== null && aba !== "inventario") {
    return <PecaPorQR key={`${rede}/${unidade}/${n}`} rede={rede} unidade={unidade} numero={n} enderecoAtual={`/${rede}/${unidade}/inventario/${_splat ?? ""}`} />;
  }
  return <InventarioPorEndereco key={`${rede}/${unidade}`} rede={rede} unidade={unidade} resto={_splat ?? ""} />;
}
