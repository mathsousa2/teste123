// Bloco "Plano de quitação" — o plano vigente da unidade, em uma frase, com o
// resultado esperado. Visível para todos que acessam a tela de dívida.
//
// O cálculo mora em `usePlanoVigenteResumo` porque a faixa "Já pago / Falta
// pagar / Total do compromisso" usa exatamente os mesmos números.
import { descreverOrcamento } from "@/lib/finance/planoOrcamento";
import { fraseReinvestimentoCenario, type OrdemAtaque } from "@/lib/finance/amortizacaoSim";
import { ORDEM_LABEL_SIM } from "@/components/finance/SimuladorAmortizacao";
import { usePlanoVigenteResumo, listaDoPlano } from "@/components/finance/usePlanoVigenteResumo";
import { fmtBRL, MONTHS } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";

const mono = "tabular-nums-mono";
const mesLabel = (y: number | null | undefined, m: number | null | undefined) =>
  y === null || y === undefined || m === null || m === undefined ? "—" : `${MONTHS[m]}/${y}`;
const dt = (s: string) => {
  const d = new Date(s);
  return d.toLocaleDateString("pt-BR");
};

export function PlanoVigenteCard({ unitId }: { unitId: string | null }) {
  const { plano, res } = usePlanoVigenteResumo(unitId);

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        Plano de quitação
      </div>
      {!plano ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {unitId
            ? "Ainda não há um plano de amortização definido para esta unidade."
            : "Selecione uma unidade para ver o plano de amortização."}
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-foreground">
            <span className="font-medium">
              {(() => {
                const f = descreverOrcamento({
                  modo: plano.modo,
                  valorMensal: plano.valor_mensal,
                  tetoMensal: plano.teto_mensal,
                  faixas: listaDoPlano(plano.faixas),
                  aportes: listaDoPlano(plano.aportes),
                });
                return f.charAt(0).toUpperCase() + f.slice(1);
              })()}
            </span>
            , com o objetivo de{" "}
            <span className="font-medium">{ORDEM_LABEL_SIM[plano.estrategia as OrdemAtaque]}</span>
            {plano.modo !== "teto_saida" && (plano.reinvestir || plano.reinvestir_capitalizacao)
              ? `, ${fraseReinvestimentoCenario(plano.reinvestir, plano.reinvestir_capitalizacao).replace(/^R/, "r")}`
              : ""}
            .{" "}
            <span className="text-muted-foreground">
              Definido em {dt(plano.created_at)}
              {plano.definido_por_nome ? ` por ${plano.definido_por_nome}` : ""}.
            </span>
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Quitação prevista</div>
              <div className={cn("truncate text-lg font-semibold text-foreground", mono)}>
                {mesLabel(res?.comAmort.fimYear, res?.comAmort.fimMonth)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                sem amortizar: {mesLabel(res?.semAmort.fimYear, res?.semAmort.fimMonth)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Antecipação</div>
              <div className={cn("truncate text-lg font-semibold text-positive", mono)}>
                {res ? `${res.antecipacao} ${res.antecipacao === 1 ? "mês" : "meses"}` : "—"}
              </div>
              <div className="text-[11px] text-muted-foreground">a menos do que sem amortizar</div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Economia esperada</div>
              <div className={cn("truncate text-lg font-semibold text-positive", mono)}>
                {res ? fmtBRL(res.economia) : "—"}
              </div>
              <div className="text-[11px] text-muted-foreground">em juros não pagos</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
