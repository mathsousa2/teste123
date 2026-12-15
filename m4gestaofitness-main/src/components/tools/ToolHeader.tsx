import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import { useAplicarAparencia } from "@/components/marca/Aparencia";
import "@/components/marca/area.css";

/**
 * Cabeçalho comum das telas do M4 Ferramentas — identidade M4 (11/11/2026):
 * topo marinho com o símbolo, o nome da ferramenta e a volta. `children`
 * entra embaixo (as abas da BTS). A página que o usa põe `m4-marca m4-tema`
 * na raiz, para os tokens claros/escuros valerem no conteúdo.
 */
export function ToolHeader({
  toolName,
  backTo,
  backLabel = "Voltar ao hub",
  right,
  children,
}: {
  toolName: string;
  backTo: string;
  backLabel?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  useAplicarAparencia();
  return (
    <header className="m4a-topo px-5 sm:px-8 pt-[calc(1rem+env(safe-area-inset-top))] pb-4">
      <div className="mx-auto max-w-[1000px] flex items-center justify-between gap-4">
        <Link
          to="/hub"
          className="min-w-0 flex items-center gap-3 no-underline"
          aria-label="Hub do M4"
        >
          <SimboloM4
            className="h-8 w-auto shrink-0"
            m="var(--creme)"
            quatro="var(--verde)"
            titulo=""
          />
          <span className="min-w-0">
            <span className="block font-display font-bold text-[15px] tracking-tight text-[var(--creme)]">
              M4 Ferramentas
            </span>
            <span className="block text-[13px] text-[var(--linha-clara)] truncate">{toolName}</span>
          </span>
        </Link>
        <div className="shrink-0 flex items-center gap-2">
          {right}
          <Link to={backTo} className="m4a-voltar">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">{backLabel}</span>
          </Link>
        </div>
      </div>
      {children ? <div className="mx-auto max-w-[1000px] mt-4">{children}</div> : null}
    </header>
  );
}
