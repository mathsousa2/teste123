import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MODULES, type ModuleKey } from "@/lib/modules/registry";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";

/**
 * Tela de aceite de convite COMPARTILHADA entre os módulos.
 * Marca, cores e textos saem da ficha do módulo (`registry.ts`); o que muda
 * por módulo no fluxo entra por callback.
 *
 * O caso central: quem clica no link do convite chega COM SESSÃO (o
 * `generateLink type:"invite"` já cria a conta) e SEM SENHA. Se a tela não
 * pedir uma senha aqui, a pessoa nunca consegue entrar na segunda vez.
 */

export interface InviteInfo {
  email: string;
  display_name: string;
  inviter_name?: string | null;
  roleLabel: string;
  /** Unidades visíveis (ou ["Todas as unidades"]). */
  chips: string[];
}

export interface InviteAcceptProps {
  moduleKey: ModuleKey;
  /** undefined = carregando; null = link inválido/expirado. */
  info: InviteInfo | null | undefined;
  /** A conta já existe (usado quando NÃO há sessão). */
  accountExists?: boolean;
  /** Aceita os vínculos pendentes e leva a pessoa para dentro do módulo. */
  onEnter: () => Promise<void>;
  /** Sem sessão + sem conta (fluxo do Care): cria a conta com essa senha. */
  onCreateAccount?: (password: string) => Promise<void>;
  /** Sem sessão + conta existente (fluxo do Care): entra com a senha atual. */
  onLogin?: (password: string) => Promise<void>;
  /** Envia e-mail de recuperação de senha. */
  onReset: () => Promise<void>;
}

