// Amortização em lote: uma data, N contratos, valores diferentes por contrato.
// No banco continua sendo UMA amortização por contrato — o lote é só a conveniência
// de tela, agrupando os registros pelo mesmo `lote_id`.
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X, AlertTriangle, Wand2, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/app/MoneyInput";
import { fmtBRL, MONTHS } from "@/lib/finance/schema";
import { calcAmortizacaoPrazo, taxaImplicitaMensal, type ParcelaCalc } from "@/lib/finance/amortizacaoCalc";
import { distribuirOrcamento, type DistribuicaoLote, type OrdemAtaque } from "@/lib/finance/amortizacaoLote";
import { simularAmortizacao, ESTRATEGIAS, ESTRATEGIA, ESTRATEGIA_PADRAO } from "@/lib/finance/amortizacaoSim";
import { descreverOrcamento } from "@/lib/finance/planoOrcamento";
import { getPlanoVigente } from "@/lib/finance/planos.functions";
import { getDadosLote, registrarAmortizacaoLote } from "@/lib/finance/financiamentos.functions";
import { cn } from "@/lib/utils";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

const mono = "tabular-nums-mono";
const N = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);
const mmYY = (d: string | null) => (d ? `${d.slice(5, 7)}/${d.slice(0, 4)}` : "—");
const pctTxt = (v: number | null) =>
  v === null || !isFinite(Number(v)) ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
/** Faixas/aportes salvos no plano vêm como JSON — converte para a forma da simulação. */
const listaDoPlano = (v: unknown): { year: number; month: number; valor: number }[] =>
  Array.isArray(v)
    ? v
        .map((x) => x as Record<string, unknown>)
        .filter((x) => x && Number.isFinite(Number(x["year"])) && Number.isFinite(Number(x["month"])))
        .map((x) => ({ year: Number(x["year"]), month: Number(x["month"]), valor: Number(x["valor"]) || 0 }))
    : [];

