// Marca do M4 Contas. Desde o rebranding interno (08/12/2026) é o ícone do kit
// (símbolo da submarca sobre o quadrado escuro da paleta) — ver ModuleMark.
// `color` e `bg` ficam na assinatura por compatibilidade e são ignorados: a cor
// do módulo vem do registry, nunca do chamador.
import { ModuleIcon } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

export function FinanceMark({
  size = 40,
  className,
}: {
  size?: number;
  color?: string;
  bg?: string;
  className?: string;
  title?: string;
}) {
  return (
    <span className={className} style={{ display: "inline-flex" }}>
      <ModuleIcon module={MODULES.finance} size={size} />
    </span>
  );
}
