import { createFileRoute } from "@tanstack/react-router";
import { PainelApontamentos } from "@/components/apontamentos/PainelApontamentos";

/** Aba fixa «Apontamentos» do M4 Contas (Gustavo 10/12/2026). */
export const Route = createFileRoute("/_authenticated/contas/apontamentos")({
  head: () => ({ meta: [{ title: "Apontamentos — M4 Contas" }] }),
  component: () => <PainelApontamentos modulo="contas" />,
});
