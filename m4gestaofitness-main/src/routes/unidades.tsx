import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/unidades")({
  beforeLoad: () => {
    throw redirect({ to: "/configuracoes", search: { item: "unidades" } as never });
  },
});
