import { ModuleIcon } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";
import { cn } from "@/lib/utils";

/**
 * O ícone do M4 Acordo. Era a balança (lucide) num quadrado azul; desde o
 * rebranding interno (08/12/2026) é o ícone do kit final — o símbolo da
 * submarca sobre o quadrado escuro da paleta do Acordo (ver ModuleMark).
 */
export function LegalMark({
  size = 22,
  className,
  discreta = false,
}: {
  size?: number;
  className?: string;
  /** Cinza discreto: sem contrato guardado ou cadeia arquivada. */
  discreta?: boolean;
}) {
  return (
    <span className={cn("inline-flex shrink-0", className)} aria-hidden>
      <ModuleIcon module={MODULES.legal} size={size} discreta={discreta} />
    </span>
  );
}

/** Selo textual "M4 Acordo": creme sobre o tom escuro do Acordo (no azul vivo
 *  do ícone o creme não passa de 4,5:1 em 10 px). */
export function LegalSelo({ className }: { className?: string }) {
  const c = MODULES.legal.cores;
  return (
    <span
      className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", className)}
      style={{ background: c.tinta, color: "#F4F1EA" }}
    >
      M4 Acordo
    </span>
  );
}
