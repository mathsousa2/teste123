import { Search, X } from "lucide-react";

/**
 * Busca da TELA do pátio: serve só para achar uma máquina na lista.
 * Não recorta o pátio — não mexe nos números do topo nem na exportação.
 */
export function CampoBuscaPatio({
  valor,
  onValor,
  className = "",
  grande = false,
}: {
  valor: string;
  onValor: (v: string) => void;
  className?: string;
  /** versão larga, logo acima da lista (01/12, opção A do Gustavo) */
  grande?: boolean;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground ${grande ? "left-4 size-5" : "left-2.5 size-4"}`}
      />
      <input
        type="search"
        value={valor}
        onChange={(e) => onValor(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onValor("");
          }
        }}
        placeholder={grande ? "Buscar máquina, marca ou código neste pátio…" : "Buscar no pátio…"}
        aria-label="Buscar máquina no pátio"
        className={`w-full bg-card font-medium outline-none placeholder:text-muted-foreground focus:border-primary [&::-webkit-search-cancel-button]:hidden ${
          grande
            ? "h-12 rounded-xl border-2 border-border pl-12 pr-10 text-[14px]"
            : "rounded-lg border border-border pl-8 pr-8 py-1.5 text-[12px]"
        }`}
      />
      {valor.length > 0 && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => onValor("")}
          className={`absolute top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground ${grande ? "right-3" : "right-1.5"}`}
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
