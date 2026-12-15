// Bloco consolidado da posição de dívida — usado na tela cheia de financiamentos
// e na seção "Financiamentos" dentro de Cadastros (versão compacta).
import { useState } from "react";
import { fmtBRL } from "@/lib/finance/schema";
import { percentualDeJuroPago } from "@/lib/finance/pago";
import { cn } from "@/lib/utils";

// Principal na cor do Contas; juros em alerta; o que já foi pago é POSITIVO
// (azul no Contas desde 24/11 — o verde agora é a cor do módulo).
const PRINCIPAL = "var(--primary)";
const JUROS = "var(--warning)";
const PAGO = "var(--positive)";
const PAGO_BORDA = "color-mix(in srgb, var(--positive) 30%, transparent)";
const mono = "tabular-nums-mono";

/** Uma linha do cartão de hover: rótulo à esquerda, número à direita. */
function LinhaHover({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-muted-foreground">{k}</span>
      <span className={cn("text-foreground", mono)}>{v}</span>
    </div>
  );
}

/**
 * Coluna da faixa do passado.
 *
 * O cartão de detalhe é BÔNUS: nada que só exista nele pode ser necessário para
 * entender a tela. No toque ele abre no clique — no celular, hover não existe.
 */
function ColunaFaixa({
  label, valor, apoio, detalhe,
}: {
  label: string;
  valor: number;
  apoio: React.ReactNode;
  detalhe?: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="relative min-w-0">
      <div
        className={cn("flex min-w-0 items-baseline gap-1 text-[10px] uppercase tracking-[0.14em]", mono)}
        style={{ color: PAGO }}
      >
        <span className="truncate">{label}</span>
        {detalhe && (
          <span className="shrink-0 text-[0.7em] text-muted-foreground">▾</span>
        )}
      </div>
      <div
        title={fmtBRL(valor)}
        onMouseEnter={() => setAberto(true)}
        onMouseLeave={() => setAberto(false)}
        onClick={() => setAberto((v) => !v)}
        className={cn(
          "truncate text-[21px] font-semibold leading-tight text-foreground",
          mono,
          detalhe && "cursor-help",
        )}
      >
        {fmtBRL(valor)}
      </div>
      <div className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{apoio}</div>
      {detalhe && (
        <div
          className={cn(
            "absolute bottom-full left-0 z-20 mb-2 w-[250px] rounded-lg border border-border bg-popover p-3 text-xs shadow-lg transition-opacity duration-[130ms]",
            aberto ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <div className="space-y-1">{detalhe}</div>
        </div>
      )}
    </div>
  );
}


export interface ResumoDividaData {
  contratos: number;
  saldoTotal: number;
  aPagarTotal: number;
  jurosFuturos: number;
  custoMedioAm: number;
  cetMedioAm: number;
  proximaQuitacao: string | null;
  proximaQuitacaoLabel?: string | null;
  ultimoVencimento?: string | null;
  ultimoVencimentoLabel?: string | null;
  parcelaMes: number;
  amortMes: number;
  jurosMes: number;
  jaAmortizado: number;
  operacoes: number;
  parcelasEliminadas: number;
  valorEliminado: number;
  economia: number;
  /** Soma do valor liberado pelos bancos nos contratos ativos. */
  creditoLiberado?: number;
  /** Soma de (financiado − liberado): IOF, TAC, seguro e juros de carência. */
  custoEntradaTotal?: number;
  /** Capitalização retida somada — volta ao caixa quando os contratos liquidam. */
  capitalizacaoRetida?: number;
  /* --- lado PAGO (histórico, inclui contratos já quitados) --- */
  pagoPrincipal?: number;
  pagoJuros?: number;
  pagoMora?: number;
  pagoTotal?: number;
  parcelasPagas?: number;
  /** posição do documento do banco — NÃO é "hoje" */
  posicaoEm?: string | null;
  /* --- baixa por vencimento (presunção de leitura) --- */
  presumidasQtd?: number;
  presumidasValor?: number;
  saldoSemPresuncao?: number;
  presumidaUltimoVencimento?: string | null;
  /* --- freio da presunção (idade da posição do banco) --- */
  posicoesEnvelhecidasQtd?: number;
  presuncaoSuspensaQtd?: number;
  posicaoMaisAntiga?: string | null;
  posicaoMaisAntigaDias?: number;
}

const pct = (v: number, d = 2) =>
  isFinite(v) ? `${v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d })}%` : "—";
const dt = (s: string | null | undefined) => {
  if (!s) return "—";
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
const semCentavos = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/**
 * A marca discreta de ESTIMATIVA. Aparece no card do saldo e na faixa verde
 * sempre que os números embutem parcelas presumidas pagas — nunca sozinha,
 * sempre junto do texto que explica o que foi presumido.
 */
function SeloEstimado({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full bg-warning/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-warning", className)}>
      estimado
    </span>
  );
}

/** Valor grande com os centavos reduzidos. */
function ValorHero({ v }: { v: number }) {
  const [inteiro, centavos] = fmtBRL(v).split(",");
  return (
    <div
      title={fmtBRL(v)}
      className={cn("min-w-0 truncate font-display font-semibold text-[clamp(28px,3.4vw,40px)] leading-tight", mono)}
    >
      {inteiro}
      <span className="text-[0.6em] text-muted-foreground">,{centavos}</span>
    </div>
  );
}

function Linha({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-border/60 py-2.5 last:border-b-0">
      <div className="min-w-0">
        <div className="truncate text-xs text-muted-foreground">{label}</div>
        {sub && <div className="truncate text-[11px] text-muted-foreground/70">{sub}</div>}
      </div>
      <div title={value} className={cn("shrink-0 text-sm font-medium text-foreground", mono)}>{value}</div>
    </div>
  );
}

/** Efeito do plano vigente na faixa — calculado fora (usePlanoVigenteResumo). */
export interface PlanoNaFaixa {
  /** total que ainda sai do caixa COM o plano */
  faltaComPlano: number;
  economia: number;
  antecipacaoMeses: number;
  /** saída média mensal de caixa com o plano (parcelas + amortização) */
  saidaMensal: number;
  /** frase curta do orçamento do plano, sem ponto final */
  esforcoTexto?: string;
}

export function ResumoDivida({ data, compact = false, escopo, plano }: {
  data: ResumoDividaData;
  /** Versão enxuta para dentro de Cadastros. */
  compact?: boolean;
  /** Rótulo do escopo: nome da unidade ou "rede". */
  escopo: string;
  /** Quando há plano vigente, a faixa passa a mostrar o futuro com o plano. */
  plano?: PlanoNaFaixa | null;
}) {
  const temAmort = data.jaAmortizado > 0 || data.parcelasEliminadas > 0;
  const saldoAntes = data.saldoTotal + data.jaAmortizado;
  const aPagarAntes = data.aPagarTotal + data.valorEliminado;

  const total = data.aPagarTotal > 0 ? data.aPagarTotal : data.saldoTotal + data.jurosFuturos;
  const pctPrincipal = total > 0 ? (data.saldoTotal / total) * 100 : 0;
  const pctJuros = total > 0 ? (data.jurosFuturos / total) * 100 : 0;

  const aa = data.custoMedioAm > 0 ? (Math.pow(1 + data.custoMedioAm / 100, 12) - 1) * 100 : 0;
  const custoSub = [
    data.cetMedioAm > 0 ? `CET ${pct(data.cetMedioAm)} a.m.` : null,
    aa > 0 ? `${pct(aa, 1)} a.a.` : null,
  ].filter(Boolean).join(" · ");

  const pago = {
    pagoPrincipal: data.pagoPrincipal ?? 0,
    pagoJuros: data.pagoJuros ?? 0,
    pagoMora: data.pagoMora ?? 0,
    pagoTotal: data.pagoTotal ?? 0,
    parcelasPagas: data.parcelasPagas ?? 0,
  };
  const pctJuroPago = percentualDeJuroPago(pago);

  // A faixa do passado: "Já pago", "Falta pagar" e o total do compromisso — o
  // número que a barra de cima usa como universo e nunca escreve na tela.
  const temPlano = !!plano && plano.faltaComPlano > 0;
  const faltaPagar = temPlano ? plano!.faltaComPlano : data.aPagarTotal;
  const compromisso = pago.pagoTotal + faltaPagar;
  const deltaPlano = faltaPagar - data.aPagarTotal;
  const jurosTotal = pago.pagoJuros + data.jurosFuturos;
  const pctJuroTotal = compromisso > 0 ? (jurosTotal / compromisso) * 100 : 0;


  const pctAmort = data.parcelaMes > 0 ? (data.amortMes / data.parcelaMes) * 100 : 0;
  const pctJurosMes = data.parcelaMes > 0 ? (data.jurosMes / data.parcelaMes) * 100 : 0;

  // Baixa por vencimento: parcelas vencidas depois da posição do banco,
  // presumidas pagas (débito automático). Quando não há, NADA aparece.
  const presumidas = data.presumidasQtd ?? 0;
  // Freio da presunção: posição do banco a 45+ dias avisa; a 90+ a presunção
  // foi suspensa para o contrato e o saldo dele está cru.
  const envelhecidas = data.posicoesEnvelhecidasQtd ?? 0;
  const suspensas = data.presuncaoSuspensaQtd ?? 0;

  return (
    <div className="space-y-3">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        Posição da dívida — {escopo} · {data.contratos} contrato{data.contratos === 1 ? "" : "s"} ativo{data.contratos === 1 ? "" : "s"}
      </div>

      <div className={cn("grid gap-3", !compact && "lg:grid-cols-[55fr_45fr]")}>
        {/* (a) Herói */}
        <div className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-card p-4 pl-[17px]">
          <span className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: PRINCIPAL }} />
          <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Saldo devedor hoje</div>
          <div className="mt-1.5 flex flex-wrap items-end gap-x-2">
            <ValorHero v={data.saldoTotal} />
            {presumidas > 0 && <SeloEstimado className="mb-1" />}
          </div>
          {presumidas > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Saldo estimado: {presumidas}{" "}
              {presumidas === 1 ? "parcela venceu" : "parcelas venceram"} depois da posição do banco (
              {dt(data.posicaoEm)}) e{" "}
              {presumidas === 1 ? "está presumida paga" : "estão presumidas pagas"}, porque os contratos
              estão em débito automático. Pela última posição do banco o saldo seria{" "}
              {fmtBRL(data.saldoSemPresuncao ?? data.saldoTotal)}.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Se você quitasse tudo hoje, sairiam{" "}
            <span className="font-medium text-foreground">{fmtBRL(data.jurosFuturos)}</span> a menos do caixa.
          </p>
          {(data.capitalizacaoRetida ?? 0) > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{fmtBRL(data.capitalizacaoRetida ?? 0)}</span> em
              capitalização retida voltam ao caixa quando os contratos forem liquidados.
            </p>
          )}

          <div className="mt-4 flex h-[9px] w-full overflow-hidden rounded-full bg-muted">
            <div style={{ width: `${pctPrincipal}%`, backgroundColor: PRINCIPAL }} />
            <div style={{ width: `${pctJuros}%`, backgroundColor: JUROS }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: PRINCIPAL }} />
              <span className="text-muted-foreground">Principal</span>
              <span className={cn("text-foreground", mono)}>{semCentavos(data.saldoTotal)}</span>
              <span className="text-muted-foreground">({pct(pctPrincipal, 1)})</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: JUROS }} />
              <span className="text-muted-foreground">Juros futuros</span>
              <span className={cn("text-foreground", mono)}>{semCentavos(data.jurosFuturos)}</span>
              <span className="text-muted-foreground">({pct(pctJuros, 1)})</span>
            </span>
          </div>
        </div>

        {/* (b) Estatísticas */}
        {!compact && (
          <div className="min-w-0 rounded-xl border border-border bg-card px-4 py-1.5">
            <Linha
              label="A pagar até o fim"
              value={fmtBRL(data.aPagarTotal)}
              sub={
                presumidas > 0
                  ? `estimado — já desconta ${presumidas} ${presumidas === 1 ? "parcela presumida paga" : "parcelas presumidas pagas"}`
                  : undefined
              }
            />
            <Linha
              label="Custo médio"
              value={`${pct(data.custoMedioAm)} a.m.`}
              sub={custoSub || undefined}
            />
            <Linha
              label="Próxima quitação"
              value={dt(data.proximaQuitacao)}
              sub={data.proximaQuitacaoLabel ?? undefined}
            />
            <Linha
              label="Último vencimento"
              value={dt(data.ultimoVencimento)}
              sub={data.ultimoVencimentoLabel ?? undefined}
            />
            {(data.creditoLiberado ?? 0) > 0 && (
              <Linha
                label="Crédito total liberado"
                value={fmtBRL(data.creditoLiberado ?? 0)}
                sub={
                  (data.custoEntradaTotal ?? 0) > 0
                    ? `+ ${fmtBRL(data.custoEntradaTotal ?? 0)} de IOF, TAC e taxas`
                    : undefined
                }
              />
            )}
          </div>
        )}
      </div>

      {/* Freio da presunção: posição do banco envelhecida pede PDF novo */}
      {envelhecidas > 0 && (
        <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-foreground">
          A posição do banco mais antiga é de {dt(data.posicaoMaisAntiga)} — {data.posicaoMaisAntigaDias ?? 0}{" "}
          dias sem reimportar. O caminho é importar o Documento Descritivo do Crédito novo no banco.
          {suspensas > 0 && (
            <>
              {" "}
              {suspensas === 1
                ? "Um contrato passou de 90 dias sem posição nova e parou de presumir parcelas — o saldo dele está pela posição antiga."
                : `${suspensas} contratos passaram de 90 dias sem posição nova e pararam de presumir parcelas — o saldo deles está pela posição antiga.`}
            </>
          )}
        </p>
      )}

      {/* (c) Faixa da parcela do mês */}
      <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Parcela do mês</div>
          <div title={fmtBRL(data.parcelaMes)} className={cn("truncate text-lg font-semibold text-foreground", mono)}>
            {fmtBRL(data.parcelaMes)}
          </div>
          <div className="mt-2 flex h-[5px] w-full overflow-hidden rounded-full bg-muted">
            <div style={{ width: `${pctAmort}%`, backgroundColor: PRINCIPAL }} />
            <div style={{ width: `${pctJurosMes}%`, backgroundColor: JUROS }} />
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Vira dívida a menos</div>
          <div title={fmtBRL(data.amortMes)} className={cn("truncate text-lg font-semibold text-foreground", mono)}>
            {fmtBRL(data.amortMes)}
          </div>
          <div className="text-[11px] text-muted-foreground">{pct(pctAmort, 0)} da parcela</div>
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Vira juros</div>
          <div title={fmtBRL(data.jurosMes)} className={cn("truncate text-lg font-semibold text-warning", mono)}>
            {fmtBRL(data.jurosMes)}
          </div>
          <div className="text-[11px] text-muted-foreground">{pct(pctJurosMes, 0)} da parcela</div>
        </div>
      </div>

      {/* (d) A faixa do passado — mesmo formato da faixa da parcela, em verde */}
      {pago.pagoTotal > 0 && (
        <div
          className="rounded-xl border bg-card p-4"
          style={{ borderColor: PAGO_BORDA }}
        >
          {/* Uma marca para a faixa toda: as três colunas embutem a presunção. */}
          {presumidas > 0 && (
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-[11px] text-muted-foreground">
                Inclui {presumidas} {presumidas === 1 ? "parcela presumida paga" : "parcelas presumidas pagas"} depois da
                posição do banco
              </span>
              <SeloEstimado />
            </div>
          )}
          <div className="grid gap-8 sm:grid-cols-3">
            <ColunaFaixa
              label="Já pago"
              valor={pago.pagoTotal}
              apoio={`${pct(pctJuroPago, 0)} foi juro`}
              detalhe={
                <>
                  <LinhaHover k="Principal" v={fmtBRL(pago.pagoPrincipal)} />
                  <LinhaHover k="Juros" v={fmtBRL(pago.pagoJuros)} />
                  {pago.pagoMora > 0 && <LinhaHover k="Mora" v={fmtBRL(pago.pagoMora)} />}
                  <LinhaHover k="Parcelas pagas" v={String(pago.parcelasPagas)} />
                </>
              }
            />
            <ColunaFaixa
              label="Falta pagar"
              valor={faltaPagar}
              apoio={
                temPlano ? (
                  <span className="text-positive">{fmtBRL(deltaPlano)}</span>
                ) : (
                  "com juros, até a última parcela"
                )
              }
              detalhe={
                temPlano ? (
                  <>
                    <LinhaHover k="Sem o plano" v={fmtBRL(data.aPagarTotal)} />
                    <LinhaHover k="Com o plano" v={fmtBRL(faltaPagar)} />
                    <LinhaHover k="Principal em aberto" v={fmtBRL(data.saldoTotal)} />
                    <LinhaHover k="Juros futuros" v={fmtBRL(data.jurosFuturos)} />
                  </>
                ) : (
                  <>
                    <LinhaHover k="Principal em aberto" v={fmtBRL(data.saldoTotal)} />
                    <LinhaHover k="Juros futuros" v={fmtBRL(data.jurosFuturos)} />
                  </>
                )
              }
            />
            <ColunaFaixa
              label="Total do compromisso"
              valor={compromisso}
              apoio={
                temPlano ? (
                  <span className="text-positive">{fmtBRL(deltaPlano)}</span>
                ) : presumidas > 0 ? (
                  // A posição é fato do banco; os números já NÃO são só dela —
                  // a presunção precisa aparecer no mesmo fôlego.
                  `${pct(pctJuroTotal, 0)} é juro · posição do banco de ${dt(data.posicaoEm)} · inclui ${presumidas} ${presumidas === 1 ? "parcela presumida paga" : "parcelas presumidas pagas"}`
                ) : (
                  `${pct(pctJuroTotal, 0)} é juro · posição de ${dt(data.posicaoEm)}`
                )
              }
              detalhe={
                <>
                  <LinhaHover k="Já pago" v={fmtBRL(pago.pagoTotal)} />
                  <LinhaHover k="Falta pagar" v={fmtBRL(faltaPagar)} />
                  {temPlano && <LinhaHover k="Sem o plano" v={fmtBRL(pago.pagoTotal + data.aPagarTotal)} />}
                  <LinhaHover k="Posição do banco" v={dt(data.posicaoEm)} />
                  {presumidas > 0 && (
                    <>
                      <LinhaHover
                        k="Presumidas pagas"
                        v={`${presumidas} · ${fmtBRL(data.presumidasValor ?? 0)}`}
                      />
                      <LinhaHover k="Até o vencimento de" v={dt(data.presumidaUltimoVencimento)} />
                    </>
                  )}
                </>
              }
            />
          </div>

          {temPlano && plano && (
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t pt-3 text-[11.5px]"
              style={{ borderColor: PAGO_BORDA }}>
              <span className="text-muted-foreground">
                Com o plano vigente:{" "}
                <span className="text-positive">{fmtBRL(plano.economia)} de economia</span>
                {plano.antecipacaoMeses > 0 && (
                  <>
                    {" "}e{" "}
                    <span className="text-positive">
                      {plano.antecipacaoMeses} {plano.antecipacaoMeses === 1 ? "mês" : "meses"} a menos
                    </span>
                  </>
                )}
                .
              </span>
              <span className="text-muted-foreground">
                Sai do caixa{" "}
                <span className={cn("font-medium text-foreground", mono)}>{fmtBRL(plano.saidaMensal)}</span> por mês
                {plano.esforcoTexto ? ` — ${plano.esforcoTexto}` : ""}.
              </span>
            </div>
          )}
        </div>
      )}



      {temAmort && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Com e sem amortização
          </div>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Já amortizado</div>
              <div className={cn("text-foreground font-medium", mono)}>{fmtBRL(data.jaAmortizado)}</div>
              <div className="text-[11px] text-muted-foreground">
                {data.operacoes} operaç{data.operacoes === 1 ? "ão" : "ões"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Parcelas eliminadas</div>
              <div className={cn("text-foreground font-medium", mono)}>{data.parcelasEliminadas}</div>
              <div className="text-[11px] text-muted-foreground">{fmtBRL(data.valorEliminado)} em parcelas</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Economia obtida</div>
              <div className={cn("text-positive font-medium", mono)}>{fmtBRL(data.economia)}</div>
            </div>
          </div>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 text-sm border-t border-border/60 pt-3">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Saldo devedor</span>
              <span className={cn("text-muted-foreground line-through", mono)}>{fmtBRL(saldoAntes)}</span>
              <span className="text-muted-foreground">→</span>
              <span className={cn("text-foreground font-medium", mono)}>{fmtBRL(data.saldoTotal)}</span>
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">A pagar</span>
              <span className={cn("text-muted-foreground line-through", mono)}>{fmtBRL(aPagarAntes)}</span>
              <span className="text-muted-foreground">→</span>
              <span className={cn("text-foreground font-medium", mono)}>{fmtBRL(data.aPagarTotal)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
