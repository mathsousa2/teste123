import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/integracao-evo")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/integracao-evo" });
  },
});