export function AmortizarLoteDialog({ unitId, onClose, dataInicial, valoresIniciais }: { unitId: string | null; onClose: () => void; dataInicial?: string; valoresIniciais?: Record<string, number> }) {
  const qc = useQueryClient();
  const dadosFn = useServerFn(getDadosLote);
  const planoFn = useServerFn(getPlanoVigente);
  const registrarFn = useServerFn(registrarAmortizacaoLote);
  const hoje = hojeSaoPaulo();

  const [dataPagamento, setDataPagamento] = useState(dataInicial ?? hoje);
  const [valores, setValores] = useState<Record<string, number>>(valoresIniciais ?? {});

  const [disponivel, setDisponivel] = useState(
    Object.values(valoresIniciais ?? {}).reduce((s, v) => s + v, 0),
  );

  // padrão: o critério que a matemática recomenda para quitar antes
  const [ordem, setOrdem] = useState<OrdemAtaque>(ESTRATEGIA_PADRAO);
  const [obs, setObs] = useState("");
  const [dist, setDist] = useState<DistribuicaoLote | null>(null);
  const [origemPlano, setOrigemPlano] = useState<string | null>(null);
  const [resultado, setResultado] = useState<
    { label: string; valorPago: number; parcelasQuitadas: number; economia: number }[] | null
  >(null);


  const { data, isLoading } = useQuery({
    queryKey: ["amort-lote-dados", unitId],
    queryFn: () => dadosFn({ data: { unitId } }),
  });

  const parcelasPor = useMemo(() => {
    const m: Record<string, ParcelaCalc[]> = {};
    for (const p of data?.parcelas ?? []) (m[p.financiamento_id] ??= []).push(p);
    return m;
  }, [data]);

  // A taxa que o motor REALMENTE usa para precificar e ordenar: a implícita no
  // cronograma, com fallback para a cadastrada. Em % a.m., para exibição.
  const taxaEfetiva = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of data?.contratos ?? []) {
      const abertas = (parcelasPor[c.id] ?? []).filter(
        (p) => p.status === "a_pagar" || p.status === "paga_parcial",
      );
      m[c.id] = taxaImplicitaMensal(abertas, c.taxa_am === null ? null : Number(c.taxa_am)) * 100;
    }
    return m;
  }, [data, parcelasPor]);

  const contratos = useMemo(
    () =>
      [...(data?.contratos ?? [])].sort(
        (a, b) =>
          N(taxaEfetiva[b.id]) - N(taxaEfetiva[a.id]) ||
          String(a.label ?? a.nro_contrato).localeCompare(String(b.label ?? b.nro_contrato)),
      ),
    [data, taxaEfetiva],
  );

  const previews = useMemo(() => {
    const out: Record<string, ReturnType<typeof calcAmortizacaoPrazo>> = {};
    for (const c of contratos) {
      const v = valores[c.id] ?? 0;
      if (v <= 0) continue;
      out[c.id] = calcAmortizacaoPrazo({
        parcelas: parcelasPor[c.id] ?? [],
        valorPago: v,
        dataPagamento,
        taxaAm: c.taxa_am === null ? null : Number(c.taxa_am),
        saldoDevedorEm: c.saldo_devedor_em,
        saldoDevedor: c.saldo_devedor === null ? null : Number(c.saldo_devedor),
      });
    }
    return out;
  }, [contratos, valores, parcelasPor, dataPagamento]);

  const parcelaMes = (id: string) => {
    const abertas = (parcelasPor[id] ?? []).filter((p) => p.status === "a_pagar" || p.status === "paga_parcial");
    return abertas.length ? N(abertas[0].valor_parcela) : 0;
  };

  const totais = useMemo(() => {
    let pago = 0, parcelas = 0, economia = 0, contratosComValor = 0;
    for (const c of contratos) {
      const v = valores[c.id] ?? 0;
      if (v <= 0) continue;
      contratosComValor++;
      pago += v;
      parcelas += previews[c.id]?.parcelasQuitadas ?? 0;
      economia += previews[c.id]?.economiaJuros ?? 0;
    }
    return { pago, parcelas, economia, contratosComValor };
  }, [contratos, valores, previews]);

  const semQuitar = contratos.filter((c) => (valores[c.id] ?? 0) > 0 && !(previews[c.id]?.parcelasQuitadas ?? 0));

  const distribuir = () => {
    if (disponivel <= 0) { toast.error("Informe o valor total disponível."); return; }
    const r = distribuirOrcamento({
      contratos: contratos.map((c) => ({ id: c.id, taxa_am: c.taxa_am === null ? null : Number(c.taxa_am), saldo_devedor_em: c.saldo_devedor_em })),
      parcelasPorContrato: parcelasPor,
      orcamento: disponivel,
      ordem,
      dataPagamento,
    });
    setValores(r.valores);
    setDist(r);
    setOrigemPlano(null);
    if (r.alocado <= 0) toast.warning("O valor não cobre nenhuma parcela em aberto.");
    else if (r.sobra > 0.01) toast.warning(`Sobraram ${fmtBRL(r.sobra)} sem alocação.`);
  };

  /* ---- "Usar o plano deste mês": mesmo motor do simulador, plano vigente da unidade ---- */
  const { data: plano } = useQuery({
    queryKey: ["plano-vigente", unitId],
    queryFn: () => planoFn({ data: { unitId } }),
  });

  const usarPlano = () => {
    if (!plano) return;
    const baseYear = Number(dataPagamento.slice(0, 4));
    const baseMonth = Number(dataPagamento.slice(5, 7)) - 1;
    const res = simularAmortizacao({
      contratos: contratos.map((c) => ({
        id: c.id,
        label: String(c.label ?? c.nro_contrato ?? c.id),
        nro_contrato: c.nro_contrato,
        titular: String(c.titular ?? ""),
        taxa_am: c.taxa_am === null ? null : Number(c.taxa_am),
        saldo_devedor_em: c.saldo_devedor_em,
      })),
      parcelas: (data?.parcelas ?? [])
        .filter((p) => p.status === "a_pagar" || p.status === "paga_parcial")
        .map((p) => ({
          financiamento_id: p.financiamento_id,
          vencimento: p.vencimento,
          valor_parcela: N(p.valor_parcela),
          saldo_atual: N(p.saldo_atual),
          nro: p.nro,
        })),
      baseYear,
      baseMonth,
      modo: plano.modo,
      valorMensal: plano.valor_mensal,
      tetoMensal: plano.teto_mensal,
      faixas: plano.modo === "escalonado" ? listaDoPlano(plano.faixas) : [],
      aportes: listaDoPlano(plano.aportes),
      ordem: plano.estrategia as OrdemAtaque,
      reinvestir: plano.reinvestir,
    });
    const mes = res.meses[0];
    const novos: Record<string, number> = {};
    for (const c of mes?.compras ?? []) {
      novos[c.contratoId] = Math.ceil(((novos[c.contratoId] ?? 0) + c.custo) * 100) / 100;
    }
    setValores(novos);
    setDist(null);
    const total = Object.values(novos).reduce((s, v) => s + v, 0);
    setDisponivel(Math.round(total * 100) / 100);
    setOrigemPlano(
      `Valores vindos do plano vigente para ${MONTHS[baseMonth]}/${baseYear} — ${descreverOrcamento({
        modo: plano.modo,
        valorMensal: plano.valor_mensal,
        tetoMensal: plano.teto_mensal,
        faixas: listaDoPlano(plano.faixas),
        aportes: listaDoPlano(plano.aportes),
      })}, com o objetivo de ${ESTRATEGIA[plano.estrategia as OrdemAtaque].objetivo}.`,
    );
    if (total <= 0) toast.warning("O plano não manda comprar nenhuma parcela neste mês.");
  };


  const mut = useMutation({
    mutationFn: () =>
      registrarFn({
        data: {
          dataPagamento,
          notes: obs.trim() || null,
          itens: contratos
            .filter((c) => (valores[c.id] ?? 0) > 0)
            .map((c) => ({ financiamentoId: c.id, valorPago: valores[c.id] })),
        },
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["financiamentos"] });
      qc.invalidateQueries({ queryKey: ["financiamentos-parcelas-mes"] });
      qc.invalidateQueries({ queryKey: ["amort-lote-dados"] });
      for (const c of r.contratos) {
        qc.invalidateQueries({ queryKey: ["financiamento", c.id] });
        qc.invalidateQueries({ queryKey: ["financiamento-amortizacoes", c.id] });
      }
      setResultado(r.contratos);
      toast.success(`${r.contratos.length} amortizações registradas`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const podeGravar = totais.contratosComValor > 0 && semQuitar.length === 0 && !mut.isPending;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Amortização em lote</h2>
            <p className="text-xs text-muted-foreground">
              Uma data, vários contratos. Cada contrato vira um registro próprio — redução de prazo.
            </p>
          </div>
          <button onClick={onClose} className="rounded p-1.5 hover:bg-accent"><X className="size-4" /></button>
        </div>

        {resultado ? (
          <div className="space-y-4 px-5 py-5">
            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Lote registrado</div>
              <div className="mt-2 space-y-1 text-xs">
                {resultado.map((c) => (
                  <div key={c.label} className={cn("flex flex-wrap items-baseline gap-x-3", mono)}>
                    <span className="font-sans font-medium">{c.label}</span>
                    <span>{fmtBRL(c.valorPago)}</span>
                    <span className="text-muted-foreground">{c.parcelasQuitadas} parcelas</span>
                    <span className="text-positive">economia {fmtBRL(c.economia)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div>
                <b>{resultado.length} contratos precisam ter o cronograma reimportado do banco antes de fechar o mês.</b>
                <div className="mt-1">{resultado.map((c) => c.label).join(" · ")}</div>
              </div>
            </div>
            <div className="flex justify-end">
              <button onClick={onClose} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">Fechar</button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-3 border-b border-border px-5 py-4 sm:grid-cols-4">
              <div>
                <div className="mb-1 text-xs text-muted-foreground">Data do pagamento</div>
                <input type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)}
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
              </div>
              <div>
                <div className="mb-1 text-xs text-muted-foreground">Valor total disponível (R$)</div>
                <MoneyInput value={disponivel} onCommit={(v) => setDisponivel(Math.round(v * 100) / 100)} className="border-border text-left" />
              </div>
              <div className="sm:col-span-2">
                <div className="mb-1 text-xs text-muted-foreground">Estratégia</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ESTRATEGIAS.map((e) => (
                    <button key={e.value} type="button" onClick={() => setOrdem(e.value)}
                      className={cn("rounded-md border px-2 py-2 text-[11px] font-semibold transition-colors",
                        ordem === e.value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>
                      {e.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">{ESTRATEGIA[ordem].frase}</p>
              </div>
              <div className="flex flex-col justify-end gap-1.5">
                <button onClick={distribuir}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent">
                  <Wand2 className="size-3.5" /> Distribuir
                </button>
                <button onClick={usarPlano} disabled={!plano}
                  title={plano ? "Preenche com o que o plano vigente manda comprar neste mês" : "Salve um plano de amortização para esta unidade antes"}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent disabled:opacity-50">
                  <ClipboardList className="size-3.5" /> Usar o plano deste mês
                </button>
                {!plano && (
                  <span className="text-[10px] leading-tight text-muted-foreground">
                    Não há plano vigente salvo para esta unidade — salve um plano no simulador para usar este atalho.
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground sm:col-span-4">
                A distribuição automática é um ponto de partida — todos os valores continuam editáveis.
              </p>
              {origemPlano && (
                <div className="rounded-md border border-primary/40 bg-primary/10 p-2.5 text-[11px] text-foreground sm:col-span-4">
                  {origemPlano}
                  {plano && plano.estrategia !== ordem && (
                    <> O plano usa um critério diferente do selecionado acima ({ESTRATEGIA[ordem].label}) — valem os valores do plano.</>
                  )}
                </div>
              )}
              {dist && dist.sobra > 0.01 && (
                <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-2.5 text-[11px] text-warning sm:col-span-4">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Sobraram <b className={mono}>{fmtBRL(dist.sobra)}</b> sem alocação
                    {dist.menorCustoRestante !== null
                      ? <>: a parcela aberta mais barata que restou custa {fmtBRL(dist.menorCustoRestante)}, mais do que a sobra.</>
                      : ": não há mais nenhuma parcela em aberto para comprar."}
                  </span>
                </div>
              )}
            </div>


            <div className="overflow-x-auto px-5 py-4">
              {isLoading ? (
                <div className="text-sm text-muted-foreground">Carregando contratos…</div>
              ) : contratos.length === 0 ? (
                <div className="text-sm text-muted-foreground">Nenhum contrato ativo nesta unidade.</div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="p-2 text-left">Contrato</th>
                      <th className="p-2 text-right" title="Taxa implícita no cronograma — é ela que o cálculo usa para precificar e ordenar">Taxa usada a.m.</th>
                      <th className="p-2 text-right" title="Taxa informada no cadastro do contrato">Taxa cadastrada a.m.</th>
                      <th className="p-2 text-right">Parcela</th>
                      <th className="p-2 text-right">Saldo devedor</th>
                      <th className="p-2 text-right">Amortizar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contratos.map((c) => {
                      const v = valores[c.id] ?? 0;
                      const pv = previews[c.id];
                      return (
                        <tr key={c.id} className="border-b border-border/50 align-top">
                          <td className="p-2">
                            <div className="font-medium">{c.label || c.nro_contrato}</div>
                            <div className="text-[11px] text-muted-foreground">{c.titular}</div>
                            {v > 0 && (
                              <div className="mt-1 text-[11px]">
                                {!pv || pv.parcelasQuitadas === 0 ? (
                                  <span className="text-warning">não quita nenhuma parcela em aberto</span>
                                ) : (
                                  <span className="text-muted-foreground">
                                    quita <b className="text-foreground">{pv.parcelasQuitadas}</b> parcelas (nº {pv.primeiroNro} a {pv.ultimoNro}) ·
                                    elimina <span className={mono}>{fmtBRL(pv.somaParcelas)}</span> de parcelas futuras ·
                                    <span className="text-positive"> economia <span className={mono}>{fmtBRL(pv.economiaJuros)}</span></span> ·
                                    novo último vencimento {mmYY(pv.novoUltimoVencimento)}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className={cn("p-2 text-right", mono)}>{pctTxt(N(taxaEfetiva[c.id]))}</td>
                          <td className={cn("p-2 text-right text-muted-foreground", mono)}>{pctTxt(c.taxa_am === null ? null : Number(c.taxa_am))}</td>
                          <td className={cn("p-2 text-right", mono)}>{fmtBRL(parcelaMes(c.id))}</td>
                          <td className={cn("p-2 text-right", mono)}>{fmtBRL(N(c.saldo_devedor))}</td>
                          <td className="p-2 text-right">
                            <div className="w-36 ml-auto">
                              <MoneyInput
                                value={v}
                                onCommit={(x) => { setDist(null); setValores((s) => ({ ...s, [c.id]: Math.round(x * 100) / 100 })); }}
                                className="border-border text-right"
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="space-y-3 border-t border-border px-5 py-4">
              {disponivel > 0 && totais.pago > disponivel + 0.005 && (
                <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <span>A soma digitada ({fmtBRL(totais.pago)}) passa do valor disponível ({fmtBRL(disponivel)}).</span>
                </div>
              )}
              <div className="grid gap-2 rounded-lg border border-border bg-surface p-3 text-sm sm:grid-cols-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Total a pagar</div>
                  <div className={cn("text-base font-semibold", mono)}>{fmtBRL(totais.pago)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Parcelas eliminadas</div>
                  <div className={cn("text-base font-semibold", mono)}>{totais.parcelas}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Economia de juros</div>
                  <div className={cn("text-base font-semibold text-positive", mono)}>{fmtBRL(totais.economia)}</div>
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs text-muted-foreground">Observação (aplicada a todos)</div>
                <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2}
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">
                  Linhas com valor zero são ignoradas. Para “redução de parcela”, use o botão dentro do contrato.
                </span>
                <div className="flex gap-2">
                  <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent">Cancelar</button>
                  <button disabled={!podeGravar} onClick={() => mut.mutate()}
                    className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
                    {mut.isPending ? "Registrando…" : `Registrar ${totais.contratosComValor || ""} amortizações`}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