export function InviteAccept(props: InviteAcceptProps) {
  const qc = useQueryClient();
  const mod = MODULES[props.moduleKey];
  const b = mod.brand!;
  const { info } = props;

  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [temSenha, setTemSenha] = useState<boolean | null>(null);
  const [erroVerificacao, setErroVerificacao] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      setErroVerificacao(false);
      const { data } = await supabase.auth.getUser();
      if (!vivo) return;
      setHasSession(!!data.user);
      if (!data.user) { setTemSenha(false); return; }
      // Falha FECHANDO: sem resposta, não adivinha — mostra erro e trava.
      const { verificarSenha } = await import("@/lib/auth/guardSenha");
      const r = await verificarSenha(async () => {
        const { meuAcesso } = await import("@/lib/shared/acesso.functions");
        return await meuAcesso();
      });
      if (!vivo) return;
      if (r.estado === "erro") { setTemSenha(null); setErroVerificacao(true); return; }
      setTemSenha(r.temSenha);
    })();
    return () => { vivo = false; };
  }, [tentativa]);

  const carregando = info === undefined || hasSession === null || temSenha === null;

  async function comErro(fn: () => Promise<void>, setBusy: (v: boolean) => void) {
    setBusy(true);
    try { await fn(); }
    catch (err) { toast.error(traduzErro(err instanceof Error ? err.message : "")); }
    finally { setBusy(false); }
  }

  function handleReset() {
    return comErro(async () => {
      await props.onReset();
      toast.success("Enviamos um e-mail com instruções para recuperar a senha.");
    }, setResetting);
  }

  function handleCriarSenha(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { toast.error("A senha deve ter pelo menos 6 caracteres."); return; }
    if (password !== password2) { toast.error("As senhas não são iguais."); return; }
    return comErro(async () => {
      const { error } = await supabase.auth.updateUser({
        password,
        data: { senha_definida: true },
      });
      if (error) throw error;
      // Senha criada: a identidade em cache (temSenha) está obsoleta.
      invalidarIdentidade(qc);
      await props.onEnter();
    }, setLoading);
  }

  function handleEntrar() {
    return comErro(() => props.onEnter(), setLoading);
  }

  function handleCriarConta(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { toast.error("A senha deve ter pelo menos 6 caracteres."); return; }
    return comErro(() => props.onCreateAccount!(password), setLoading);
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    return comErro(() => props.onLogin!(password), setLoading);
  }

  const chipNeutral: React.CSSProperties = {
    display: "inline-block", padding: "4px 10px", borderRadius: 999,
    background: b.chipBg, color: b.chipText, fontSize: 12, marginRight: 6, marginTop: 4,
  };
  const chipAccent: React.CSSProperties = {
    display: "inline-block", padding: "4px 10px", borderRadius: 999,
    background: b.accent, color: b.accentText, fontSize: 12, fontWeight: 600, marginRight: 6, marginTop: 4,
  };
  const inputStyle: React.CSSProperties = {
    background: b.inputBg, border: `1px solid ${b.inputBorder}`, color: b.heading,
  };
  const noteStyle: React.CSSProperties = {
    background: b.noteBg, border: `1px solid ${b.noteBorder}`,
    fontSize: 12.5, lineHeight: 1.5, color: b.text,
  };
  const btnStyle: React.CSSProperties = { background: b.accent, color: b.accentText };

  if (erroVerificacao) {
    return (
      <Shell moduleKey={props.moduleKey}>
        <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: b.heading }}>
          Não consegui verificar seu acesso agora
        </h1>
        <p style={{ fontSize: 14, color: b.muted, lineHeight: 1.5, marginBottom: 14 }}>
          Tente de novo em alguns instantes.
        </p>
        <button
          onClick={() => { setErroVerificacao(false); setTentativa((n) => n + 1); }}
          className="w-full py-2.5 rounded-md text-sm font-semibold"
          style={btnStyle}
        >
          Tentar de novo
        </button>
      </Shell>
    );
  }

  if (carregando) {
    return <Shell moduleKey={props.moduleKey}><div style={{ color: b.muted, fontSize: 13 }}>Carregando convite…</div></Shell>;
  }

  // Link inválido, expirado ou já usado: nunca despejar no formulário de login.
  if (!info) {
    return (
      <Shell moduleKey={props.moduleKey}>
        <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: b.heading }}>
          Este link não vale mais
        </h1>
        <p style={{ fontSize: 14, color: b.muted, lineHeight: 1.5, marginBottom: 14 }}>
          Links de convite valem por pouco tempo e só podem ser usados uma vez. Peça um novo
          link a quem administra o {mod.name} — ou, se você já criou sua senha, recupere o acesso.
        </p>
        <button
          onClick={handleReset}
          disabled={resetting}
          className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60"
          style={btnStyle}
        >
          {resetting ? "Enviando…" : "Recuperar minha senha"}
        </button>
      </Shell>
    );
  }

  const precisaSenha = hasSession && !temSenha;

  return (
    <Shell moduleKey={props.moduleKey}>
      <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6, color: b.heading }}>
        {hasSession && temSenha ? `Olá de novo, ${info.display_name}!` : `Bem-vindo, ${info.display_name}!`}
      </h1>
      <p style={{ fontSize: 14, color: b.muted, lineHeight: 1.5, marginBottom: 12 }}>
        {info.inviter_name
          ? <>Você foi convidado por <strong style={{ color: b.chipText }}>{info.inviter_name}</strong> para entrar no {mod.name}.</>
          : <>Você foi convidado para entrar no {mod.name}.</>}
      </p>
      <div style={{ marginBottom: 20 }}>
        {info.roleLabel ? <span style={chipAccent}>{info.roleLabel}</span> : null}
        {info.chips.map((n) => <span key={n} style={chipNeutral}>{n}</span>)}
      </div>

      {precisaSenha ? (
        <>
          <div className="rounded-lg p-3 mb-4" style={noteStyle}>
            Falta só criar a sua senha — é com ela que você entra da próxima vez.
          </div>
          <form onSubmit={handleCriarSenha} className="space-y-3">
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>Nova senha</label>
              <input
                type="password" required minLength={6} autoComplete="new-password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>Repita a senha</label>
              <input
                type="password" required minLength={6} autoComplete="new-password"
                value={password2} onChange={(e) => setPassword2(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none"
                style={inputStyle}
              />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60" style={btnStyle}>
              {loading ? "..." : "Criar meu acesso"}
            </button>
          </form>
          <p style={{ fontSize: 11, color: b.muted, marginTop: 14, textAlign: "center" }}>
            Ao criar, você entra direto no {mod.name}.
          </p>
        </>
      ) : hasSession ? (
        <>
          <div className="rounded-lg p-3 mb-4" style={noteStyle}>
            Você já tem uma conta no M4. Vamos só{" "}
            <strong style={{ color: b.heading, fontWeight: 600 }}>adicionar o {mod.short} ao seu acesso</strong>
            {" "}— nada de senha nova, você entra com o login de sempre.
          </div>
          <button onClick={handleEntrar} disabled={loading}
            className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60" style={btnStyle}>
            {loading ? "..." : `Entrar no ${mod.name}`}
          </button>
        </>
      ) : props.accountExists && props.onLogin ? (
        <>
          <div className="rounded-lg p-3 mb-4" style={noteStyle}>
            Este e-mail <strong style={{ color: b.heading }}>já tem conta no M4</strong>. Entre com sua senha
            atual — vamos adicionar o {mod.short} ao seu acesso.
          </div>
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>E-mail</label>
              <input type="email" value={info.email} readOnly
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none opacity-70" style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>Senha</label>
              <input type="password" required autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none" style={inputStyle} />
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={handleReset} disabled={resetting}
                className="text-xs underline underline-offset-2" style={{ color: b.muted }}>
                {resetting ? "Enviando…" : "Esqueci a senha"}
              </button>
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60" style={btnStyle}>
              {loading ? "..." : "Entrar"}
            </button>
          </form>
        </>
      ) : props.onCreateAccount ? (
        <>
          <form onSubmit={handleCriarConta} className="space-y-3">
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>E-mail</label>
              <input type="email" value={info.email} readOnly
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none opacity-70" style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: b.muted }}>Crie sua senha</label>
              <input type="password" required minLength={6} autoComplete="new-password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-md text-sm outline-none" style={inputStyle} />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60" style={btnStyle}>
              {loading ? "..." : "Criar meu acesso"}
            </button>
          </form>
          <p style={{ fontSize: 11, color: b.muted, marginTop: 14, textAlign: "center" }}>
            Ao criar, você entra direto no {mod.name}.
          </p>
        </>
      ) : (
        <>
          <div className="rounded-lg p-3 mb-4" style={noteStyle}>
            Abra este convite pelo link que você recebeu por e-mail. Se ele já expirou, peça um
            novo a quem administra o {mod.name}.
          </div>
          <button onClick={handleReset} disabled={resetting}
            className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60" style={btnStyle}>
            {resetting ? "Enviando…" : "Recuperar minha senha"}
          </button>
        </>
      )}
    </Shell>
  );
}

