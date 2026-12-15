import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogOut, Clock, ShieldX, ShieldAlert } from "lucide-react";
import { useMyProfile } from "@/components/app/useMyProfile";
import { ModuleMark } from "@/components/app/ModuleMark";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { useQueryClient } from "@tanstack/react-query";
import { hasAnyCareRole } from "@/lib/care/access.functions";


export const Route = createFileRoute("/aguardando-aprovacao")({
  ssr: false,
  head: () => ({ meta: [{ title: "Acesso em análise — M4 Contas" }] }),
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { profile } = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    // Usuário só-Care nunca vê a tela de aprovação do Finance.
    if (profile.role === null) {
      const care = await hasAnyCareRole().catch(() => false);
      if (care) throw redirect({ to: "/zelo" });
    }
  },
  component: WaitingPage,
});

function WaitingPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [authed, setAuthed] = useState<boolean | null>(null);
  const { data: profile, refetch } = useMyProfile();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        navigate({ to: "/auth" });
      } else setAuthed(true);
    });
  }, [navigate]);

  useEffect(() => {
    if (profile?.status === "approved") navigate({ to: "/contas/dashboard" });
  }, [profile?.status, navigate]);

  if (!authed) return null;

  const status = profile?.status ?? "pending";
  const isDenied = status === "denied";
  const isSuspended = status === "suspended";
  const Icon = isDenied ? ShieldX : isSuspended ? ShieldAlert : Clock;
  const title = isDenied
    ? "Acesso negado"
    : isSuspended
      ? "Acesso revogado"
      : "Acesso em análise";
  const subtitle = isDenied
    ? "Seu cadastro foi recusado pelo administrador."
    : isSuspended
      ? "Sua conta foi suspensa pelo administrador."
      : "Seu cadastro foi recebido e está aguardando aprovação do administrador.";

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <ModuleMark moduleKey="finance" size={48} />
        </div>

        <div className="rounded-2xl border border-border bg-card p-7 text-center">
          <div className="mx-auto mb-4 size-14 rounded-full bg-primary/10 grid place-items-center brand-glow-soft">
            <Icon className="size-7 text-primary" />
          </div>
          <h1 className="font-display text-xl font-extrabold mb-2">{title}</h1>
          <p className="text-sm text-muted-foreground mb-2">{subtitle}</p>
          {profile?.display_name && (
            <p className="text-sm mt-4">
              Olá, <span className="font-semibold">{profile.display_name}</span>.
            </p>
          )}
          {isDenied && profile?.denial_reason && (
            <p className="mt-3 text-xs text-muted-foreground border border-border rounded-md p-3 bg-surface">
              <span className="font-semibold">Motivo: </span>{profile.denial_reason}
            </p>
          )}
          {!isDenied && !isSuspended && (
            <button
              onClick={() => refetch()}
              className="mt-5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40"
            >
              Verificar novamente
            </button>
          )}

          <button
            onClick={async () => {
              invalidarIdentidade(qc);
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
            className="mt-6 w-full py-2.5 rounded-md border border-border hover:border-foreground/40 text-sm inline-flex items-center justify-center gap-2"
          >
            <LogOut className="size-4" /> Sair
          </button>
        </div>
      </div>
    </div>
  );
}

interface DenialProfile {
  denial_reason: string | null;
}
// (type used by render — kept for clarity)
export type { DenialProfile };
