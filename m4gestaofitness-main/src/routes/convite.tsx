import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { aceitarConviteM4, lerConviteM4 } from "@/lib/m4/cadastro.functions";
import { formatarCpf, soDigitos } from "@/lib/m4/cadastro";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import "@/components/marca/entrar.css";

/**
 * O aceite do cadastro da M4 (0187). Público: quem chega aqui ainda não tem conta.
 * Abrir a página não gasta o convite — só o envio do formulário.
 */
export const Route = createFileRoute("/convite")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { t?: string } => ({
    t: typeof s.t === "string" ? s.t : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Seu convite — M4 Gestão Fitness" },
      { name: "description", content: "Confirme seus dados e crie seu acesso à M4." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ConvitePage,
});

type Info = Awaited<ReturnType<typeof lerConviteM4>>;

function ConvitePage() {
  const { t } = useSearch({ from: "/convite" });
  const ler = useServerFn(lerConviteM4);
  const aceitar = useServerFn(aceitarConviteM4);
  const [info, setInfo] = useState<Info | null | "erro">(null);
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!t) return;
    ler({ data: { token: t } }).then(setInfo, () => setInfo("erro"));
  }, [t, ler]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (soDigitos(cpf).length !== 11) return setErro("Digite o CPF completo.");
    if (senha.length < 8) return setErro("A senha precisa de pelo menos 8 caracteres.");
    if (senha !== senha2) return setErro("As duas senhas não são iguais.");
    setEnviando(true);
    try {
      const r = await aceitar({ data: { token: t!, cpf, email, senha } });
      if (!r.ok) {
        setErro(r.motivo);
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: r.email, password: senha });
      if (error) {
        setErro("Seu acesso foi criado. Entre pela tela de login com o e-mail e a senha que você acabou de criar.");
        return;
      }
      // Navegação de documento: a sessão acabou de nascer.
      window.location.assign("/hub");
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err));
    } finally {
      setEnviando(false);
    }
  }

  let miolo: React.ReactNode;
  if (!t) {
    miolo = <Aviso titulo="Nada para aceitar aqui" texto="Esta página só funciona pelo link do convite." />;
  } else if (info === null) {
    miolo = <p className="m4e-sub">Lendo o seu convite…</p>;
  } else if (info === "erro") {
    miolo = <Aviso titulo="Não consegui ler o convite" texto="Pode ser a conexão. Tente de novo em instantes." />;
  } else if (info.estado === "invalido") {
    miolo = <Aviso titulo="Este link não vale mais" texto="Ele já foi usado, foi cancelado ou foi trocado por um mais novo. Peça um convite novo a quem cadastrou você." />;
  } else if (info.estado === "vencido") {
    miolo = <Aviso titulo="Este convite venceu" texto="O link vale por 7 dias. Peça um novo a quem cadastrou você." />;
  } else {
    miolo = (
      <>
        <h1>Olá, {info.primeiroNome}</h1>
        <p className="m4e-sub">
          Você foi cadastrado na {info.empresa} como <strong>{info.cargo}</strong>
          {info.unidades.length ? ` (${info.unidades.join(", ")})` : ""}. Confirme seu CPF e crie seu acesso.
        </p>
        <form onSubmit={enviar}>
          <label className="m4e-campo">
            <span>CPF</span>
            <input inputMode="numeric" autoComplete="off" required value={formatarCpf(cpf)} onChange={(e) => setCpf(soDigitos(e.target.value).slice(0, 11))} placeholder="000.000.000-00" />
          </label>
          <label className="m4e-campo">
            <span>E-mail{info.temEmail ? " (o mesmo do seu cadastro)" : ""}</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="m4e-campo">
            <span>Crie uma senha</span>
            <input type="password" autoComplete="new-password" required minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <label className="m4e-campo">
            <span>Repita a senha</span>
            <input type="password" autoComplete="new-password" required minLength={8} value={senha2} onChange={(e) => setSenha2(e.target.value)} />
          </label>
          {erro && <p className="m4e-nota" role="alert" style={{ color: "var(--destructive, #b3261e)", fontWeight: 600 }}>{erro}</p>}
          <button type="submit" disabled={enviando} className="m4e-botao">
            {enviando ? "Criando seu acesso…" : "Criar meu acesso"}
          </button>
        </form>
        <p className="m4e-nota">Seus dados ficam só com a M4 e com quem contratou você.</p>
      </>
    );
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
        <div className="m4e-caixa">{miolo}</div>
      </main>
    </div>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <>
      <h1>{titulo}</h1>
      <p className="m4e-sub">{texto}</p>
      <Link to="/auth" className="m4e-voltar">Ir para a tela de entrar</Link>
    </>
  );
}
