import { fmtBRL } from "@/lib/finance/schema";
import { pctDe } from "@/lib/finance/dre/escada";
import { cn } from "@/lib/utils";

/**
 * Faixa de subtotal da escada («= Receita Líquida», «= EBITDA»…): barra de 4 px em `--primary` à
 * esquerda, nome em display, valor em mono. A cor de marca vai no FUNDO da barra, nunca no texto
 * (design-m4: `--primary` como texto dá 2,76:1).
 */
export function Faixa({ nome, valor, base, sufixo = "da receita líquida", chave, tone, testId }: {
  nome: string;
  valor: number;
  /** quando presente, imprime «% da receita líquida» — ou do `sufixo` que a tela mandar («dos recebimentos», na DFC) */
  base?: number;
  sufixo?: string;
  chave?: boolean;
  tone?: "positive" | "negative";
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cn("relative rounded-xl bg-card overflow-hidden pl-[17px] pr-6 flex items-baseline gap-3", chave ? "py-3.5" : "py-2.5")}
    >
      <span className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: "var(--primary)" }} />
      <span className={cn("font-display tracking-tight", chave ? "font-extrabold text-base" : "font-semibold text-sm")}>{nome}</span>
      {base !== undefined && (
        <span className="text-[11px] text-muted-foreground font-mono tabular-nums">{pctDe(valor, base)} {sufixo}</span>
      )}
      <span
        className={cn(
          "ml-auto font-mono tabular-nums",
          chave ? "text-xl" : "text-sm",
          tone === "positive" ? "text-positive" : tone === "negative" ? "text-destructive" : "text-foreground",
        )}
      >
        {fmtBRL(valor)}
      </span>
    </div>
  );
}

/** A soma atravessada dos serviços contratados de terceiros (PJ) — logo abaixo do EBITDA. */
export function FaixaTerceiros({ n, total, fixos }: { n: number; total: number; fixos: number }) {
  return (
    <div className="rounded-xl bg-card px-4 py-2 flex items-baseline gap-3 text-sm">
      <span className="text-muted-foreground">Serviços contratados de terceiros (PJ)</span>
      <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
        {n} {n === 1 ? "linha" : "linhas"} · {pctDe(total, fixos)} dos fixos
      </span>
      <span className="ml-auto pr-2 font-mono tabular-nums">{fmtBRL(total)}</span>
    </div>
  );
}
