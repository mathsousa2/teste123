import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";
import { usePeriod } from "@/components/app/PeriodContext";
import { KpiCard } from "@/components/app/KpiCard";
import { NativeSelect } from "@/components/app/NativeSelect";
import { MoneyInput } from "@/components/app/MoneyInput";
import { getYearEntries, listUnits } from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import { getSimulacaoFinanciamentos } from "@/lib/finance/financiamentos.functions";
import { useMyProfile } from "@/components/app/useMyProfile";
import { listMesesFechados } from "@/lib/finance/freeze.functions";
import { baseDaProjecao, avisoBaseFragil, SEM_BASE_FECHADA } from "@/lib/finance/baseFechada";
import {
  mediaRecorrente,
  avulsosForaDaMedia,
  ressalvaForaDaMedia,
  type EntradaExtraDoMes,
} from "@/lib/finance/recorrencia";
import {
  simularAmortizacao,
  resumoQuitacao,
  ESTRATEGIAS,
  ESTRATEGIA_PADRAO,
  REINVESTIR_PADRAO,
  fraseReinvestimentoCenario,
  type OrdemAtaque,
  type ModoSim,
} from "@/lib/finance/amortizacaoSim";
import { TabelaQuitacoes } from "@/components/finance/TabelaQuitacoes";
import { FaixaResultadoSim } from "@/components/finance/FaixaResultadoSim";
import {
  MONTHS,
  LINHAS_CALCULADAS,
  groupOf,
  calcMonth,
  fmtBRL,
  fmtCompact,
  activeCustomRows,
  type EntriesMap,
} from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries, effectiveMonthlyValue } from "@/lib/finance/combine";
import { cn } from "@/lib/utils";
import {
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_ITEM_STYLE,
  TOOLTIP_LABEL_STYLE,
} from "@/lib/finance/chart-theme";

export const Route = createFileRoute("/_authenticated/contas/projecao")({
  head: () => ({ meta: [{ title: "Projeção — M4 Contas" }] }),
  component: ProjecaoPage,
});

const HORIZONS = [3, 6, 12, 24] as const;
const ORDENS: { key: OrdemAtaque; label: string }[] = ESTRATEGIAS.map((e) => ({
  key: e.value,
  label: e.label,
}));
const ORDEM_LABEL: Record<OrdemAtaque, string> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e.objetivo]),
) as Record<OrdemAtaque, string>;
const ORDEM_AJUDA: Record<OrdemAtaque, string> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e.frase]),
) as Record<OrdemAtaque, string>;
const MODOS: { key: ModoSim; label: string }[] = [
  { key: "valor_fixo", label: "Valor fixo" },
  { key: "teto_saida", label: "Teto de saída" },
];

function mesLabel(y: number | null, m: number | null) {
  if (y === null || m === null) return "—";
  return `${MONTHS[m]}/${y}`;
}

/** Duração em meses do mês base (inclusive) até o mês de quitação (inclusive). */
function duracaoMeses(y: number | null, m: number | null, baseYear: number, baseMonth: number) {
  if (y === null || m === null) return null;
  return y * 12 + m - (baseYear * 12 + baseMonth) + 1;
}
function mesesTxt(n: number | null) {
  if (n === null) return "—";
  return `${n} ${n === 1 ? "mês" : "meses"}`;
}

