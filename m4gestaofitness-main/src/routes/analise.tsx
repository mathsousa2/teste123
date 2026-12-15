import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/analise")({
  beforeLoad: () => {
    throw redirect({ to: "/contas/analise" });
  },
});
