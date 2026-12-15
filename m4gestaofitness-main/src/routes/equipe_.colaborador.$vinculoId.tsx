import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ColaboradorEquipe } from "@/components/equipe/ColaboradorEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Ficha do colaborador (D-88). A permissão é conferida no servidor (`colaborador.functions.ts`). */
export const Route = createFileRoute("/equipe_/colaborador/$vinculoId")({
  ssr: false,
  head: () => ({ meta: [{ title: `Ficha do colaborador — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: Pagina,
});

function Pagina() {
  const { vinculoId } = Route.useParams();
  return <ColaboradorEquipe vinculoId={vinculoId} />;
}