/** Moldura da tela, na identidade do módulo. */
export function Shell({ moduleKey, children }: { moduleKey: ModuleKey; children: React.ReactNode }) {
  const mod = MODULES[moduleKey];
  const b = mod.brand!;
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: b.pageBg, color: b.heading }}>
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-6 justify-center">
          <ModuleIcon module={mod} size={44} />
          <div className="leading-tight">
            <ModuleWordmark module={mod} className="font-display text-[17px] font-semibold" />
            <div style={{ fontSize: 11, color: b.muted, letterSpacing: ".4px", marginTop: 2 }}>
              {mod.subtitle.charAt(0) + mod.subtitle.slice(1).toLowerCase()}
            </div>
          </div>
        </div>
        <div className="rounded-2xl p-6" style={{ background: b.panelBg, border: `1px solid ${b.border}` }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function traduzErro(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("weak") || m.includes("easy to guess") || m.includes("pwned") || m.includes("compromised") || m.includes("breach"))
    return "Essa senha é muito comum ou fraca. Escolha uma senha mais forte (misture maiúsculas, minúsculas, números e um símbolo).";
  if (m.includes("already registered") || m.includes("already exists") || m.includes("already been registered") || m.includes("user already"))
    return "Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.";
  if (m.includes("invalid login credentials") || m.includes("invalid credentials"))
    return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Seu e-mail ainda não foi confirmado.";
  if (m.includes("at least 6") || m.includes("6 characters") || (m.includes("password") && m.includes("short")))
    return "A senha deve ter pelo menos 6 caracteres.";
  if (m.includes("same password") || m.includes("should be different"))
    return "Escolha uma senha diferente da anterior.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("for security purposes"))
    return "Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente de novo.";
  if (m.includes("unable to validate email") || m.includes("invalid email") || m.includes("invalid format"))
    return "E-mail inválido. Confira o endereço.";
  if (m.includes("user not found")) return "Não encontramos uma conta com esse e-mail.";
  return msg || "Não foi possível concluir. Tente novamente.";
}
