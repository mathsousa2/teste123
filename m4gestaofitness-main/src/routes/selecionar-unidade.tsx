import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/selecionar-unidade")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/selecionar-unidade" });
  },
});
