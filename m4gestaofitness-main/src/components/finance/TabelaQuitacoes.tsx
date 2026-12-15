// Tabela "Ordem de quitação dos contratos".
//
// No celular ela não cabe: são seis colunas com números longos. Em vez de
// espremer (o que colava "CONTRATO" em "TITULAR" e cortava "R$ 418.918,"),
// a tabela ganha largura mínima e ROLA na horizontal, com sombra na borda
// direita avisando que tem mais coisa, e a primeira coluna fixa para não se
// perder de qual contrato é a linha.
import { fmtBRL, MONTHS } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";

export type LinhaQuitacao = {
  id: string;
  label: string;
  titular?: string | null;
  taxa_am: number | null;
  parcela: number;
  saldoHoje: number;
  quitadoYear: number | null;
  quitadoMonth: number | null;
};

const COLS = "grid-cols-[minmax(150px,1.2fr)_minmax(130px,1fr)_90px_130px_140px_120px] gap-x-4";
const PRIMEIRA = "sticky left-0 z-10 pl-4 pr-2";

const mes = (y: number | null, m: number | null) =>
  y === null || m === null ? "—" : `${MONTHS[m]}/${y}`;

export function TabelaQuitacoes({ linhas }: { linhas: LinhaQuitacao[] }) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border">
        <h3 className="font-display text-sm font-semibold">Ordem de quitação dos contratos</h3>
      </div>

      <div className="relative">
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div
              className={cn(
                "grid pr-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border",
                COLS,
              )}
            >
              <div className={cn(PRIMEIRA, "bg-card")}>Contrato</div>
              <div>Titular</div>
              <div className="text-right">Taxa a.m.</div>
              <div className="text-right">Parcela</div>
              <div className="text-right">Saldo hoje</div>
              <div className="text-right">Quitado em</div>
            </div>

            {linhas.map((q) => (
              <div
                key={q.id}
                data-testid="linha-quitacao"
                className={cn("grid pr-4 py-1.5 text-sm border-b border-border/30", COLS)}
              >
                <div className={cn(PRIMEIRA, "bg-card font-medium truncate")}>{q.label}</div>
                <div className="text-muted-foreground truncate">{q.titular}</div>
                <div className="text-right font-mono">
                  {q.taxa_am === null ? "—" : `${q.taxa_am.toFixed(2)}%`}
                </div>
                <div className="text-right font-mono">{fmtBRL(q.parcela)}</div>
                <div className="text-right font-mono text-muted-foreground">
                  {fmtBRL(q.saldoHoje)}
                </div>
                <div className="text-right font-mono text-positive">
                  {mes(q.quitadoYear, q.quitadoMonth)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* sombra: "tem mais conteúdo à direita, arraste" */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent lg:hidden"
        />
      </div>
    </div>
  );
}
