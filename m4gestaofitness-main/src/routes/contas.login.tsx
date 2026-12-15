import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, LogIn, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getMyProfile } from "@/lib/finance/users.functions";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";
import { traduzErroAuth } from "@/lib/auth/erroAuth";

type Search = { redirect?: string };

export const Route = createFileRoute("/contas/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar — M4 Contas" },
      { name: "description", content: "M4 Contas — gestão financeira das suas unidades." },
      { name: "apple-mobile-web-app-title", content: "M4 Contas" },
      { name: "theme-color", content: MODULES.finance.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/icons/finance.svg?v=2" }],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: FinanceLoginPage,
});

async function routeAfterLogin(navigate: ReturnType<typeof useNavigate>, redirectTo?: string) {
  if (redirectTo) {
    window.location.href = redirectTo;
    return;
  }
  try {
    const profile = await getMyProfile();
    if (!profile.onboarded) return navigate({ to: "/onboarding" });
    if (profile.status !== "approved") return navigate({ to: "/aguardando-aprovacao" });
    if (profile.role === "viewer" || profile.role === "socio_investidor") return navigate({ to: "/contas/portal" });
    return navigate({ to: "/contas/lancamentos" });
  } catch {
    return navigate({ to: "/contas/lancamentos" });
  }
}

function BrandBlock() {
  return (
    <div className="flex items-center gap-3 justify-center">
      <ModuleIcon module={MODULES.finance} size={48} />
      <div className="leading-tight">
        <ModuleWordmark module={MODULES.finance} className="font-display text-xl font-semibold" />
        <div className="text-[11px] tracking-[0.4px] text-muted-foreground">
          Gestão financeira das suas unidades
        </div>
      </div>
    </div>
  );
}

function FinanceLoginPage() {
  const navigate = useNavigate();
  const { redirect: redirectTo } = Route.useSearch();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) routeAfterLogin(navigate, redirectTo);
    });
  }, [navigate, redirectTo]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      toast.success("Bem-vindo ao M4 Contas");
      await routeAfterLogin(navigate, redirectTo);
    } catch (err) {
      toast.error(traduzErroAuth(err instanceof Error ? err.message : ""));
    } finally {
      setLoading(false);
    }
  }

  async function handleReset() {
    if (!email.trim()) { toast.error("Informe seu e-mail primeiro."); return; }
    setResetting(true);
    try {
      const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
      await sendPasswordReset({ data: { email: email.trim(), moduleKey: "finance" } });
      toast.success("Enviamos um e-mail com instruções para recuperar a senha.");
    } catch (err) {
      toast.error(traduzErroAuth(err instanceof Error ? err.message : ""));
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

          <form onSubmit={handleLogin} className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <div className="space-y-1.5">
              <Label className="text-foreground">E-mail</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-foreground">Senha</Label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
              >
                {resetting ? "Enviando…" : "Esqueci a senha"}
              </button>
            </div>
            <Button type="submit" disabled={loading} className="w-full font-semibold">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <><LogIn className="size-4 mr-1.5" /> Entrar</>}
            </Button>
          </form>

          <p className="text-center text-[12px] text-muted-foreground">
            O acesso é somente por convite. Se você deveria ter acesso, fale com quem administra as unidades.
          </p>
        </div>
      </main>
    </div>
  );
}
