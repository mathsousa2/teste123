import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * «Correções» foi para DENTRO de «Apontamentos» (Gustavo 10/12/2026): os pedidos do M4 Acordo
 * ficam em `PedidosDeCorrecao`, no topo da aba. Esta rota fica só para links antigos (avisos já
 * enviados, favoritos) chegarem no lugar novo.
 */
export const Route = createFileRoute("/_authenticated/contas/correcoes")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/apontamentos" });
  },
});
