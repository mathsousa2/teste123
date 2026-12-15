import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

/**
 * Cabeçalho de marca das telas cheias do M4 Zelo (escolha de unidade,
 * telefone, área): o ícone do módulo do kit, «M4 Zelo» e «MANUTENÇÃO».
 * Rebranding interno (08/12/2026): substitui o /icons/care.svg com o «M4 Care»
 * em âmbar escrito à mão em cada tela.
 */
export function ZeloCabecalho({ size = 38 }: { size?: number }) {
  return (
    <>
      <ModuleIcon module={MODULES.care} size={size} />
      <ModuleWordmark
        module={MODULES.care}
        className="font-display text-[19px] font-extrabold leading-none tracking-tight"
      />
      <div className="text-[9px] font-semibold tracking-[0.22em] text-muted-foreground">
        MANUTENÇÃO
      </div>
    </>
  );
}
