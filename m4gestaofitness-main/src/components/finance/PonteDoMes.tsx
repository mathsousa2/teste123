import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { fmtBRL } from "@/lib/finance/schema";
import { fmtDataBR } from "@/lib/integrations/banco";
import type { LinhaDoExtrato } from "@/lib/finance/retratoDoMes.functions";
import { cn } from "@/lib/utils";

/**
 * UMA LINHA DA PONTE, E ELA ABRE.
 *
 * 🔴 É O QUE SEPARA UM NÚMERO DE UM NÚMERO CONFERÍVEL, e faltava em tudo que eu
 * tinha construído. O Gustavo apontou: «e a descrição dos valores abaixo / ao
 * clicar?» — a tela que ele aprovou tinha cada valor abrindo para mostrar de
 * onde vem, e a minha mostrava o número e parava.
 *
 * ⭐ E não é enfeite: esta sessão mediu que o TOTAL é imune a erro de
 * classificação e a DECOMPOSIÇÃO não é. Abrir uma linha da decomposição é a
 * única forma de a pessoa julgar se aquele pedaço merece confiança.
 */
export function LinhaDaPonte({
  rotulo, valor, detalhe, forte, dentro, nivel = 1, reparticao,
}: {
  rotulo: string;
  valor: number;
  /** Os lançamentos que compõem este valor. Sem eles a linha não abre. */
  detalhe?: readonly LinhaDoExtrato[];
  forte?: boolean;
  dentro?: boolean;
  nivel?: number;
  /**
   * 🔴 REPARTIÇÃO, NÃO MOVIMENTO — juros e amortização são partes de uma
   * parcela que já apareceu acima. Pintá-las de verde com «+», como o andaime
   * fazia, faz a amortização parecer dinheiro entrando; somá-las ao resto
   * contaria a parcela duas vezes. Saem em cinza, sem sinal.
   */
  reparticao?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const tem = !!detalhe?.length;
  return (
    <>
      <div
        role={tem ? "button" : undefined}
        tabIndex={tem ? 0 : undefined}
        aria-expanded={tem ? aberto : undefined}
        onClick={tem ? () => setAberto((v) => !v) : undefined}
        onKeyDown={
          tem
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setAberto((v) => !v);
                }
              }
            : undefined
        }
        className={cn(
          "flex items-baseline justify-between gap-3 py-1 text-[13px]",
          tem && "-mx-1 cursor-pointer rounded px-1 hover:bg-muted/40",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          forte && "font-semibold",
        )}
        style={{ paddingLeft: dentro ? nivel * 14 : undefined }}
      >
        <span className={cn("flex min-w-0 items-center gap-1", !forte && "text-muted-foreground")}>
          {tem && (
            <ChevronRight
              className={cn(
                "size-3 shrink-0 transition-transform motion-reduce:transition-none",
                aberto && "rotate-90",
              )}
            />
          )}
          <span className="min-w-0 truncate">{rotulo}</span>
          {tem && !aberto && <span className="text-[11px] opacity-60">({detalhe!.length})</span>}
        </span>
        <span
          className={cn(
            "shrink-0 font-mono tabular-nums",
            reparticao
              ? "text-muted-foreground"
              : valor >= 0
                ? "text-positive"
                : "text-[color:var(--negative)]",
          )}
        >
          {reparticao ? "" : valor > 0 ? "+" : valor < 0 ? "−" : ""}
          {fmtBRL(Math.abs(valor))}
        </span>
      </div>

      {aberto && tem && (
        <div className="mb-1 ml-5 max-h-64 overflow-y-auto rounded-md border border-border/50 bg-muted/20 px-2 py-1">
          {detalhe!.map((l, i) => (
            <div
              key={`${l.data}-${i}`}
              className="flex items-baseline justify-between gap-3 py-0.5 text-[11px]"
            >
              <span className="min-w-0 truncate text-muted-foreground">
                <span className="tabular-nums">{fmtDataBR(l.data)}</span> · {l.historico}
                {l.complemento ? <span className="opacity-70"> · {l.complemento}</span> : null}
              </span>
              <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                {fmtBRL(l.valor)}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Os recortes que a ponte usa. Um lugar só, para as duas telas. */
export function recortes(linhas: readonly LinhaDoExtrato[]) {
  const semBolso = linhas.filter((l) => l.balde !== "bolso");
  return {
    entrouTudo: semBolso.filter((l) => l.entrou),
    saiuTudo: semBolso.filter((l) => !l.entrou),
    opEntrou: linhas.filter((l) => l.entrou && l.balde === "operacao"),
    opSaiu: linhas.filter((l) => !l.entrou && l.balde === "operacao"),
    grupoEntrou: linhas.filter((l) => l.entrou && l.balde === "grupo"),
    grupoSaiu: linhas.filter((l) => !l.entrou && l.balde === "grupo"),
    financiamento: linhas.filter((l) => !l.entrou && l.balde === "financiamento"),
    bolso: linhas.filter((l) => l.balde === "bolso"),
  };
}
