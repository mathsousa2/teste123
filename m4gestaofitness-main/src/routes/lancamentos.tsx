import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/lancamentos")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/lancamentos" });
  },
});
