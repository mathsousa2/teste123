import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCareInviteInfo, createCareInviteAccount } from "@/lib/care/invite.functions";
import { acceptCareInvites } from "@/lib/care/access.functions";
import { toast } from "sonner";
import { InviteAccept } from "@/components/app/InviteAccept";
import { MODULES } from "@/lib/modules/registry";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import "@/components/marca/entrar.css";




export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { care_invite?: string } => ({
    care_invite: typeof s.care_invite === "string" ? s.care_invite : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — M4 Gestão Fitness" },
      { name: "description", content: "Acesse a plataforma M4 Gestão Fitness." },
    ],
  }),
  component: AuthPage,
});

function traduzErroAuth(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("weak") || m.includes("easy to guess") || m.includes("pwned") || m.includes("compromised") || m.includes("breach"))
    return "Essa senha é muito comum ou fraca. Escolha uma senha mais forte (misture maiúsculas, minúsculas, números e um símbolo).";
  if (m.includes("already registered") || m.includes("already exists") || m.includes("already been registered") || m.includes("user already"))
    return "Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.";
  if (m.includes("invalid login credentials") || m.includes("invalid credentials"))
    return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed"))
    return "Seu e-mail ainda não foi confirmado.";
  if (m.includes("at least 6") || m.includes("6 characters") || (m.includes("password") && m.includes("short")))
    return "A senha deve ter pelo menos 6 caracteres.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled") || m.includes("sign-ups"))
    return "Os cadastros estão desativados no momento. Fale com o administrador.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("for security purposes") || m.includes("after"))
    return "Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente de novo.";
  if (m.includes("unable to validate email") || m.includes("invalid email") || m.includes("invalid format"))
    return "E-mail inválido. Confira o endereço.";
  if (m.includes("user not found"))
    return "Não encontramos uma conta com esse e-mail.";
  return msg || "Não foi possível concluir. Tente novamente.";
}

function AuthPage() {
  const { care_invite } = useSearch({ from: "/auth" });
  if (care_invite) return <CareInviteAuth inviteId={care_invite} />;
  return <GenericAuth />;
}

function GenericAuth() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/" });
    });
  }, [navigate]);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate({ to: "/" });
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
      // PROVISÓRIO. Esta é a porta genérica: ela não é de módulo nenhum — o título da rota é
      // "Entrar — M4 Gestão Fitness" e é para cá que o "Voltar" das portas de módulo aponta.
      // Ela herda "care" só porque é o que já fazia antes de a senha virar por módulo.
      // Desde o prompt 46 todos os módulos ativos têm porta própria (/contas/login, /care/login,
      // /legal/login), então esta tela não é mais a única entrada de ninguém. Aposentar o login
      // genérico é decisão de produto, não arrumação — enquanto ela existir, o módulo dela é este.
      await sendPasswordReset({ data: { email: email.trim(), moduleKey: "care" } });
      toast.success("Enviamos um e-mail com instruções para recuperar a senha.");
    } catch (err) {
      toast.error(traduzErroAuth(err instanceof Error ? err.message : ""));
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="m4e m4-marca">
      <aside className="m4e-lado">
        <Link to="/" aria-label="M4 Gestão Fitness, voltar para o início">
          <SimboloM4 className="m4e-mini" m="var(--creme)" quatro="var(--verde)" titulo="" />
          <span>M4 Gestão Fitness</span>
        </Link>
        <SimboloM4 className="m4e-simbolo" m="var(--creme)" quatro="var(--verde)" titulo="" />
        <div>
          <h2>Gestão que aprende.</h2>
          <p>Inovação na gestão, solução para o fitness.</p>
        </div>
      </aside>

      <main className="m4e-form">
        <div className="m4e-caixa">
          <h1>Entrar no M4</h1>
          <p className="m4e-sub">Use o e-mail e a senha do seu convite.</p>

          <form onSubmit={handleEmail}>
            <label className="m4e-campo">
              <span>E-mail</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="m4e-campo">
              <span>Senha</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <div className="m4e-linha">
              <button type="button" onClick={handleReset} disabled={resetting} className="m4e-link">
                {resetting ? "Enviando…" : "Esqueci a senha"}
              </button>
            </div>
            <button type="submit" disabled={loading} className="m4e-botao">
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </form>

          <p className="m4e-nota">O acesso ao M4 é somente por convite. Fale com seu gestor.</p>
          <Link to="/" className="m4e-voltar">
            Voltar para o início
          </Link>
        </div>
        {/* Só no celular: lá a metade marinho com o discurso some (11/11). */}
        <p className="m4e-assinatura-celular">
          <strong>Gestão que aprende.</strong>
          Inovação na gestão, solução para o fitness.
        </p>
      </main>
    </div>
  );
}

function CareInviteAuth({ inviteId }: { inviteId: string }) {
  const { data: info, isLoading } = useQuery({
    queryKey: ["care-invite", inviteId],
    queryFn: () => getCareInviteInfo({ data: { invite_id: inviteId } }),
    staleTime: 60_000,
  });

  async function entrar() {
    await acceptCareInvites().catch(() => ({ accepted: 0 }));
    try { localStorage.removeItem("m4care_pending_invite"); } catch { /* ignora */ }
    // Navegação de DOCUMENTO. Esta função é chamada também logo depois de criar
    // conta e de fazer login — nesses dois casos a sessão nasceu no mesmo clique.
    window.location.assign(MODULES.care.home ?? "/zelo");
  }

  const valido = !!info && info.valid;
  const email = valido ? (info as { email: string }).email : "";

  return (
    <InviteAccept
      moduleKey="care"
      info={
        isLoading
          ? undefined
          : !valido
            ? null
            : {
                email,
                display_name: (info as { display_name: string }).display_name,
                inviter_name: (info as { inviter_name?: string | null }).inviter_name ?? null,
                roleLabel: (info as { roleLabel: string }).roleLabel,
                chips: (info as { isGG: boolean }).isGG
                  ? ["Todas as unidades"]
                  : (info as { unit_names: string[] }).unit_names,
              }
      }
      accountExists={!!(info as { account_exists?: boolean } | undefined)?.account_exists}
      onEnter={entrar}
      onCreateAccount={async (password) => {
        const res = await createCareInviteAccount({ data: { invite_id: inviteId, password } });
        if (res.already_exists) {
          toast.info("Este e-mail já tem conta. Entre com sua senha.");
          return;
        }
        // Conta nasce confirmada (email_confirm: true) — login direto funciona.
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await entrar();
      }}
      onLogin={async (password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await entrar();
      }}
      onReset={async () => {
        const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
        await sendPasswordReset({ data: { email, moduleKey: "care" } });
      }}
    />
  );
}
