// A FAIXA DE RESULTADO do simulador — extraída para poder ser renderizada em
// teste sem subir a tela inteira.
//
// INVARIANTE: os números daqui, da `TelaQuitacao` e do PDF do plano saem todos
// do MESMO `resumoQuitacao`. Nada é recalculado neste arquivo: "Juros evitados"
// é `resumo.jurosEvitados`, "Economia líquida" é `resumo.economiaLiquida`.
import { KpiCard } from "@/components/app/KpiCard";
import { MONTHS, fmtBRL } from "@/lib/finance/schema";
import {
  capitalizacaoAntecipada,
  fraseCapitalizacaoAntecipada,
  FRASE_RECICLAGEM_CAPITALIZACAO,
  FRASE_SEM_RECICLAGEM_CAPITALIZACAO,
  type ResumoQuitacao,
  type SimResult,
} from "@/lib/finance/amortizacaoSim";

function mesLabel(y: number | null, m: number | null) {
  if (y === null || m === null) return "—";
  return `${MONTHS[m]}/${y}`;
}

function duracaoMeses(y: number | null, m: number | null, baseYear: number, baseMonth: number) {
  if (y === null || m === null) return null;
  return y * 12 + m - (baseYear * 12 + baseMonth) + 1;
}

function mesesTxt(n: number | null) {
  if (n === null) return "—";
  return `${n} ${n === 1 ? "mês" : "meses"}`;
}

export function FaixaResultadoSim({
  com,
  sem,
  resumo,
  baseYear,
  baseMonth,
  reinvestir = true,
}: {
  com: SimResult;
  sem: SimResult;
  /** o mesmo resumo que alimenta o PDF e a tela de quitação */
  resumo: ResumoQuitacao | null;
  baseYear: number;
  baseMonth: number;
  /** o mesmo interruptor do simulador: o resgate volta (ou não) para o ataque */
  reinvestir?: boolean;
}) {
  const capitalizacao = capitalizacaoAntecipada(com, sem);
  const capitalizacaoTexto = fraseCapitalizacaoAntecipada(capitalizacao);
  const jurosEvitados = resumo ? resumo.jurosEvitados : sem.totalPago - com.totalPago;
  const antecipacao =
    com.fimYear !== null && sem.fimYear !== null
      ? sem.fimYear * 12 + (sem.fimMonth ?? 0) - (com.fimYear * 12 + (com.fimMonth ?? 0))
      : 0;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Dívida zerada em"
          value={mesLabel(com.fimYear, com.fimMonth)}
          hint={`daqui a ${mesesTxt(duracaoMeses(com.fimYear, com.fimMonth, baseYear, baseMonth))} · sem amortizar: ${mesLabel(sem.fimYear, sem.fimMonth)} (${mesesTxt(duracaoMeses(sem.fimYear, sem.fimMonth, baseYear, baseMonth))})`}
          tone="positive"
        />
        <KpiCard
          label="Antecipação"
          value={`${antecipacao} ${antecipacao === 1 ? "mês" : "meses"}`}
          tone="positive"
          hint="a menos do que levaria sem amortizar"
        />
        <KpiCard
          label="Juros evitados"
          value={fmtBRL(jurosEvitados)}
          tone="positive"
          testId="sim-juros-evitados"
          hint={`Total pago ${fmtBRL(com.totalPago)} vs ${fmtBRL(sem.totalPago)} · antes da capitalização`}
        />
        <KpiCard
          label="Saída mensal no pico"
          value={fmtBRL(com.picoSaida)}
          tone="negative"
          hint={`Mês mais pesado: ${mesLabel(com.picoYear, com.picoMonth)}`}
        />
      </div>

      {capitalizacaoTexto && (
        <div
          className="mt-3 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground"
          data-testid="sim-bloco-capitalizacao"
        >
          <p>{capitalizacaoTexto}</p>
          {capitalizacao && capitalizacao.itens.length > 0 && (
            <p className="mt-1">
              {capitalizacao.itens.map((i) => (
                <span key={i.id} className="block">
                  {i.label}: {fmtBRL(i.valor)} — volta em {mesLabel(i.comYear, i.comMonth)}
                  {i.semYear !== null ? ` (sem plano: ${mesLabel(i.semYear, i.semMonth)})` : ""}
                </span>
              ))}
            </p>
          )}
          {/* O resgate não é só informação: ele entra no orçamento do mês seguinte. */}
          <p className="mt-1 text-foreground/80" data-testid="sim-reciclagem-capitalizacao">
            {reinvestir ? FRASE_RECICLAGEM_CAPITALIZACAO : FRASE_SEM_RECICLAGEM_CAPITALIZACAO}
          </p>
          {/* A outra metade: para receber antes, abre-se mão da correção. */}
          {resumo?.capitalizacaoNaoCorrigida != null && (
            <p className="mt-2 border-t border-border/60 pt-2">
              <span className="block" data-testid="sim-capitalizacao-nao-corrigida">
                Capitalização não corrigida:{" "}
                <span className="text-warning tabular-nums-mono">
                  {fmtBRL(resumo.capitalizacaoNaoCorrigida)}
                </span>
              </span>
              {resumo.economiaLiquida != null && (
                <span className="block" data-testid="sim-economia-liquida">
                  Economia líquida:{" "}
                  <span className="text-positive tabular-nums-mono">
                    {fmtBRL(resumo.economiaLiquida)}
                  </span>
                </span>
              )}
            </p>
          )}
          {resumo?.notaCapitalizacao && (
            <p className="mt-2 leading-relaxed" data-testid="sim-nota-capitalizacao">
              {resumo.notaCapitalizacao}
            </p>
          )}
        </div>
      )}
    </>
  );
}
