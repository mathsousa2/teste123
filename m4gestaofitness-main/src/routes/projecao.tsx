import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/projecao")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/projecao" });
  },
});
