import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/contas/perfil")({
  beforeLoad: () => {
    throw redirect({ to: "/configuracoes", search: { item: "perfil" } });
  },
});
