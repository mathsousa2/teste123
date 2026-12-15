import { createFileRoute } from "@tanstack/react-router";
import { PainelApontamentos } from "@/components/apontamentos/PainelApontamentos";

/** Aba fixa «Apontamentos» do M4 Acordo (Gustavo 10/12/2026). */
export const Route = createFileRoute("/_authenticated/acordo/apontamentos")({
  head: () => ({ meta: [{ title: "Apontamentos — M4 Acordo" }] }),
  component: () => <PainelApontamentos modulo="acordo" />,
});
