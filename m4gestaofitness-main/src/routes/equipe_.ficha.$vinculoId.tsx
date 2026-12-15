import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { FichaContador } from "@/components/equipe/FichaContador";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Ficha para o contador (D-86). A permissão é conferida no servidor (`ficha.functions.ts`). */
export const Route = createFileRoute("/equipe_/ficha/$vinculoId")({
  ssr: false,
  head: () => ({ meta: [{ title: `Ficha para o contador — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: Pagina,
});

function Pagina() {
  const { vinculoId } = Route.useParams();
  return <FichaContador vinculoId={vinculoId} />;
}
