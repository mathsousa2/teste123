// Elo entre entender e executar: o que fazer NESTE mês, o plano completo e o
// porquê da ordem. Tudo derivado do `SimResult` que o motor já devolve.
//
// EXPORTS: o menu do PLANO INTEIRO mora no cabeçalho do simulador. Aqui, no
// card do mês, só existe a ORDEM PARA O BANCO — documento de execução, não
// estudo.
import React, { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, AlertTriangle, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { fmtBRL, MONTHS } from "@/lib/finance/schema";
import { rotuloQuitados, type SimResult, type OrdemAtaque } from "@/lib/finance/amortizacaoSim";
import { PORQUE_ESSA_ORDEM, AVISO_PROJECAO } from "@/lib/finance/planoAmortizacaoTexto";
import { montarOrdemBanco, hojeIso, type ContratoOrdem } from "@/lib/finance/ordemBancoTexto";
import { exportOrdemBancoPdf } from "@/lib/finance/ordemBancoPdf";
import { getContratosOrdemBanco } from "@/lib/finance/financiamentos.functions";
import {
  montarMatriz,
  resumoCompacto,
  celulaCompacta,
  agruparPorContrato,
  type GrupoContrato,
} from "@/lib/finance/planoMatriz";
import { AmortizarLoteDialog } from "@/components/finance/AmortizarLoteDialog";
import { cn } from "@/lib/utils";

const mono = "tabular-nums-mono";
const mesLabel = (y: number | null, m: number | null) =>
  y === null || m === null ? "—" : `${MONTHS[m]}/${y}`;
const dt = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

export function PlanoAmortizacao({
  unitId,
  unidade,
  sim,
  ordem,
  podeRegistrar = true,
}: {
  unitId: string | null;
  unidade: string;
  sim: SimResult;
  ordem: OrdemAtaque;

  /** Só manager/admin registram amortização — o sócio-investidor apenas simula. */
  podeRegistrar?: boolean;
}) {
  const [abrirPlano, setAbrirPlano] = useState(false);
  const [abrirMatriz, setAbrirMatriz] = useState(false);
  const [mesAberto, setMesAberto] = useState<string | null>(null);
  const [lote, setLote] = useState(false);
  const [gerandoOrdem, setGerandoOrdem] = useState(false);
  // Ele emite hoje e o banco processa depois: a data do pagamento é escolhida.
  const [pagamento, setPagamento] = useState(hojeIso);
  const contratosFn = useServerFn(getContratosOrdemBanco);

  const matriz = useMemo(() => montarMatriz(sim), [sim]);
  const gruposMes = useMemo(() => agruparPorContrato(sim.meses[0] ?? null), [sim]);

  const m0 = sim.meses[0] ?? null;

  // Contratos do mês, para o aviso de CNPJ ausente ANTES de gerar o papel.
  const { data: contratosOrdem } = useQuery({
    queryKey: ["contratos-ordem-banco", unitId],
    queryFn: () => contratosFn({ data: { unitId } }),
    staleTime: 60_000,
  });
  const semCnpj = useMemo(() => {
    if (!contratosOrdem || !m0) return [];
    const idsDoMes = new Set(m0.compras.map((c) => c.contratoId));
    return (contratosOrdem as ContratoOrdem[])
      .filter((c) => idsDoMes.has(c.id) && !String(c.titular_cnpj ?? "").trim())
      .map((c) => c.label);
  }, [contratosOrdem, m0]);

  const agrupado = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of m0?.compras ?? []) map[c.contratoId] = (map[c.contratoId] ?? 0) + c.custo;
    for (const k of Object.keys(map)) map[k] = Math.ceil(map[k] * 100) / 100;
    return map;
  }, [m0]);

  const totalCusto = (m0?.compras ?? []).reduce((s, c) => s + c.custo, 0);
  const totalDesconto = (m0?.compras ?? []).reduce((s, c) => s + c.desconto, 0);

  // ORDEM PARA O BANCO — só o mês corrente, sem nenhum número de estudo.
  const gerarOrdem = async () => {
    if (gerandoOrdem || !m0 || !m0.compras.length) return;
    setGerandoOrdem(true);
    try {
      const rows = contratosOrdem ?? (await contratosFn({ data: { unitId } }));
      const paginas = montarOrdemBanco({
        mes: m0,
        contratos: (rows ?? []) as ContratoOrdem[],
        pagamento,
      });
      if (!paginas.length) {
        toast.error("Nenhum contrato para gerar a ordem neste mês.");
        return;
      }
      await exportOrdemBancoPdf({ unidade, paginas });
    } catch (e) {
      console.error(e);
      toast.error("Não consegui gerar a ordem para o banco.", {
        description: e instanceof Error ? e.message : "Tente de novo em alguns segundos.",
      });
    } finally {
      setGerandoOrdem(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1 — O QUE FAZER ESTE MÊS */}
      <div className="rounded-xl border border-primary/40 bg-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div>
            <h3 className="font-display text-sm font-semibold">
              O que fazer este mês — {mesLabel(m0?.year ?? null, m0?.month ?? null)}
            </h3>
            <p className="text-xs text-muted-foreground">
              As parcelas que o plano compra agora, com o critério e o valor escolhidos acima.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                Pagamento
                <input
                  type="date"
                  value={pagamento}
                  onChange={(e) => setPagamento(e.target.value || hojeIso())}
                  className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground"
                  aria-label="Data pretendida do pagamento"
                />
              </label>
              <button
                onClick={() => void gerarOrdem()}
                disabled={gerandoOrdem || !m0 || m0.compras.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-60"
              >
                {gerandoOrdem ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <FileText className="size-3.5" />
                )}
                {gerandoOrdem ? "Gerando…" : "Ordem para o banco (PDF)"}
              </button>

              {podeRegistrar && m0 && m0.compras.length > 0 && (
                <button
                  onClick={() => setLote(true)}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  Registrar esta amortização
                </button>
              )}
            </div>

            {/* Aviso de tela — nunca vai para o PDF. */}
            {semCnpj.length > 0 && (
              <p className="max-w-[26rem] text-right text-[11px] text-muted-foreground">
                CNPJ do titular não cadastrado em {semCnpj.join(", ")} — a ordem sai sem ele.
                Preencha em Cadastros › Financiamentos.
              </p>
            )}
          </div>
        </div>

        {!m0 || m0.compras.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            Com este valor, nenhuma parcela é comprada neste mês.
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {gruposMes.map((g) => (
                <GrupoTabela key={g.id} grupo={g} />
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface px-4 py-2 text-xs font-semibold">
                <span>Total geral — {m0.compras.length} parcelas</span>
                <span className={cn("flex gap-4", mono)}>
                  <span>{fmtBRL(totalCusto)}</span>
                  <span className="text-positive">{fmtBRL(totalDesconto)}</span>
                </span>
              </div>
            </div>

            {m0.sobra > 0.004 && (
              <p className="px-4 py-2 text-xs text-muted-foreground">
                Sobra <span className={cn("text-foreground", mono)}>{fmtBRL(m0.sobra)}</span> que
                não compra mais nenhuma parcela — entra no orçamento do mês que vem.
              </p>
            )}
          </>
        )}
      </div>

      {/* 3 — POR QUE ESSA ORDEM */}
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-semibold">Por que essa ordem</h3>
        <div className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
          {PORQUE_ESSA_ORDEM[ordem].map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>

      {/* 2 — PLANO COMPLETO, MÊS A MÊS */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <button
          onClick={() => setAbrirPlano((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-accent/30"
        >
          <div>
            <h3 className="font-display text-sm font-semibold">Plano completo, mês a mês</h3>
            <p className="text-xs text-muted-foreground">
              {sim.meses.length} meses até a quitação.
            </p>
          </div>
          <ChevronDown
            className={cn("size-4 shrink-0 transition-transform", abrirPlano && "rotate-180")}
          />
        </button>
        {abrirPlano && (
          <>
            <div className="mx-4 mb-3 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{AVISO_PROJECAO}</span>
            </div>
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="p-2 pl-4 text-left">Mês</th>
                    <th className="p-2 text-right">Parcelas</th>
                    <th className="p-2 text-right">Orçamento</th>
                    <th className="p-2 text-right">Amortizado</th>
                    <th className="p-2 text-right">Saída total</th>
                    <th className="p-2 text-right">Saldo devedor</th>
                    <th className="p-2 text-left">Parcelas por contrato</th>
                    <th className="p-2 pr-4 text-left">Contratos quitados</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.meses.map((m) => {
                    const aberto = mesAberto === m.key;
                    const clicavel = m.compras.length > 0;
                    return (
                      <React.Fragment key={m.key}>
                        <tr
                          className={cn(
                            "border-b border-border/30",
                            clicavel && "cursor-pointer hover:bg-accent/30",
                          )}
                          onClick={() => clicavel && setMesAberto(aberto ? null : m.key)}
                        >
                          <td className={cn("p-2 pl-4", mono)}>
                            <span className="inline-flex items-center gap-1">
                              {clicavel ? (
                                aberto ? (
                                  <ChevronDown className="size-3" />
                                ) : (
                                  <ChevronRight className="size-3" />
                                )
                              ) : (
                                <span className="inline-block size-3" />
                              )}
                              {mesLabel(m.year, m.month)}
                            </span>
                          </td>
                          <td className={cn("p-2 text-right", mono)}>{fmtBRL(m.parcelas)}</td>
                          <td className={cn("p-2 text-right text-muted-foreground", mono)}>
                            {fmtBRL(m.orcamento)}
                            {m.aporte > 0 && <span className="text-positive"> +aporte</span>}
                          </td>
                          <td className={cn("p-2 text-right", mono)}>{fmtBRL(m.amortizacao)}</td>
                          <td className={cn("p-2 text-right font-medium", mono)}>
                            {fmtBRL(m.parcelas + m.amortizacao)}
                          </td>
                          <td className={cn("p-2 text-right text-muted-foreground", mono)}>
                            {fmtBRL(m.saldoDevedor)}
                          </td>
                          <td className="p-2 text-[11px] text-muted-foreground">
                            {resumoCompacto(m)}
                          </td>
                          <td className="p-2 pr-4 text-positive">
                            {rotuloQuitados(m)}
                          </td>
                        </tr>
                        {aberto && (
                          <tr className="border-b border-border/30 bg-surface/60">
                            <td colSpan={8} className="p-0 pl-6">
                              <div className="divide-y divide-border/30">
                                {agruparPorContrato(m).map((g) => (
                                  <GrupoTabela key={g.id} grupo={g} compacto />
                                ))}
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] font-semibold">
                                  <span>Total do mês — {m.compras.length} parcelas</span>
                                  <span className={cn("flex gap-4", mono)}>
                                    <span>
                                      {fmtBRL(m.compras.reduce((s, c) => s + c.custo, 0))}
                                    </span>
                                    <span className="text-positive">
                                      {fmtBRL(m.compras.reduce((s, c) => s + c.desconto, 0))}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* 4 — MATRIZ CONTRATO × MÊS */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <button
          onClick={() => setAbrirMatriz((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-accent/30"
        >
          <div>
            <h3 className="font-display text-sm font-semibold">Por contrato</h3>
            <p className="text-xs text-muted-foreground">
              Quantas parcelas de cada contrato o plano compra em cada mês — e em que mês cada um
              morre.
            </p>
          </div>
          <ChevronDown
            className={cn("size-4 shrink-0 transition-transform", abrirMatriz && "rotate-180")}
          />
        </button>
        {abrirMatriz &&
          (matriz.meses.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">
              O plano não compra nenhuma parcela.
            </p>
          ) : (
            <div className="max-h-[460px] overflow-auto">
              <table className="w-max min-w-full text-[11px]">
                <thead className="sticky top-0 z-20 bg-card text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="sticky left-0 z-30 bg-card p-2 pl-4 text-left">Contrato</th>
                    {matriz.meses.map((m) => (
                      <th key={m.key} className="p-2 text-right whitespace-nowrap">
                        {m.label}
                      </th>
                    ))}
                    <th className="p-2 pr-4 text-right whitespace-nowrap">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {matriz.contratos.map((c) => (
                    <tr key={c.id} className="border-b border-border/30">
                      <td className="sticky left-0 z-10 bg-card p-2 pl-4 font-medium whitespace-nowrap">
                        {c.label}
                        {c.quitadoLabel && (
                          <span className="ml-1.5 text-[10px] text-positive">
                            quita em {c.quitadoLabel}
                          </span>
                        )}
                      </td>
                      {matriz.meses.map((m) => {
                        const cel = matriz.celulas[c.id]?.[m.key];
                        return (
                          <td
                            key={m.key}
                            className={cn(
                              "p-2 text-right whitespace-nowrap",
                              mono,
                              !cel && "text-muted-foreground/40",
                              cel?.quita && "bg-positive/15 font-semibold text-positive",
                            )}
                          >
                            {cel ? celulaCompacta(cel) : "—"}
                          </td>
                        );
                      })}
                      <td className={cn("p-2 pr-4 text-right font-medium whitespace-nowrap", mono)}>
                        {c.parcelas} · {fmtBRL(c.valor)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-surface font-semibold">
                    <td className="sticky left-0 z-10 bg-surface p-2 pl-4">Total do mês</td>
                    {matriz.meses.map((m) => {
                      const t = matriz.totaisPorMes[m.key];
                      return (
                        <td key={m.key} className={cn("p-2 text-right whitespace-nowrap", mono)}>
                          {t ? `${t.parcelas} · ${fmtBRL(t.valor)}` : "—"}
                        </td>
                      );
                    })}
                    <td className={cn("p-2 pr-4 text-right whitespace-nowrap", mono)}>
                      {matriz.totalParcelas} · {fmtBRL(matriz.totalValor)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        {abrirMatriz && matriz.meses.length > 0 && (
          <p className="px-4 py-2 text-[11px] text-muted-foreground">
            Célula em verde: mês em que a última parcela daquele contrato é comprada.
          </p>
        )}
      </div>

      {lote && (
        <AmortizarLoteDialog
          unitId={unitId}
          onClose={() => setLote(false)}
          valoresIniciais={agrupado}
        />
      )}
    </div>
  );
}

/** Um contrato = uma operação no banco. Cabeçalho com pedido pronto + parcelas por vencimento. */
function GrupoTabela({ grupo, compacto = false }: { grupo: GrupoContrato; compacto?: boolean }) {
  const pad = compacto ? "p-1.5" : "p-2";
  return (
    <div>
      <div
        className={cn(
          "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 bg-surface/60 px-4",
          compacto ? "py-1.5" : "py-2",
        )}
      >
        <div className="min-w-0">
          <span className={cn("font-semibold", compacto ? "text-[11px]" : "text-xs")}>
            {grupo.label}
          </span>
          <span className="ml-2 text-[11px] text-muted-foreground">
            {grupo.parcelas} {grupo.parcelas === 1 ? "parcela" : "parcelas"} ·{" "}
            <span className={mono}>{fmtBRL(grupo.custo)}</span>
          </span>
        </div>
        {grupo.pedido && (
          <span className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {grupo.pedido}
          </span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className={cn("w-full", compacto ? "text-[11px]" : "text-xs")}>
          <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
            <tr className="border-b border-border/40">
              <th className={cn(pad, "pl-8 text-left")}>Parcela</th>
              <th className={cn(pad, "text-left")}>Vencimento</th>
              <th className={cn(pad, "text-right")}>Custo hoje</th>
              <th className={cn(pad, "pr-4 text-right")}>Desconto</th>
            </tr>
          </thead>
          <tbody>
            {grupo.compras.map((c, i) => (
              <tr key={`${c.vencimento}-${i}`} className="border-b border-border/20">
                <td className={cn(pad, "pl-8", mono)}>
                  {c.nro ? `${c.nro}${c.prazoMeses ? ` de ${c.prazoMeses}` : ""}` : "—"}
                </td>
                <td className={cn(pad, mono)}>{dt(c.vencimento)}</td>
                <td className={cn(pad, "text-right", mono)}>{fmtBRL(c.custo)}</td>
                <td className={cn(pad, "pr-4 text-right text-positive", mono)}>
                  {fmtBRL(c.desconto)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
