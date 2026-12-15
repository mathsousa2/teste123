import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AdmissaoEquipe } from "@/components/equipe/AdmissaoEquipe";
import { MODULES } from "@/lib/modules/registry";

/** M4 Equipe › Cadastrar quem já trabalha (D-87): o mesmo formulário da admissão, para vínculo que já está no eSocial. */
export const Route = createFileRoute("/equipe_/quem-ja-trabalha")({
  ssr: false,
  head: () => ({ meta: [{ title: `Cadastrar colaborador já registrado — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: () => <AdmissaoEquipe modo="existente" />,
});
