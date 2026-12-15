import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { CargosEquipe } from "@/components/equipe/CargosEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Cargos (D-55). A permissão é conferida no servidor (`cargos.functions.ts`); aqui só a sessão. */
export const Route = createFileRoute("/equipe_/cargos")({
  ssr: false,
  head: () => ({ meta: [{ title: `Cargos — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: CargosEquipe,
});
