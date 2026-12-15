import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ImportarEquipe } from "@/components/equipe/ImportarEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Importar planilha (D-92). A permissão é conferida no servidor e no banco (`m4_admitir`). */
export const Route = createFileRoute("/equipe_/importar")({
  ssr: false,
  head: () => ({ meta: [{ title: `Importar planilha — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: () => <ImportarEquipe />,
});
