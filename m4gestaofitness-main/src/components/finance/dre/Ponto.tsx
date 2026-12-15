import type { EstadoDaLinha } from "@/lib/finance/dre/estadoDaLinha";
import { cn } from "@/lib/utils";

/**
 * A bolinha de 7 px que só aparece onde falta resposta: `--warning` em branco (11,36:1 sobre
 * `--card`), `--muted-foreground` no «não tem» (5,64:1). Linha com valor recebe um espaçador do
 * mesmo tamanho, para os nomes alinharem.
 *
 * O mockup trazia `bg-accent` para o «não tem» — medido em 15/09/2026: `#2a2d34` sobre `#141518`
 * dá 1,32:1, invisível, o mesmo número que reprova a borda como marca de estado (design-m4).
 */
export function Ponto({ estado }: { estado: EstadoDaLinha }) {
  if (estado === "valor") return <span aria-hidden className="inline-block shrink-0" style={{ width: 7, height: 7 }} />;
  return (
    <span
      aria-hidden
      data-estado={estado}
      className={cn("inline-block rounded-full shrink-0", estado === "em_branco" ? "bg-warning" : "bg-muted-foreground")}
      style={{ width: 7, height: 7 }}
    />
  );
}
