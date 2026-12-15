import { useEffect, useState } from "react";
import { lerErroDeLink, type AuthLinkError } from "@/lib/auth/linkError";

/**
 * Aparece SÓ quando o retorno do Supabase traz erro de link (expirado, já
 * usado, inválido). Fica por cima de qualquer splash, para que a falha nunca
 * mais vire carregamento infinito. O caminho feliz não passa por aqui.
 */
export function AuthLinkErrorScreen() {
  const [erro, setErro] = useState<AuthLinkError | null>(null);

  useEffect(() => {
    setErro(lerErroDeLink());
  }, []);

  if (!erro) return null;

  const care = typeof window !== "undefined" && window.location.pathname.startsWith("/zelo");
  const login = care ? "/zelo/login" : "/contas/login";

  return (
    <div
      role="alertdialog"
      aria-label={erro.titulo}
      className="bg-background text-foreground"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div style={{ maxWidth: 380, width: "100%" }}>
        <div
          className="text-primary"
          style={{
            fontSize: 11,
            letterSpacing: ".28em",
            textTransform: "uppercase",
            fontWeight: 700,
            marginBottom: 10,
          }}
        >
          Acesso
        </div>
        <h1 className="font-display text-foreground" style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
          {erro.titulo}
        </h1>
        <p className="text-muted-foreground" style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 20 }}>
          {erro.texto}
        </p>
        <a
          href={login}
          className="bg-primary text-primary-foreground"
          style={{
            display: "block",
            textAlign: "center",
            padding: "10px 14px",
            borderRadius: 8,
            fontSize: 14,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Ir para o login
        </a>
        <button
          onClick={() => setErro(null)}
          className="border border-border bg-transparent text-muted-foreground hover:bg-muted"
          style={{
            width: "100%",
            marginTop: 10,
            padding: "10px 14px",
            borderRadius: 8,
            fontSize: 13,
          }}
        >
          Continuar mesmo assim
        </button>
        <p className="text-muted-foreground" style={{ fontSize: 12, marginTop: 14, lineHeight: 1.5 }}>
          Ainda não tem senha? Peça um convite novo a quem administra o acesso — o link
          anterior não pode ser reaproveitado.
        </p>
      </div>
    </div>
  );
}
