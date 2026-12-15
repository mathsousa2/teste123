import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { EsocialEquipe } from "@/components/equipe/EsocialEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Envios ao eSocial (D-93). A permissão é conferida no servidor e no banco. */
export const Route = createFileRoute("/equipe_/esocial")({
  ssr: false,
  head: () => ({ meta: [{ title: `Envios ao eSocial — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: () => <EsocialEquipe />,
});
