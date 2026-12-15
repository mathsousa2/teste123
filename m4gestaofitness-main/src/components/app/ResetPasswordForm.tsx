import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { MODULES, type ModuleKey } from "@/lib/modules/registry";
import { ModuleIcon } from "@/components/app/ModuleMark";

/**
 * Formulário de definição de senha. Compartilhado entre /reset-password
 * (genérico) e as rotas de cada módulo (/finance, /legal, /care — dentro do
 * escopo do PWA). Com `moduleKey`, cores, nome, ícone e destino final vêm da
 * ficha do módulo; sem ele, a tela é a genérica de sempre, byte a byte.
 */
export function ResetPasswordForm({ moduleKey }: { moduleKey?: ModuleKey }) {

  const navigate = useNavigate();
  const qc = useQueryClient();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mod = moduleKey ? MODULES[moduleKey] : null;
  const brand = mod?.brand ?? null;
  // Sem módulo: os tokens do tema M4 (rebranding interno, 08/12/2026 — antes,
  // literais escuros da Gaviões e o laranja do Care cravado na tela genérica).
  const c = {
    pageBg: brand?.pageBg ?? "var(--background)",
    panelBg: brand?.panelBg ?? "var(--card)",
    border: brand?.border ?? "var(--border)",
    heading: brand?.heading ?? "var(--foreground)",
    muted: brand?.muted ?? "var(--muted-foreground)",
    text: brand?.text ?? "var(--foreground)",
    name: mod?.name ?? "M4 Gestão Fitness",
    loginPath: mod?.loginPath ?? "/auth",
    linkAccent: "var(--primary-tinta, var(--primary))",
  };

  useEffect(() => {
    let mounted = true;
    // Give supabase client time to detectSessionInUrl
    const check = async () => {
      // Wait briefly for auth state to settle
      await new Promise((r) => setTimeout(r, 300));
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setHasSession(!!data.session);
      setChecking(false);
    };
    check();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setHasSession(!!session);
        setChecking(false);
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não conferem.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message || "Não foi possível definir a senha.");
      return;
    }
    toast.success("Senha definida com sucesso");
      // A conta tem senha a partir de agora — invalidar antes de entrar no app.
      invalidarIdentidade(qc);
    if (moduleKey) {
      // home é string|null e o navigate tipado não aceita; o projeto já
      // resolve assim em finance.login.tsx / care.login.tsx.
      window.location.assign(MODULES[moduleKey].home ?? "/");
      return;
    }
    navigate({ to: "/" });
  }

  return (
    <div style={{ minHeight: "100vh", background: c.pageBg, color: c.text, display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
        <ModuleIcon module={mod} size={44} />
        <div className="font-display" style={{ fontSize: 18, fontWeight: 600, color: c.heading }}>{c.name}</div>
      </div>

      <div style={{ width: "100%", maxWidth: 400, background: c.panelBg, border: `1px solid ${c.border}`, borderRadius: 12, padding: 28 }}>
        <h1 className="font-display" style={{ fontSize: 20, fontWeight: 700, color: c.heading, marginBottom: 6 }}>Definir nova senha</h1>
        <p style={{ fontSize: 14, color: c.muted, marginBottom: 24 }}>
          Escolha uma senha para acessar sua conta.
        </p>

        {checking ? (
          <div style={{ color: c.muted, fontSize: 14 }}>Verificando link…</div>
        ) : !hasSession ? (
          <div
            className="text-destructive"
            style={{
              background: "color-mix(in srgb, var(--destructive) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--destructive) 35%, transparent)",
              borderRadius: 8,
              padding: 16,
              fontSize: 14,
            }}
          >
            Este link expirou ou é inválido. Peça um novo em{" "}
            <Link to={c.loginPath} style={{ color: c.linkAccent, textDecoration: "underline" }}>
              {c.loginPath}
            </Link>
            .
          </div>
        ) : (
          <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <Label htmlFor="password" style={{ color: c.text }}>Nova senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
                style={{ background: c.pageBg, border: `1px solid ${c.border}`, color: c.heading, marginTop: 6 }}
              />
            </div>
            <div>
              <Label htmlFor="confirm" style={{ color: c.text }}>Confirmar senha</Label>
              <Input
                id="confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
                style={{ background: c.pageBg, border: `1px solid ${c.border}`, color: c.heading, marginTop: 6 }}
              />
            </div>
            {error && (
              <div className="text-destructive" style={{ fontSize: 13 }}>{error}</div>
            )}
            <Button
              type="submit"
              disabled={loading}
              style={
                brand
                  ? { marginTop: 4, background: brand.accent, color: brand.accentText }
                  : { marginTop: 4 }
              }
            >
              {loading ? "Definindo…" : "Definir senha"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
