import { Link } from "@tanstack/react-router";
import { MODULES, type ModuleKey } from "@/lib/modules/registry";
import { ModuleIcon } from "@/components/app/ModuleMark";

/**
 * A tela de quem entra num módulo sem crachá. Genérica e movida pela ficha:
 * ícone, nome, cor e destino saem de `MODULES[moduleKey]` e de `brand` —
 * nenhuma cor escrita à mão, nenhum nome de módulo cravado.
 *
 * Por que em `components/app/`: peça igual para todos, parametrizada pela
 * ficha, fica no shell (mesmo caso do `ResetPasswordForm`). Peça que é arte
 * própria do módulo (como o `LegalSplash`) mora na pasta do módulo.
 *
 * Isto NÃO é erro nem alerta — é ausência de permissão. Nada de âmbar,
 * nada de vermelho. A defesa do dado é a RLS; esta tela só explica.
 */
export function SemPapelModulo({ moduleKey }: { moduleKey: ModuleKey }) {
  const mod = MODULES[moduleKey];
  const brand = mod.brand;

  return (
    <div
      style={{
        minHeight: "70vh",
        color: brand?.text ?? undefined,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 16px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <ModuleIcon module={mod} size={44} />
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 440,
          background: brand?.panelBg ?? undefined,
          border: `1px solid ${brand?.border ?? "transparent"}`,
          borderRadius: 12,
          padding: 28,
          textAlign: "center",
        }}
      >
        <h1 className="font-display" style={{ fontSize: 20, fontWeight: 700, color: brand?.heading ?? undefined, marginBottom: 10 }}>
          Você ainda não tem acesso ao {mod.name}
        </h1>
        <p style={{ fontSize: 14, color: brand?.muted ?? undefined, marginBottom: 24, lineHeight: 1.6 }}>
          O acesso ao {mod.name} é por convite. Quem administra os contratos
          pode enviar um para o seu e-mail.
        </p>
        <Link
          to="/hub"
          style={{
            display: "inline-block",
            background: brand?.accent ?? undefined,
            color: brand?.accentText ?? undefined,
            borderRadius: 8,
            padding: "10px 22px",
            fontSize: 14,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Voltar ao hub
        </Link>
      </div>
    </div>
  );
}
