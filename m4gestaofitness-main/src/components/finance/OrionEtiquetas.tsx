import { COR_ETIQUETA, type Etiqueta } from "@/lib/finance/ia/etiquetas";

/**
 * A fita de carimbos que abre toda resposta: caixa alta, 8.5px,
 * letter-spacing amplo, ponto colorido de 4px.
 */
export function OrionEtiquetas({ etiquetas }: { etiquetas: Etiqueta[] }) {
  if (!etiquetas.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {etiquetas.map((e) => (
        <span
          key={`${e.texto}-${e.cor}`}
          className="inline-flex items-center gap-1.5 uppercase leading-none text-muted-foreground"
          style={{ fontSize: "8.5px", letterSpacing: "0.14em" }}
        >
          <span
            aria-hidden
            className="rounded-full shrink-0"
            style={{ width: 4, height: 4, backgroundColor: COR_ETIQUETA[e.cor] }}
          />
          {e.texto}
        </span>
      ))}
    </div>
  );
}
