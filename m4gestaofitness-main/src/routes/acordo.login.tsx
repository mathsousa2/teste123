import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, LogIn, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { MODULES } from "@/lib/modules/registry";
import { traduzErroAuth } from "@/lib/auth/erroAuth";

const MOD = MODULES.legal;
// A ficha do Legal declara `brand` desde o degrau 2 — o `!` aqui é a mesma
// confiança que o legal.reset-password.tsx já deposita na ficha.
const BRAND = MOD.brand!;

type Search = { redirect?: string };

export const Route = createFileRoute("/acordo/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar — M4 Acordo" },
      { name: "description", content: "M4 Acordo — contratos e conformidade." },
      { name: "apple-mobile-web-app-title", content: MOD.appleTitle },
      { name: "theme-color", content: MOD.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: MOD.iconSvg ?? "/icons/m4.svg" }],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: LegalLoginPage,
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
      <div
        className="size-12 flex items-center justify-center"
        style={{ background: BRAND.panelBg, border: `1px solid ${BRAND.iconBorder ?? BRAND.border}`, borderRadius: 14 }}
      >
        <img src={MOD.iconSvg ?? "/icons/m4.svg"} width={28} height={28} alt="" />
      </div>
      <div className="leading-tight">
        <div className="font-display text-xl" style={{ fontWeight: 600 }}>
          <span style={{ color: BRAND.heading }}>M4 </span>
          <span style={{ color: BRAND.accent }}>Acordo</span>
        </div>
        <div style={{ color: BRAND.muted, fontSize: 11, letterSpacing: "0.4px" }}>
          Contratos e conformidade
        </div>
      </div>
    </div>
  );
}

function LegalLoginPage() {
  const { redirect: redirectTo } = Route.useSearch();
  const safeTo = safeRedirect(redirectTo);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  // `home` é `string | null` e o navigate tipado não aceita — o Finance e o
  // Care já resolvem com location. Sem `as never` nem `as any`.
  function irParaDentro() {
    if (safeTo) window.location.href = safeTo;
    else window.location.assign(MOD.home ?? "/acordo/contratos");
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) irParaDentro();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [redirectTo]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      toast.success("Bem-vindo ao M4 Acordo");
      irParaDentro();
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
      await sendPasswordReset({ data: { email: email.trim(), moduleKey: "legal" } });
      toast.success("Enviamos um e-mail com instruções para recuperar a senha.");
    } catch (err) {
      toast.error(traduzErroAuth(err instanceof Error ? err.message : ""));
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: BRAND.pageBg }}>
      <header
        className="pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        style={{ borderBottom: `1px solid ${BRAND.border}` }}
      >
        <div className="mx-auto max-w-[560px] px-5 py-3 flex items-center gap-2">
          <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm" style={{ color: BRAND.muted }}>
            <ArrowLeft className="size-4" /> Voltar
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[420px] space-y-6">
          <BrandBlock />

          <form
            onSubmit={handleLogin}
            className="space-y-3 rounded-2xl p-5"
            style={{ background: BRAND.panelBg, border: `1px solid ${BRAND.border}` }}
          >
            <div className="space-y-1.5">
              <Label style={{ color: BRAND.text }}>E-mail</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ background: BRAND.inputBg, borderColor: BRAND.inputBorder, color: BRAND.heading }}
              />
            </div>
            <div className="space-y-1.5">
              <Label style={{ color: BRAND.text }}>Senha</Label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ background: BRAND.inputBg, borderColor: BRAND.inputBorder, color: BRAND.heading }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="text-xs underline underline-offset-2"
                style={{ color: BRAND.muted }}
              >
                {resetting ? "Enviando…" : "Esqueci a senha"}
              </button>
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full font-semibold"
              style={{ background: BRAND.accent, color: BRAND.accentText }}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : <><LogIn className="size-4 mr-1.5" /> Entrar</>}
            </Button>
          </form>

          <p className="text-center text-[12px]" style={{ color: BRAND.muted }}>
            O acesso ao M4 Acordo é somente por convite. Fale com quem administra os contratos.
          </p>
        </div>
      </main>
    </div>
  );
}
