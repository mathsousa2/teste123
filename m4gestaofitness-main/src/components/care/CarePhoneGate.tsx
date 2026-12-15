import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { invalidarIdentidade, sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { getLocalUser } from "@/lib/care/localUser";
import { formatPhoneBR, normalizePhoneBR, setBypassPhoneGate, hasBypassedPhoneGate } from "@/lib/care/phone";
import {
  sendPhoneVerificationCode,
  confirmPhoneVerificationCode,
  PHONE_CODE_VERIFICATION_ENABLED,
} from "@/lib/care/phone-verification.functions";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { ZeloCabecalho } from "./ZeloMarca";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema

export function CarePhoneGate() {
  const qc = useQueryClient();
  // Mesma entrada ["sessao"] do app inteiro — uma identidade por navegação.
  const profileQ = useQuery({ ...sessaoQueryOptions(), select: (s) => s.profile });
  const currentPhone = (profileQ.data as any)?.phone as string | null | undefined;
  const verifiedAt = (profileQ.data as any)?.phone_verified_at as string | null | undefined;
  const selfId = (profileQ.data as any)?.id as string | undefined;

  const [step, setStep] = useState<1 | 2>(currentPhone ? 2 : 1);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [providerError, setProviderError] = useState(false);
  const [bypassed, setBypassed] = useState<boolean>(() => hasBypassedPhoneGate(selfId ?? null));

  useEffect(() => {
    if (selfId && hasBypassedPhoneGate(selfId)) setBypassed(true);
  }, [selfId]);

  useEffect(() => {
    if (currentPhone && step === 1) setStep(2);
  }, [currentPhone, step]);

  const savePhone = useMutation({
    mutationFn: async () => {
      const e164 = normalizePhoneBR(phone);
      if (!e164) throw new Error("Telefone inválido. Use DDD + número (10 ou 11 dígitos).");
      const { data: u } = await getLocalUser();
      if (!u.user) throw new Error("Sessão expirada. Faça login novamente.");
      const { error } = await (supabase as any)
        .from("profiles")
        .update({ phone: e164 })
        .eq("id", u.user.id);
      if (error) throw new Error(error.message);
      return e164;
    },
    onSuccess: () => {
      toast.success("Telefone salvo");
      setCodeSent(false);
      setCode("");
      setProviderError(false);
      invalidarIdentidade(qc);
      setStep(2);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });

  const sendFn = useServerFn(sendPhoneVerificationCode);
  const confirmFn = useServerFn(confirmPhoneVerificationCode);

  const sendCode = useMutation({
    mutationFn: () => sendFn(),
    onSuccess: (r: any) => {
      if (r?.ok === false) {
        if (r.kind === "provider_error") {
          setProviderError(true);
          toast.error(r.message || "Não conseguimos enviar o código agora.");
        } else {
          setProviderError(false);
          toast.error(r.message || "Erro ao enviar código");
        }
        return;
      }
      if (r?.already_verified) {
        toast.success("Telefone já verificado");
        invalidarIdentidade(qc);
        return;
      }
      setProviderError(false);
      setCodeSent(true);
      toast.success("Código enviado por WhatsApp");
    },
    onError: (e: any) => {
      // Unexpected server exception — treat as provider failure so user isn't locked out.
      setProviderError(true);
      toast.error(e?.message ?? "Não conseguimos enviar o código agora.");
    },
  });

  const confirmCode = useMutation({
    mutationFn: () => confirmFn({ data: { code: code.trim() } }),
    onSuccess: () => {
      toast.success("Telefone verificado");
      invalidarIdentidade(qc);
    },
    onError: (e: any) => toast.error(e?.message ?? "Código inválido"),
  });

  // Guard closed once we have a verified phone or the user bypassed after provider failure.
  // When code verification is disabled (Meta business not verified), a saved phone is enough.
  if (verifiedAt) return null;
  if (!PHONE_CODE_VERIFICATION_ENABLED && currentPhone) return null;
  if (bypassed) return null;

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-background text-foreground">
      <div className="mx-auto w-full max-w-[520px] px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <header className="pt-[calc(2rem+env(safe-area-inset-top))] pb-6 flex flex-col items-center gap-2">
          <ZeloCabecalho />
        </header>

        {step === 1 && (
          <>
            <h1 className="text-[17px] font-medium text-foreground text-center mb-1">
              Complete seu telefone
            </h1>
            <p className="text-[13px] text-muted-foreground text-center mb-5 px-3">
              Usaremos para enviar avisos de manutenção por WhatsApp.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!savePhone.isPending) savePhone.mutate();
              }}
              className="rounded-2xl border border-border bg-card p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-[12px] uppercase tracking-wider text-muted-foreground">
                  Telefone (WhatsApp)
                </label>
                <input
                  autoFocus
                  type="tel"
                  inputMode="tel"
                  placeholder="(11) 99999-9999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={24}
                  className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-foreground outline-none focus:border-primary/60 text-sm"
                />
                <p className="text-[11px] text-muted-foreground">
                  Formato brasileiro; DDI +55 assumido.
                </p>
              </div>

              <button
                type="submit"
                disabled={savePhone.isPending || !phone.trim()}
                className="w-full py-2.5 rounded-md font-semibold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: CARE, color: "var(--primary-foreground)" }}
              >
                {savePhone.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar e continuar"}
              </button>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="text-[17px] font-medium text-foreground text-center mb-1">
              Confirme seu número
            </h1>
            <p className="text-[13px] text-muted-foreground text-center mb-5 px-3">
              Enviaremos um código de 6 dígitos por WhatsApp para{" "}
              <span className="text-foreground font-medium">{formatPhoneBR(currentPhone) || "—"}</span>.
            </p>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              {!codeSent ? (
                <button
                  type="button"
                  onClick={() => sendCode.mutate()}
                  disabled={sendCode.isPending || !currentPhone}
                  className="w-full py-2.5 rounded-md font-semibold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: CARE, color: "var(--primary-foreground)" }}
                >
                  {sendCode.isPending ? <Loader2 className="size-4 animate-spin" /> : "Enviar código"}
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!confirmCode.isPending && /^\d{6}$/.test(code.trim())) confirmCode.mutate();
                  }}
                  className="space-y-3"
                >
                  <div className="space-y-1.5">
                    <label className="block text-[12px] uppercase tracking-wider text-muted-foreground">
                      Código recebido
                    </label>
                    <input
                      autoFocus
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      placeholder="000000"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-foreground outline-none focus:border-primary/60 text-lg tracking-[0.4em] text-center"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={confirmCode.isPending || !/^\d{6}$/.test(code.trim())}
                    className="w-full py-2.5 rounded-md font-semibold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ background: CARE, color: "var(--primary-foreground)" }}
                  >
                    {confirmCode.isPending ? <Loader2 className="size-4 animate-spin" /> : "Confirmar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendCode.mutate()}
                    disabled={sendCode.isPending}
                    className="w-full py-2 rounded-md text-xs text-muted-foreground hover:text-foreground transition disabled:opacity-50"
                  >
                    Reenviar código
                  </button>
                </form>
              )}

              {providerError && (
                <div className="pt-3 border-t border-border space-y-2">
                  <p className="text-[12px] text-muted-foreground leading-relaxed">
                    Não conseguimos enviar o código pelo WhatsApp agora. Seu telefone
                    ficou salvo. Você pode continuar e verificar mais tarde no seu perfil.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (selfId) setBypassPhoneGate(selfId);
                      setBypassed(true);
                    }}
                    className="w-full py-2 rounded-md text-[13px] font-medium border border-input text-foreground hover:bg-muted transition"
                  >
                    Continuar sem verificar agora
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setPhone(formatPhoneBR(currentPhone) || "");
                  setCode("");
                  setCodeSent(false);
                  setProviderError(false);
                }}
                className="w-full py-2 rounded-md text-xs text-muted-foreground hover:text-foreground transition"
              >
                corrigir número
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
