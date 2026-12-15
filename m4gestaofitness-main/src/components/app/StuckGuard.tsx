import { useEffect, useState } from "react";

/**
 * Rede de segurança: se a tela de carregamento continuar de pé passados
 * 10s (demora) e 30s (falha), a pessoa recebe explicação e saída.
 * Usado pelos splashes do Finance e do Care.
 */
export function useDemora(ativo: boolean) {
  const [fase, setFase] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    if (!ativo) {
      setFase(0);
      return;
    }
    const a = window.setTimeout(() => setFase(1), 10_000);
    const b = window.setTimeout(() => setFase(2), 30_000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [ativo]);
  return fase;
}

/**
 * Cartão próprio (bg-card): aparece por cima de splashes de fundos diferentes,
 * então não depende do fundo de baixo para ser legível, no claro e no escuro.
 * O botão vai na cor do módulo (`--primary`).
 */
export function DemoraAviso({ fase }: { fase: 1 | 2 }) {
  const login =
    typeof window !== "undefined" && window.location.pathname.startsWith("/zelo")
      ? "/zelo/login"
      : "/contas/login";

  return (
    <div
      className="rounded-xl border border-border bg-card text-card-foreground"
      style={{ maxWidth: 320, width: "100%", textAlign: "center", pointerEvents: "auto", padding: 14 }}
    >
      <div className="text-foreground" style={{ fontSize: 13, lineHeight: 1.5 }}>
        {fase === 1
          ? "Está demorando mais que o normal."
          : "Alguma coisa não foi bem ao abrir o app."}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          onClick={() => window.location.reload()}
          className="border border-border bg-transparent text-foreground hover:bg-muted"
          style={{
            flex: 1,
            padding: "9px 12px",
            borderRadius: 8,
            fontSize: 13,
          }}
        >
          Recarregar
        </button>
        <a
          href={login}
          className="bg-primary text-primary-foreground"
          style={{
            flex: 1,
            padding: "9px 12px",
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Ir para o login
        </a>
      </div>
    </div>
  );
}
