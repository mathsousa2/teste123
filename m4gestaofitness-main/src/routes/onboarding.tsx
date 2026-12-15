import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { type Gender } from "@/lib/finance/users.functions";
import { hasAnyCareRole } from "@/lib/care/access.functions";
import { normalizePhoneBR } from "@/lib/care/phone";
import { toast } from "sonner";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ModuleMark } from "@/components/app/ModuleMark";
import { precisaCriarSenha, ROTA_CRIAR_SENHA } from "@/lib/auth/guardSenha";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";


export const Route = createFileRoute("/onboarding")({
  ssr: false,
  head: () => ({ meta: [{ title: "Bem-vindo(a) — M4 Contas" }] }),
  beforeLoad: async ({ location, context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { profile } = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    // Usuário só-Care não passa pelo onboarding do Finance.
    if (profile.role === null) {
      const care = await hasAnyCareRole().catch(() => false);
      if (care) throw redirect({ to: "/zelo" });
    }
    // Senha antes do nome: sem senha, a pessoa volta para a tela de criação.
    if (precisaCriarSenha(profile.temSenha, location.pathname)) {
      throw redirect({ to: ROTA_CRIAR_SENHA });
    }
    if (profile.onboarded) {
      if (profile.status !== "approved") throw redirect({ to: "/aguardando-aprovacao" });
      if (profile.role === "viewer" || profile.role === "socio_investidor") throw redirect({ to: "/contas/portal" });
      throw redirect({ to: "/contas/dashboard" });
    }
    return { profile };
  },
  component: OnboardingPage,
});

type Honorific = "Sr." | "Sra.";

function OnboardingPage() {
  const qc = useQueryClient();

  const [step, setStep] = useState<1 | 2>(1);
  const [honorific, setHonorific] = useState<Honorific | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const gender: Gender | null =
    honorific === "Sr." ? "masculino" : honorific === "Sra." ? "feminino" : null;

  const phoneE164 = normalizePhoneBR(phone);
  const canFinish = Boolean(gender && name.trim().length > 0 && phoneE164);

  async function handleFinish() {
    if (!gender || !name.trim()) return;
    if (!phoneE164) {
      toast.error("Telefone inválido. Use DDD + número.");
      return;
    }
    setLoading(true);
    try {
      const save = supabase.rpc("complete_my_onboarding", {
        _display_name: name.trim(),
        _gender: gender,
      });
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("Tempo esgotado ao salvar. Tente novamente.")), 12000);
      });
      const { error } = await Promise.race([save, timeout]);
      if (error) throw new Error(error.message);
      // salvar telefone (obrigatório)
      const { data: u } = await supabase.auth.getUser();
      if (u.user) {
        const { error: pErr } = await (supabase as any)
          .from("profiles")
          .update({ phone: phoneE164 })
          .eq("id", u.user.id);
        if (pErr) throw new Error(pErr.message);
      }
      invalidarIdentidade(qc);
      toast.success("Tudo certo!");
      // Hard reload para re-rodar os guards de rota com o perfil atualizado
      window.location.assign("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <ModuleMark moduleKey="finance" size={48} />
        </div>

        <div className="rounded-2xl border border-border bg-card p-7">
          {/* Stepper */}
          <div className="flex items-center justify-center gap-2 mb-6">
            {[1, 2].map((n) => (
              <span
                key={n}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  step === n ? "w-8 bg-primary" : n < step ? "w-4 bg-primary/60" : "w-4 bg-border",
                )}
              />
            ))}
          </div>

          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-extrabold mb-2 text-center">
                Seja bem-vindo(a) ao M4 Contas
              </h1>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Vamos personalizar sua experiência em alguns segundos.
              </p>
              <button
                onClick={() => setStep(2)}
                className="w-full py-2.5 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors inline-flex items-center justify-center gap-2"
              >
                Continuar <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="font-display text-2xl font-extrabold mb-2 text-center">
                Como podemos te chamar?
              </h1>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Escolha o tratamento e informe seu nome.
              </p>

              <div className="grid grid-cols-2 gap-3 mb-4">
                {(["Sr.", "Sra."] as Honorific[]).map((h) => {
                  const active = honorific === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHonorific(h)}
                      className={cn(
                        "rounded-xl border p-4 text-center transition-all",
                        active
                          ? "border-primary bg-primary/10 brand-glow-soft"
                          : "border-border hover:border-foreground/40",
                      )}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <span className="font-display font-bold text-lg">{h}</span>
                        {active && <Check className="size-4 text-primary" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1.5">
                Nome
              </label>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                className="w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm mb-4"
              />

              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1.5">
                Telefone (WhatsApp)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canFinish) handleFinish();
                }}
                placeholder="(11) 99999-9999"
                maxLength={24}
                className="w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm mb-1"
              />
              <p className="text-[11px] text-muted-foreground mb-4">
                Usaremos para enviar avisos de manutenção por WhatsApp.
              </p>


              <div className="flex gap-2">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-md border border-border text-sm hover:border-foreground/40"
                >
                  Voltar
                </button>
                <button
                  onClick={handleFinish}
                  disabled={!canFinish || loading}
                  className="flex-1 py-2.5 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? "Salvando..." : "Concluir"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
