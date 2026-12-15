import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/resumo")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/resumo" });
  },
});
