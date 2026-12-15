import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, LogIn, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { parseMachineCode, normalizeMachineCode } from "@/lib/care/machineCode";

import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema

type Search = { redirect?: string; mcode?: string };

export const Route = createFileRoute("/zelo/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar — M4 Zelo" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
    mcode: typeof s.mcode === "string" ? s.mcode : undefined,
  }),
  component: CareLoginPage,
});

function safeRedirect(raw?: string): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/")) return null;   // só caminho interno
  if (raw.startsWith("//")) return null;   // protocol-relative
  if (raw.includes("\\")) return null;
  return raw;
}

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

function CareLoginPage() {
  const navigate = useNavigate();
  const { redirect: redirectTo, mcode } = Route.useSearch();
  const safeTo = safeRedirect(redirectTo);
  const parsedCode = mcode ? parseMachineCode(mcode) : null;
  const machineCode = parsedCode ? normalizeMachineCode(mcode!) : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        if (safeTo) window.location.href = safeTo;
        else navigate({ to: "/zelo" });
      }
    });
  }, [navigate, redirectTo]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      toast.success("Bem-vindo ao M4 Zelo");
      if (safeTo) window.location.href = safeTo;
      else navigate({ to: "/zelo" });
    } catch (err: any) {
      toast.error(err?.message?.toLowerCase().includes("invalid") ? "E-mail ou senha incorretos." : (err?.message ?? "Não foi possível entrar."));
    } finally {
      setLoading(false);
    }
  }




  async function handleReset() {
    if (!email.trim()) { toast.error("Informe seu e-mail primeiro."); return; }
    setResetting(true);
    try {
      const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
      await sendPasswordReset({ data: { email: email.trim(), moduleKey: "care" } });
      toast.success("Enviamos um e-mail com instruções para recuperar a senha.");
    } catch (err: any) {
      toast.error(err?.message ?? "Não foi possível enviar o e-mail.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="mx-auto max-w-[560px] px-5 py-3 flex items-center gap-2">
          <Link to="/auth" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm">
            <ArrowLeft className="size-4" /> Voltar
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[420px] space-y-6">
          <BrandBlock />

          {machineCode && (
            <div className="rounded-xl border p-3 flex items-center gap-3" style={{ background: `color-mix(in srgb, ${CARE} 7%, transparent)`, borderColor: `color-mix(in srgb, ${CARE} 33%, transparent)` }}>
              <div className="inline-flex items-center justify-center rounded-full px-2 py-0.5 font-mono font-bold text-[12px] shrink-0" style={{ background: CARE, color: "var(--primary-foreground)" }}>
                {machineCode}
              </div>
              <div className="text-sm text-foreground">
                Você escaneou a <span className="font-semibold">{machineCode}</span> — após entrar, te levamos direto pra ela.
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <div className="space-y-1.5">
              <Label className="text-foreground">E-mail</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="bg-background" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-foreground">Senha</Label>
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="bg-background" />
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={handleReset} disabled={resetting} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2">
                {resetting ? "Enviando…" : "Esqueci a senha"}
              </button>
            </div>
            <Button type="submit" disabled={loading} className="w-full font-semibold" style={{ background: CARE, color: "var(--primary-foreground)" }}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <><LogIn className="size-4 mr-1.5" /> Entrar</>}
            </Button>

            {mcode && (
              <p className="text-center text-[12px] text-muted-foreground">
                Acesso restrito à equipe de manutenção.
              </p>
            )}
          </form>

          {!mcode && (
            <p className="text-center text-[12px] text-muted-foreground">
              O acesso ao M4 Zelo é somente por convite. Fale com seu gestor.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
