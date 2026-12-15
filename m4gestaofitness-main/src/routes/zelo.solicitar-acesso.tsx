import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Loader2, CheckCircle2, Building2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { parseMachineCode, normalizeMachineCode } from "@/lib/care/machineCode";
import { normalizePhoneBR } from "@/lib/care/phone";

import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

type Search = { mcode?: string; unit?: string };

export const Route = createFileRoute("/zelo/solicitar-acesso")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Solicitar acesso — M4 Zelo" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    mcode: typeof s.mcode === "string" ? s.mcode : undefined,
    unit: typeof s.unit === "string" ? s.unit : undefined,
  }),
  component: RequestAccessPage,
});

type Unit = { id: string; name: string; code: string };

function BrandBlock() {
  return (
    <div className="flex items-center gap-3 justify-center">
      <ModuleIcon module={MODULES.care} size={48} />
      <div className="leading-tight">
        <ModuleWordmark module={MODULES.care} className="block font-display text-xl font-semibold" />
        <div className="text-[11px] tracking-[0.4px] text-muted-foreground">Manutenção</div>
      </div>
    </div>
  );
}

function RequestAccessPage() {
  const navigate = useNavigate();
  const { mcode, unit: unitParam } = Route.useSearch();
  const machineCode = mcode ? normalizeMachineCode(mcode) : null;
  const parsed = machineCode ? parseMachineCode(machineCode) : null;

  const [units, setUnits] = useState<Unit[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [unitId, setUnitId] = useState<string>("");
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any).rpc("care_unidades_publicas");
      const list = (data ?? []) as Unit[];
      setUnits(list);
      if (parsed) {
        const u = list.find((x) => x.code.toUpperCase() === parsed.unitCode);
        if (u) setUnitId(u.id);
      } else if (unitParam) {
        const u = list.find((x) => x.id === unitParam || x.code.toUpperCase() === unitParam.toUpperCase());
        if (u) setUnitId(u.id);
      }
      setLoadingUnits(false);
    })();
  }, [parsed?.unitCode, unitParam]);

  const lockedUnit = useMemo(() => {
    if (parsed) return units.find((u) => u.code.toUpperCase() === parsed.unitCode) ?? null;
    if (unitParam) {
      return units.find(
        (u) => u.id === unitParam || u.code.toUpperCase() === unitParam.toUpperCase(),
      ) ?? null;
    }
    return null;
  }, [parsed, unitParam, units]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !unitId) {
      toast.error("Preencha nome, e-mail e escolha a unidade.");
      return;
    }
    const phoneE164 = normalizePhoneBR(phone);
    if (!phoneE164) {
      toast.error("Telefone inválido. Use DDD + número (10 ou 11 dígitos).");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await (supabase as any).from("care_access_requests").insert({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        unit_id: unitId,
        machine_code: machineCode,
        phone: phoneE164,
      });
      if (error) {
        if (String(error.code) === "23505" || /duplicate|unique/i.test(error.message || "")) {
          setDone(true);
          return;
        }
        throw error;
      }
      setDone(true);
    } catch (err: any) {
      toast.error(err?.message ?? "Não foi possível enviar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="mx-auto max-w-[560px] px-5 py-3 flex items-center gap-2">
          <Link to="/zelo/login" search={{ mcode: machineCode ?? undefined } as any} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm">
            <ArrowLeft className="size-4" /> Voltar ao login
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[440px] space-y-6">
          <BrandBlock />

          {done ? (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center">
              <CheckCircle2 className="size-8 mx-auto text-positive" />
              <h2 className="text-foreground font-semibold text-lg">Solicitação enviada</h2>
              <p className="text-sm text-muted-foreground">
                O gerente da unidade vai criar seu acesso. Você receberá um e-mail com o convite.
              </p>
              <Button asChild variant="outline" className="border-input bg-transparent text-foreground hover:bg-muted w-full">
                <Link to="/zelo/login" search={{ mcode: machineCode ?? undefined } as any}>Voltar ao login</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
              <div>
                <h2 className="text-foreground font-semibold text-lg">Solicitar acesso</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Preencha seus dados. O gerente da unidade será notificado para criar seu convite.
                </p>
              </div>

              {lockedUnit && (
                <div className="space-y-1.5">
                  <Label className="text-foreground">Unidade</Label>
                  <div className="rounded-lg border p-3 text-sm flex items-center gap-2" style={{ background: `color-mix(in srgb, ${CARE} 7%, transparent)`, borderColor: `color-mix(in srgb, ${CARE} 33%, transparent)` }}>
                    <Building2 className="size-4 shrink-0" style={{ color: CARE_TXT }} />
                    <span className="min-w-0 truncate">
                      <span className="font-semibold">{lockedUnit.name}</span>
                      <span className="text-muted-foreground"> · {lockedUnit.code}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Este link é da unidade {lockedUnit.name}.
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-foreground">Nome completo</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required className="bg-background" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-foreground">E-mail</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} required className="bg-background" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-foreground">Telefone (WhatsApp)</Label>
                <Input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  maxLength={24}
                  required
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground">
                  Usaremos para enviar avisos de manutenção por WhatsApp.
                </p>
              </div>

              {!lockedUnit && (
                <div className="space-y-1.5">
                  <Label className="text-foreground">Unidade</Label>
                  {loadingUnits ? (
                    <div className="text-xs text-muted-foreground inline-flex items-center gap-2"><Loader2 className="size-3 animate-spin" /> Carregando…</div>
                  ) : units.length === 0 ? (
                    <div className="text-xs text-muted-foreground">Nenhuma unidade disponível. Fale com o gestor.</div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {units.map((u) => {
                        const on = unitId === u.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setUnitId(u.id)}
                            className={cn(
                              "px-3 py-1.5 rounded-full text-sm border transition inline-flex items-center gap-1.5",
                              on
                                ? "border-transparent"
                                : "text-foreground border-input hover:bg-muted",
                            )}
                            style={on ? { background: CARE, color: "var(--primary-foreground)" } : undefined}
                          >
                            <Building2 className="size-3.5" /> {u.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <Button type="submit" disabled={submitting} className="w-full font-semibold" style={{ background: CARE, color: "var(--primary-foreground)" }}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <><Send className="size-4 mr-1.5" /> Enviar solicitação</>}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
