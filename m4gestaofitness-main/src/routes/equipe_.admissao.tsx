import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AdmissaoEquipe } from "@/components/equipe/AdmissaoEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Nova admissão. A permissão é conferida no banco (`m4_admitir`); aqui só a sessão. */
export const Route = createFileRoute("/equipe_/admissao")({
  ssr: false,
  head: () => ({ meta: [{ title: `Nova admissão — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: AdmissaoEquipe,
});