function ProjecaoPage() {
  const { unit } = usePeriod();
  const unitParam = unit === "ALL" ? null : unit;
  const fetchYear = useServerFn(getYearEntries);
  const fetchUnits = useServerFn(listUnits);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);
  const fetchSimData = useServerFn(getSimulacaoFinanciamentos);
  const { data: profile } = useMyProfile();
  // Sócio-investidor e investidor veem a projeção, não a ferramenta de decisão de dívida.
  const somenteLeitura = !!profile && profile.canEdit === false;

  const [baseYear, setBaseYear] = useState(new Date().getFullYear());
  const [baseMonth, setBaseMonth] = useState(new Date().getMonth());
  const [horizon, setHorizon] = useState<number>(12);
  const [saldoInicial, setSaldoInicial] = useState(0);
  const [amortMensal, setAmortMensal] = useState(0);
  const [modo, setModo] = useState<ModoSim>("valor_fixo");
  const [tetoMensal, setTetoMensal] = useState(0);
  const [ordem, setOrdem] = useState<OrdemAtaque>(ESTRATEGIA_PADRAO);
  const [reinvestir, setReinvestir] = useState<boolean>(REINVESTIR_PADRAO);
  // Interruptor próprio do título resgatado — decisão financeira diferente.
  const [reinvestirCapitalizacao, setReinvestirCapitalizacao] =
    useState<boolean>(REINVESTIR_PADRAO);

  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear(); y++) years.push(y);

  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: () => fetchUnits(),
    staleTime: 60_000,
  });
  const { data: currYear = {} } = useQuery({
    queryKey: ["yearEntries", unitParam, baseYear],
    queryFn: () => fetchYear({ data: { unitId: unitParam, year: baseYear } }),
  });
  const { data: prevYear = {} } = useQuery({
    queryKey: ["yearEntries", unitParam, baseYear - 1],
    queryFn: () => fetchYear({ data: { unitId: unitParam, year: baseYear - 1 } }),
  });
  const { data: extras = [] } = useQuery({
    queryKey: ["extras", unitParam],
    queryFn: () => fetchExtras({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitParam],
    queryFn: () => fetchCustomRows({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });
  // A BASE DA PROJEÇÃO são os meses FECHADOS (resultado_congelado). Mês aberto
  // é mês sendo preenchido — não entra na média, nem com despesa lançada.
  const fetchFechados = useServerFn(listMesesFechados);
  const { data: mesesFechados = [] } = useQuery({
    queryKey: ["mesesFechados", unitParam, baseYear],
    queryFn: () => fetchFechados({ data: { unitId: unitParam, anos: [baseYear - 1, baseYear] } }),
    staleTime: 30_000,
  });
  const { data: simData } = useQuery({
    queryKey: ["simFinanciamentos", unitParam],
    queryFn: () => fetchSimData({ data: { unitId: unitParam } }),
    staleTime: 60_000,
  });

  const temCapitalizacao = useMemo(
    () => (simData?.contratos ?? []).some((c) => (c.capitalizacao ?? 0) > 0),
    [simData],
  );
  const orcamentoInformado = modo === "teto_saida" ? tetoMensal : amortMensal;
  const simAtiva = orcamentoInformado > 0 && !!simData?.parcelas.length;

  const sim = useMemo(() => {
    if (!simData?.parcelas.length) return null;
    const args = {
      contratos: simData.contratos,
      baseYear,
      baseMonth,
      ordem,
      reinvestir,
      reinvestirCapitalizacao,
    };
    const semAmort = simularAmortizacao({
      ...args,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      valorMensal: 0,
      ordem: ESTRATEGIA_PADRAO,
      reinvestir: false,
      reinvestirCapitalizacao: false,
    });
    const comAmort =
      orcamentoInformado > 0
        ? simularAmortizacao({
            ...args,
            parcelas: simData.parcelas.map((p) => ({ ...p })),
            modo,
            valorMensal: amortMensal,
            tetoMensal,
          })
        : null;
    return { semAmort, comAmort };
  }, [
    simData,
    baseYear,
    baseMonth,
    amortMensal,
    tetoMensal,
    modo,
    orcamentoInformado,
    ordem,
    reinvestir,
    reinvestirCapitalizacao,
  ]);

  // O MESMO resumo que alimenta o card do simulador e o PDF — nada recalculado aqui.
  const resumoProjecao = useMemo(() => {
    if (!sim?.comAmort || !simData?.parcelas.length) return null;
    return resumoQuitacao({
      base: sim.semAmort,
      com: sim.comAmort,
      aporteMensal: orcamentoInformado,
      contratos: simData.contratos,
      parcelas: simData.parcelas,
      baseYear,
      baseMonth,
    });
  }, [sim, simData, orcamentoInformado, baseYear, baseMonth]);

  const projection = useMemo(() => {
    // `year`/`month` duplicam y/m só para casar com o contrato de `baseDaProjecao`.
    type Pt = {
      y: number;
      m: number;
      year: number;
      month: number;
      receita: number;
      /** deduções + variáveis + fixos (= receitaBruta − ebitda): o que se repete; D&A, financeiro e caixa ficam fora, e o cronograma volta no loop */
      despesaOp: number;
      despesaTotal: number;
      resultado: number;
      entradas: EntradaExtraDoMes[];
    };
    const series: Pt[] = [];
    for (const y of [baseYear - 1, baseYear]) {
      const src: Record<number, EntriesMap> = y === baseYear ? currYear : prevYear;
      for (let m = 0; m < 12; m++) {
        const d = src[m] || {};
        const ex = extrasByRowForMonth(extras, y, m, unitParam);
        const combined = combineEntries(d, ex.totals, ex.fixed);
        const s = calcMonth(combined, m, activeCustomRows(customRows, y, m));
        // Entradas extras ativas no mês, para separar recorrente de avulso.
        // `resultado` continua sendo o do DRE — o avulso segue inteiro no mês dele.
        const entradas: EntradaExtraDoMes[] = ex.items
          .filter((e) => e.kind === "entrada")
          .map((e) => ({
            id: String(e.id),
            label: e.label,
            valor: effectiveMonthlyValue(e, y, m),
            start_year: e.start_year,
            start_month: e.start_month,
            end_year: e.end_year,
            end_month: e.end_month,
            installments_total: e.installments_total ?? null,
          }));
        series.push({
          y,
          m,
          year: y,
          month: m,
          receita: s.receitaBruta,
          despesaOp: s.receitaBruta - s.ebitda,
          despesaTotal: s.despesaTotal,
          resultado: s.resultado,
          entradas,
        });
      }
    }
    const lastIdx = 12 + baseMonth;
    const janela = series.slice(Math.max(0, lastIdx - 5), lastIdx + 1);
    const base = baseDaProjecao(janela, mesesFechados);
    const recent = base.usados;
    const rotulosBase = recent.map((p) => `${MONTHS[p.m]}/${p.y}`);
    // A média usa só o recorrente: receita operacional dos meses fechados. As
    // entradas extras com vigência voltam mês a mês no loop abaixo (`extraReceita`);
    // o avulso não tem vigência futura, então não é esticado para frente.
    const avgReceita = mediaRecorrente(recent);
    const fora = avulsosForaDaMedia(recent);
    const ressalvaFora = ressalvaForaDaMedia(fora);
    const avgDespesaOp = recent.length
      ? recent.reduce((a, b) => a + b.despesaOp, 0) / recent.length
      : 0;

    const eliminadas = simAtiva ? (sim?.comAmort?.parcelasEliminadas ?? {}) : {};
    const amortPorMes = new Map<string, number>();
    if (simAtiva) {
      for (const m of sim?.comAmort?.meses ?? [])
        amortPorMes.set(`${m.year}-${m.month}`, m.amortizacao);
    }

    type ProjRow = {
      label: string;
      year: number;
      month: number;
      receita: number;
      despesa: number;
      resultado: number;
      amortizacao: number;
    };
    const projected: ProjRow[] = [];
    for (let i = 1; i <= horizon; i++) {
      const abs = baseMonth + i;
      const projMonth = ((abs % 12) + 12) % 12;
      const projYear = baseYear + Math.floor(abs / 12);
      const ex = extrasByRowForMonth(extras, projYear, projMonth, unitParam);
      // As parcelas do cronograma são linhas SINTÉTICAS (não estão em `ex.items`):
      // por isso lemos direto dos totais do mês. Chegam desdobradas: `juros_fin` é
      // despesa financeira (entra no resultado); `principal` é caixa (não entra).
      const finJuros = ex.totals["juros_fin"] ?? 0;
      const finPrincipal = ex.totals["principal"] ?? 0;
      const finParcela = finJuros + finPrincipal;
      const extraAmort = ex.totals["amortizacao_extra"] ?? 0;
      let extraDespesa = 0;
      let extraReceita = 0;
      let extraCaixa = 0;
      for (const e of ex.items) {
        // já contabilizados acima via ex.totals
        if (LINHAS_CALCULADAS.has(e.row_id)) continue;
        const v = effectiveMonthlyValue(e, projYear, projMonth);
        if (e.kind === "entrada") extraReceita += v;
        // CAPEX (grupo `caixa`) sai do caixa, mas não é despesa — não entra no resultado projetado
        else if (groupOf(e.row_id)?.papel === "caixa") extraCaixa += v;
        else extraDespesa += v;
      }
      const receita = avgReceita + extraReceita;
      // Parcelas eliminadas pela simulação somem do futuro. `parcelasEliminadas` guarda a PARCELA
      // inteira, sem desdobro por contrato: o corte é rateado na proporção juros/principal do mês.
      const key = `${projYear}-${projMonth}`;
      const corte = Math.min(finParcela, eliminadas[key] ?? 0);
      const corteJuros = finParcela > 0 ? corte * (finJuros / finParcela) : 0;
      const cortePrincipal = corte - corteJuros;
      const despesa = avgDespesaOp + extraDespesa + (finJuros - corteJuros);
      projected.push({
        label: `${MONTHS[projMonth]}/${String(projYear).slice(2)}`,
        year: projYear,
        month: projMonth,
        receita,
        despesa,
        resultado: receita - despesa,
        // tudo o que sai do caixa abaixo da linha: amortização da simulação, principal do cronograma,
        // amortização extra e CAPEX — a coluna «Abaixo da linha» carrega o conjunto, com o mesmo nome do
        // grupo `caixa` do SCHEMA e da seção de Lançamentos (uma voz, §2 do CLAUDE.md)
        amortizacao: (amortPorMes.get(key) ?? 0) + (finPrincipal - cortePrincipal) + extraAmort + extraCaixa,
      });
    }

    const realTailSrc = series.slice(Math.max(0, lastIdx - 5), lastIdx + 1);
    const realTail = realTailSrc.map((p) => ({
      label: `${MONTHS[p.m]}/${String(p.y).slice(2)}`,
      resultado: p.resultado,
    }));

    const chartData: { label: string; Real: number | null; Proj: number | null }[] = [
      ...realTail.map((p) => ({ label: p.label, Real: p.resultado, Proj: null as number | null })),
      ...projected.map((p) => ({ label: p.label, Real: null as number | null, Proj: p.resultado })),
    ];
    if (realTail.length > 0) {
      chartData[realTail.length - 1].Proj = realTail[realTail.length - 1].resultado;
    }

    const projTotal = projected.reduce((s, p) => s + p.resultado, 0);
    return {
      avgReceita,
      avgDespesaOp,
      projTotal,
      chartData,
      // Sem mês fechado não existe projeção: não devolvemos zeros disfarçados.
      projMonths: base.semBase ? [] : projected,
      semBase: base.semBase,
      fragil: base.fragil,
      mesesNaBase: base.quantidade,
      rotulosBase,
      ressalvaFora,
    };
  }, [
    currYear,
    prevYear,
    extras,
    customRows,
    baseYear,
    baseMonth,
    horizon,
    unitParam,
    sim,
    simAtiva,
    mesesFechados,
  ]);

  // Qualidade da base do DRE: quantas linhas de monthly_entries cada um dos 6
  // meses da janela tem.
  // ARMADILHA: `qualidade.suficientes` NÃO é trava e NÃO entra em cálculo nenhum
  // — conta linhas preenchidas, só para o aviso. Quem define a base da média é
  // `baseDaProjecao` (meses FECHADOS em resultado_congelado). Não confunda os dois.
  const qualidade = useMemo(() => {
    const counts: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const abs = 12 + baseMonth - i;
      const y = abs >= 12 ? baseYear : baseYear - 1;
      const m = ((abs % 12) + 12) % 12;
      const src: Record<number, EntriesMap> = y === baseYear ? currYear : prevYear;
      const map = src[m] || {};
      counts.push(Object.values(map).filter((v) => Number(v) !== 0).length);
    }
    const comDados = counts.filter((c) => c > 0);
    const ordenado = [...comDados].sort((a, b) => a - b);
    const mediana = ordenado.length
      ? ordenado.length % 2
        ? ordenado[(ordenado.length - 1) / 2]
        : (ordenado[ordenado.length / 2 - 1] + ordenado[ordenado.length / 2]) / 2
      : 0;
    const suficientes = counts.filter((c) => c > 0 && c >= mediana * 0.5).length;
    const algumFraco = counts.some((c) => c > 0 && c < mediana * 0.5);
    return { suficientes, alerta: comDados.length < 3 || algumFraco };
  }, [currYear, prevYear, baseYear, baseMonth]);

  const cashflow = useMemo(() => {
    let running = saldoInicial;
    const chart = projection.projMonths.map((p) => {
      running += p.resultado - p.amortizacao;
      return { label: p.label, saldo: running };
    });
    const saldoFim = chart.length ? chart[chart.length - 1].saldo : saldoInicial;
    const menor = chart.reduce((min, c) => (c.saldo < min.saldo ? c : min), {
      label: "início",
      saldo: saldoInicial,
    });
    return { chart, saldoFim, menor };
  }, [projection.projMonths, saldoInicial]);

  const dividaChart = useMemo(() => {
    if (!simAtiva || !sim?.comAmort) return [];
    const semMap = new Map(sim.semAmort.meses.map((m) => [`${m.year}-${m.month}`, m.saldoDevedor]));
    const comMap = new Map(sim.comAmort.meses.map((m) => [`${m.year}-${m.month}`, m.saldoDevedor]));
    const keys = [
      ...new Set([...sim.semAmort.meses, ...sim.comAmort.meses].map((m) => `${m.year}-${m.month}`)),
    ];
    keys.sort((a, b) => {
      const [ay, am] = a.split("-").map(Number);
      const [by, bm] = b.split("-").map(Number);
      return ay * 12 + am - (by * 12 + bm);
    });
    return keys.map((k) => {
      const [y, m] = k.split("-").map(Number);
      return {
        label: `${MONTHS[m]}/${String(y).slice(2)}`,
        "Sem amortizar": semMap.get(k) ?? 0,
        "Com amortização": comMap.get(k) ?? 0,
      };
    });
  }, [sim, simAtiva]);

  const economia = simAtiva && sim?.comAmort ? sim.semAmort.totalPago - sim.comAmort.totalPago : 0;
  const antecipacao =
    simAtiva && sim?.comAmort && sim.comAmort.fimYear !== null && sim.semAmort.fimYear !== null
      ? sim.semAmort.fimYear * 12 +
        (sim.semAmort.fimMonth ?? 0) -
        (sim.comAmort.fimYear * 12 + (sim.comAmort.fimMonth ?? 0))
      : 0;

  const unitMeta =
    unit === "ALL"
      ? { name: "Consolidado", color: "var(--primary)" }
      : units.find((u) => u.id === unit);

  async function doExport(kind: "xlsx" | "pdf") {
    try {
      const mod = await import("@/lib/finance/export-data");
      const rows = mod.buildProjectionRows(
        projection.projMonths.map((p) => ({
          month: p.label,
          Receita: p.receita,
          Despesa: p.despesa,
          Amortizacao: p.amortizacao,
          isProj: true,
        })),
      );
      const title =
        `Projeção ${unitMeta?.name ?? ""} — ${MONTHS[baseMonth]}/${baseYear} +${horizon}m`.trim();
      const file = `Projecao_${(unitMeta?.name ?? "GLM").replace(/\s+/g, "_")}_${baseYear}-${String(baseMonth + 1).padStart(2, "0")}_${horizon}m`;
      if (kind === "xlsx") {
        await mod.exportRowsXlsx({
          title,
          sheetName: `Projeção`,
          rows,
          fileName: `${file}.xlsx`,
          colWidths: [12, 16, 16, 16, 16, 14],
        });
      } else {
        await mod.exportRowsPdf({
          title,
          subtitle: `Base ${MONTHS[baseMonth]}/${baseYear} · horizonte ${horizon} meses${simAtiva ? ` · ${modo === "teto_saida" ? `teto de saída ${fmtBRL(tetoMensal)}/mês` : `amortizando ${fmtBRL(amortMensal)}/mês`} (${ORDEM_LABEL[ordem]}${modo === "valor_fixo" && reinvestir ? ", reinvestindo" : ""})` : ""} · gerado em ${new Date().toLocaleDateString("pt-BR")}`,
          rows,
          fileName: `${file}.pdf`,
          orientation: "portrait",
        });
      }
      toast.success("Exportado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-semibold">
            Projeção — <span style={{ color: unitMeta?.color as string }}>{unitMeta?.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Projeção a partir de{" "}
            <span className="text-foreground font-medium">
              {MONTHS[baseMonth]}/{baseYear}
            </span>{" "}
            · {horizon} meses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => doExport("xlsx")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40"
          >
            <FileSpreadsheet className="size-3.5" /> Excel
          </button>
          <button
            onClick={() => doExport("pdf")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40"
          >
            <Download className="size-3.5" /> PDF
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-semibold mb-3">Base e horizonte</h3>
        <div className="flex flex-wrap items-end gap-5">
          <div className="flex items-end gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                A partir de
              </div>
              <div className="flex items-center gap-2">
                <NativeSelect
                  size="sm"
                  wrapperClassName="w-[120px]"
                  value={String(baseMonth)}
                  onChange={(e) => setBaseMonth(Number(e.target.value))}
                  aria-label="Mês base"
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  size="sm"
                  wrapperClassName="w-[88px]"
                  className="font-mono"
                  value={String(baseYear)}
                  onChange={(e) => setBaseYear(Number(e.target.value))}
                  aria-label="Ano base"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
              Projetar
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-md border border-border overflow-hidden">
                {HORIZONS.map((h, i) => {
                  const active = horizon === h;
                  return (
                    <button
                      key={h}
                      onClick={() => setHorizon(h)}
                      className={cn(
                        "px-3 py-1.5 text-xs font-medium transition-colors",
                        i > 0 && "border-l border-border",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                      )}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-muted-foreground">meses</span>
            </div>
          </div>
        </div>
      </div>

      {projection.semBase ? (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">
          {SEM_BASE_FECHADA}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Receita média/mês" value={fmtBRL(projection.avgReceita)} />
            <KpiCard
              label="Despesa op. média/mês"
              value={fmtBRL(projection.avgDespesaOp)}
              tone="negative"
            />
            <KpiCard
              label={`Resultado projetado · ${horizon}m`}
              value={fmtBRL(projection.projTotal)}
              tone={projection.projTotal >= 0 ? "positive" : "negative"}
            />
            <KpiCard
              label="Média/mês projetada"
              value={fmtBRL(horizon > 0 ? projection.projTotal / horizon : 0)}
              tone={projection.projTotal >= 0 ? "positive" : "negative"}
            />
          </div>
          {/* Dizer QUAIS meses entraram, não só quantos. */}
          <p className="text-xs text-muted-foreground">
            Base: {projection.mesesNaBase}{" "}
            {projection.mesesNaBase === 1 ? "mês fechado" : "meses fechados"} —{" "}
            {projection.rotulosBase.join(" · ")}.
            {projection.fragil && (
              <span className="text-warning"> {avisoBaseFragil(projection.mesesNaBase)}</span>
            )}
            {projection.ressalvaFora && (
              <span className="block mt-1">{projection.ressalvaFora}</span>
            )}
          </p>
        </>
      )}

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-semibold mb-2">Resultado — real vs projetado</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={projection.chartData} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
            <YAxis
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => fmtCompact(Number(v))}
            />
            <Tooltip
              contentStyle={TOOLTIP_CONTENT_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              formatter={(v: number) => fmtBRL(v)}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Line
              dataKey="Real"
              name="Real"
              stroke="var(--positive)"
              strokeWidth={2.5}
              dot={false}
              connectNulls
            />
            <Line
              dataKey="Proj"
              name="Projetado"
              stroke="var(--positive)"
              strokeWidth={2.5}
              strokeDasharray="6 5"
              dot={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        {projection.semBase ? (
          <div className="mb-3 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            {SEM_BASE_FECHADA}
          </div>
        ) : projection.fragil ? (
          <div className="mb-3 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            {avisoBaseFragil(projection.mesesNaBase)} O simulador de amortização, em Financiamentos,
            não depende disso.
          </div>
        ) : qualidade.alerta ? (
          <div className="mb-3 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            Alguns dos meses fechados usados na média têm poucos lançamentos — os valores projetados
            de receita, despesa e resultado podem ser frágeis.
          </div>
        ) : null}
        {!somenteLeitura && (
          <div className="mb-3">
            <Link
              to="/contas/cadastros"
              search={{ fin: "1" }}
              hash="simulador-amortizacao"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:border-foreground/40"
            >
              Abrir simulador de amortização
            </Link>
          </div>
        )}
        <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
          <div>
            <h3 className="font-display text-sm font-semibold">Projeção de fluxo de caixa</h3>
            <p className="text-xs text-muted-foreground">
              Saldo acumulado a partir do caixa inicial · estimado.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-[180px]">
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                Saldo inicial (caixa)
              </div>
              <MoneyInput value={saldoInicial} onCommit={setSaldoInicial} />
            </div>
            {!somenteLeitura && (
              <>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                    Modo
                  </div>
                  <div className="inline-flex rounded-md border border-border overflow-hidden">
                    {MODOS.map((o, i) => (
                      <button
                        key={o.key}
                        onClick={() => setModo(o.key)}
                        className={cn(
                          "px-3 py-1.5 text-xs font-medium transition-colors",
                          i > 0 && "border-l border-border",
                          modo === o.key
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="w-[180px]">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                    {modo === "teto_saida" ? "Teto de saída/mês" : "Amortizar por mês"}
                  </div>
                  {modo === "teto_saida" ? (
                    <MoneyInput value={tetoMensal} onCommit={setTetoMensal} />
                  ) : (
                    <MoneyInput value={amortMensal} onCommit={setAmortMensal} />
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {modo === "teto_saida"
                      ? "Parcelas + amortização somam no máximo este valor."
                      : "Valor extra amortizado todo mês."}
                  </p>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                    Ordem de ataque
                  </div>
                  <div className="inline-flex flex-wrap rounded-md border border-border overflow-hidden">
                    {ORDENS.map((o, i) => (
                      <button
                        key={o.key}
                        onClick={() => setOrdem(o.key)}
                        className={cn(
                          "px-3 py-1.5 text-xs font-medium transition-colors",
                          i > 0 && "border-l border-border",
                          ordem === o.key
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 max-w-[420px]">
                    {ORDEM_AJUDA[ordem]}
                  </p>
                </div>
                <label
                  className={cn(
                    "flex items-center gap-2 text-xs text-muted-foreground pb-1.5 cursor-pointer",
                    modo === "teto_saida" && "opacity-40 pointer-events-none",
                  )}
                >
                  <input
                    type="checkbox"
                    disabled={modo === "teto_saida"}
                    checked={reinvestir}
                    onChange={(e) => setReinvestir(e.target.checked)}
                    className="size-3.5 accent-[var(--primary)]"
                  />
                  Reinvestir as parcelas liberadas
                </label>
                {temCapitalizacao && (
                  <label
                    className={cn(
                      "flex items-center gap-2 text-xs text-muted-foreground pb-1.5 cursor-pointer",
                      modo === "teto_saida" && "opacity-40 pointer-events-none",
                    )}
                    data-testid="proj-check-reinvestir-capitalizacao"
                  >
                    <input
                      type="checkbox"
                      disabled={modo === "teto_saida"}
                      checked={reinvestirCapitalizacao}
                      onChange={(e) => setReinvestirCapitalizacao(e.target.checked)}
                      className="size-3.5 accent-[var(--primary)]"
                    />
                    Reinvestir a capitalização resgatada
                  </label>
                )}
              </>
            )}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={cashflow.chart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
            <YAxis
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => fmtCompact(Number(v))}
            />
            <Tooltip
              contentStyle={TOOLTIP_CONTENT_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              formatter={(v: number) => fmtBRL(v)}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Area
              dataKey="saldo"
              name="Saldo acumulado"
              stroke="var(--positive)"
              fill="var(--positive)"
              fillOpacity={0.15}
              strokeWidth={2.5}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <KpiCard
            label="Saldo projetado (fim)"
            value={fmtBRL(cashflow.saldoFim)}
            tone={cashflow.saldoFim >= 0 ? "positive" : "negative"}
          />
          <KpiCard
            label={`Menor saldo · ${cashflow.menor.label}`}
            value={fmtBRL(cashflow.menor.saldo)}
            tone={cashflow.menor.saldo >= 0 ? "positive" : "negative"}
          />
        </div>
        {cashflow.menor.saldo < 0 && (
          <div className="mt-3 flex items-center gap-2 text-xs text-warning border border-warning/40 bg-warning/10 rounded-md px-3 py-2">
            <span>⚠️</span> O caixa fica negativo em {cashflow.menor.label} (
            {fmtBRL(cashflow.menor.saldo)}). Reveja investimentos ou antecipações nesse período.
          </div>
        )}
      </div>

      {simAtiva && sim?.comAmort && (
        <>
          {/* MESMA peça do simulador: juros evitados, capitalização não corrigida
              e economia líquida — nunca uma segunda faixa com outros rótulos. */}
          <FaixaResultadoSim
            com={sim.comAmort}
            sem={sim.semAmort}
            resumo={resumoProjecao}
            baseYear={baseYear}
            baseMonth={baseMonth}
            reinvestir={modo !== "teto_saida" && reinvestirCapitalizacao}
          />

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <KpiCard
              label="Saída no 1º mês"
              value={fmtBRL(sim.comAmort.saidaPrimeiroMes)}
              tone="negative"
              hint="Parcelas + amortização"
            />
            <KpiCard
              label="Saída média/mês"
              value={fmtBRL(sim.comAmort.saidaMedia)}
              tone="negative"
              hint="Média ao longo de todo o plano"
            />
            <KpiCard
              label="Total amortizado"
              value={fmtBRL(sim.comAmort.totalAmortizado)}
              hint="Dinheiro usado para comprar parcelas futuras"
            />
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border">
              <h3 className="font-display text-sm font-semibold">
                Alívio do caixa — linha do tempo
              </h3>
              <p className="text-xs text-muted-foreground">
                Quando cada contrato morre e para quanto cai a parcela mensal.
              </p>
            </div>
            {sim.comAmort.quitacoes.map((q) => (
              <div
                key={q.id}
                className="px-4 py-2 text-sm border-b border-border/30 flex items-baseline gap-2 flex-wrap"
              >
                <span className="font-mono text-positive w-[90px]">
                  {mesLabel(q.quitadoYear, q.quitadoMonth)}
                </span>
                <span className="font-medium truncate">{q.label}</span>
                <span className="text-muted-foreground">quitado — parcela cai para</span>
                <span className="font-mono text-foreground">{fmtBRL(q.parcelaDepois)}/mês</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Estratégia:{" "}
            {modo === "teto_saida" ? (
              <>
                mantendo a saída mensal com financiamento em até{" "}
                <span className="text-foreground font-medium">{fmtBRL(tetoMensal)}</span> (o que
                sobra depois das parcelas do mês vira amortização)
              </>
            ) : (
              <>
                amortizando{" "}
                <span className="text-foreground font-medium">{fmtBRL(amortMensal)}</span> por mês
              </>
            )}
            , com o objetivo de{" "}
            <span className="text-foreground font-medium">{ORDEM_LABEL[ordem]}</span>
            {modo === "valor_fixo" && (reinvestir || (reinvestirCapitalizacao && temCapitalizacao))
              ? `, e ${fraseReinvestimentoCenario(reinvestir, reinvestirCapitalizacao && temCapitalizacao).replace(/^R/, "r")}`
              : ""}
            . A amortização sai do caixa, mas não entra no resultado — ela reduz dívida, não é
            despesa.
          </p>

          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-display text-sm font-semibold mb-2">Saldo devedor</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={dividaChart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
                <YAxis
                  stroke="var(--muted-foreground)"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => fmtCompact(Number(v))}
                />
                <Tooltip
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(v: number) => fmtBRL(v)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line dataKey="Sem amortizar" stroke="var(--chart-3)" strokeWidth={2.5} dot={false} />
                <Line dataKey="Com amortização" stroke="var(--primary)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <TabelaQuitacoes linhas={sim.comAmort.quitacoes} />
        </>
      )}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div
          className={cn(
            "grid px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border",
            simAtiva
              ? "grid-cols-[110px_1fr_1fr_1fr_1fr_120px]"
              : "grid-cols-[110px_1fr_1fr_1fr_120px]",
          )}
        >
          <div>Mês</div>
          <div className="text-right">Receita</div>
          <div className="text-right">Despesa</div>
          <div className="text-right">Resultado</div>
          {simAtiva && (
            <div className="text-right">
              Abaixo da linha
              {/* o que a coluna soma — em caixa normal, para não virar um segundo cabeçalho. Medido com a
                  fonte (revisão 2e): 156 px a 10 px; a coluna `1fr` é (largura − 302)/4, então uma linha a
                  partir de 926 px, duas em 768 px («principal · amortização» / «· CAPEX»), três só abaixo de
                  741 px — onde o próprio cabeçalho e as células de dinheiro já quebram. Nada clipa: a célula
                  cresce. Se um dia se quiser uma linha sempre, é `hidden lg:block` aqui. */}
              <div className="text-[10px] normal-case tracking-normal text-muted-foreground">
                principal · amortização · CAPEX
              </div>
            </div>
          )}
          <div className="text-right">Status</div>
        </div>
        {projection.projMonths.map((r) => (
          <div
            key={r.label}
            className={cn(
              "grid px-4 py-1.5 text-sm border-b border-border/30 bg-primary/5",
              simAtiva
                ? "grid-cols-[110px_1fr_1fr_1fr_1fr_120px]"
                : "grid-cols-[110px_1fr_1fr_1fr_120px]",
            )}
          >
            <div className="font-medium">{r.label}</div>
            <div className="text-right font-mono">{fmtBRL(r.receita)}</div>
            <div className="text-right font-mono text-muted-foreground">{fmtBRL(r.despesa)}</div>
            <div
              className={cn(
                "text-right font-mono",
                r.resultado >= 0 ? "text-positive" : "text-warning",
              )}
            >
              {fmtBRL(r.resultado)}
            </div>
            {simAtiva && (
              <div className="text-right font-mono text-warning">
                {r.amortizacao > 0 ? fmtBRL(r.amortizacao) : "—"}
              </div>
            )}
            <div className="text-right text-[11px] uppercase tracking-wider text-primary">
              Projetado
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
