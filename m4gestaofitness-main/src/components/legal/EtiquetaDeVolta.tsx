import type { ReactNode } from "react";

/**
 * Etiqueta de volta na linha do título (DS-23, 14/12): a categoria-mãe, clicável, antes do título — no lugar da
 * trilha «Rio das Pedras › Imóvel», que repetia a unidade (já está na frase do topo) e empurrava título e botões.
 */
export function EtiquetaDeVolta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#c9dcef] bg-white py-1.5 pl-2 pr-4 text-[14px] font-semibold text-[#2878c0] [&>a]:inline-flex [&>a]:items-center [&>a]:gap-1 hover:bg-[#f3f8fd]"
      title={`Voltar para ${rotulo}`}
    >
      {children}
    </span>
  );
}
