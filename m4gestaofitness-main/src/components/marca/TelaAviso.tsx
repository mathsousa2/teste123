import type { ReactNode } from "react";
import { SimboloM4 } from "./MarcaM4";
import "./marca.css";

/**
 * Telas de aviso do M4 (página não encontrada, página que não carregou) na
 * identidade nova — 12/11/2026, pedido do Gustavo. Mesmo marinho da tela de
 * carregamento, para a falha não parecer outro site. Texto em português.
 */
export function TelaAviso({
  destaque,
  titulo,
  texto,
  children,
}: {
  destaque?: string;
  titulo: string;
  texto: string;
  children: ReactNode;
}) {
  return (
    <div
      className="m4-marca"
      style={{
        minHeight: "100vh",
        background: "#0F2E3D",
        color: "#F4F1EA",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div style={{ maxWidth: "30rem", textAlign: "center" }}>
        <div style={{ width: 56, margin: "0 auto 1.75rem" }}>
          <SimboloM4 m="#F4F1EA" quatro="#90D67C" titulo="M4 Gestão Fitness" />
        </div>
        {destaque && (
          <div
            style={{
              fontFamily: "var(--f-titulo)",
              fontWeight: 700,
              fontSize: "4.5rem",
              lineHeight: 1,
              letterSpacing: "-0.04em",
              color: "#90D67C",
              marginBottom: "0.75rem",
            }}
          >
            {destaque}
          </div>
        )}
        <h1
          style={{
            fontFamily: "var(--f-titulo)",
            fontWeight: 700,
            fontSize: "1.5rem",
            letterSpacing: "-0.02em",
            margin: 0,
          }}
        >
          {titulo}
        </h1>
        <p style={{ margin: "0.6rem 0 1.75rem", color: "#C7D3D6", lineHeight: 1.5 }}>{texto}</p>
        <div style={{ display: "flex", gap: "0.6rem", justifyContent: "center", flexWrap: "wrap" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

const base = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0.7rem 1.15rem",
  borderRadius: "0.75rem 0 0.45rem 0.45rem",
  fontFamily: "var(--f-titulo)",
  fontWeight: 600,
  fontSize: "0.95rem",
  textDecoration: "none",
  cursor: "pointer",
  border: "0",
} as const;

/** Botão principal (verde M4, texto marinho — 9,6:1). */
export const botaoPrincipal = { ...base, background: "#90D67C", color: "#0F2E3D" } as const;
/** Botão secundário (contorno creme). */
export const botaoSecundario = {
  ...base,
  background: "transparent",
  color: "#F4F1EA",
  boxShadow: "inset 0 0 0 1.5px rgba(244,241,234,0.45)",
} as const;
