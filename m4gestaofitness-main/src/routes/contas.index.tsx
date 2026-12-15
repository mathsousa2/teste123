import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * /finance é só um atalho: manda para a tela inicial do módulo.
 *
 * IMPORTANTE: este redirecionamento precisa ficar numa rota "index"
 * (só /finance exato). Enquanto ele morou em `finance.tsx`, essa rota virava
 * a MÃE de /finance/login, /finance/convite e /finance/reset-password — o
 * beforeLoad rodava também para as filhas e nenhuma delas conseguia abrir:
 * login -> lançamentos -> login?redirect=… em laço infinito, travando a tela
 * no splash "Carregando…".
 */
export const Route = createFileRoute("/contas/")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: "/contas/lancamentos" });
  },
});
