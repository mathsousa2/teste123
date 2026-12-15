import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line, LabelList,
} from "recharts";
import { TrendingUp, TrendingDown, Building2, ChevronDown, Calendar, Lock, FileOutput, Download, Eye, Hourglass, Users } from "lucide-react";
import { toast } from "sonner";
import { usePeriod } from "@/components/app/PeriodContext";

import { NativeSelect } from "@/components/app/NativeSelect";
import { KpiCard } from "@/components/app/KpiCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useMyProfile } from "@/components/app/useMyProfile";
import { getYearEntries, listUnits } from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import { getMyUnitParticipation, getPreviewInvestor } from "@/lib/finance/users.functions";
import { getMesesFechadosComSnapshot, type MesFechadoComSnapshot } from "@/lib/finance/freeze.functions";
import { somarSnapshots, type Snapshot } from "@/lib/finance/fechamento/snapshot";
import { SCHEMA, GRUPOS_DESPESA, MONTHS, MONTHS_FULL, calcMonth, activeCustomRows, fmtBRL, fmtCompact, type EntriesMap, type DreRow } from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries } from "@/lib/finance/combine";
import { CHART_PALETTE, TOOLTIP_CONTENT_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "@/lib/finance/chart-theme";
import { exportSummaryPdf, exportSheetsXlsx, type SummarySection } from "@/lib/finance/export-data";

/**
 * O PORTAL DO INVESTIDOR — leva 4 da DRE por natureza (15/09/2026), sobre o mockup
 * `tela-teste-portal-investidor` e as decisões dos registros 1609/1615/1621/1626.
 *
 * O que o portal lê é o SNAPSHOT do fechamento (`fechamento/snapshot.ts`, migration 0060): quando
 * a gestão fecha o mês, o servidor grava a DRE e a DFC na linha da unidade em `resultado_congelado`
 * — o investidor não pode calcular o caixa (as tabelas do banco são só de admin) e o número que ele
 * vê não muda depois. Mês fechado ANTES do registro do caixa (os três de junho/2026 — `mes = 5`,
 * 0-indexed, fechados em 06/07): a DRE sai das entries, como sempre saiu; o caixa é «não medido» e o
 * distribuível é «—», nunca zero (§3). ⚠️ Dois estados de «caixa não medido», e a tela os separa:
 * sem snapshot (reabrir e fechar de novo grava) × snapshot gravado com o caixa null (sem conta ou sem
 * extrato no fechamento — reabrir sem importar o extrato grava null outra vez).
 *
 * Os papéis: `viewer` (investidor) vê «Seu resultado» e «Seu distribuível» sem os números do
 * caixa (o hint diz o critério); `socio_investidor` vê também o bloco «Caixa da unidade» e a curva
 * de caixa na evolução (decisão 1615). Só meses FECHADOS, como sempre: o mês em andamento mostra
 * «aguardando fechamento» (decisão 1626). O override do resultado e o congelamento SAÍRAM (1626).
 *
 * Saídas da régua, ditas: as cores cravadas (`#eaa53a`, `#f3c87a`, `text-primary` nos chips a
 * 2,76:1) viraram token — âmbar em `color-mix(--warning)`, chips com fundo tênue e `text-foreground`
 * (a receita da design-m4, 9,88:1). A Evolução aparece também no modo «mês» (últimos 12 meses
 * fechados) — decisão de mostrar, como o mockup. Os gráficos e o detalhamento ficaram como estavam.
 */

function miniPie(slices: { color: string; value: number }[]): string {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return "var(--muted)";
  let acc = 0;
  const stops = slices.map((s) => {
    const from = (acc / total) * 100; acc += s.value; const to = (acc / total) * 100;
    return `${s.color} ${from}% ${to}%`;
  }).join(", ");
  return `conic-gradient(${stops})`;
}

/** chip de identidade: fundo tênue + text-foreground (a receita da skill, 9,88:1) — no lugar do text-primary a 2,76:1 */
function Chip({ children, tone = "primary", icon: Icon }: { children: React.ReactNode; tone?: "primary" | "muted" | "warning" | "positive"; icon?: React.ComponentType<{ className?: string }> }) {
  const cor = tone === "primary" ? "var(--primary)" : tone === "warning" ? "var(--warning)" : tone === "positive" ? "var(--positive)" : "var(--muted-foreground)";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-foreground" style={{ background: `color-mix(in srgb, ${cor} 18%, var(--card))` }}>
      {Icon && <Icon className="size-3.5" />}{children}
    </span>
  );
}

const dataBrDe = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/** Os 12 meses que terminam em (year, month), do mais antigo ao mais novo. */
function ultimos12(year: number, month: number): { y: number; m: number }[] {
  const out: { y: number; m: number }[] = [];
  let y = year, m = month;
  for (let i = 0; i < 12; i++) {
    out.unshift({ y, m });
    m--;
    if (m < 0) { m = 11; y--; }
  }
  return out;
}

export const Route = createFileRoute("/_authenticated/contas/portal")({
  head: () => ({ meta: [{ title: "Portal do Investidor — M4 Contas" }] }),
  validateSearch: (s: Record<string, unknown>): { as?: string } => ({ as: typeof s.as === "string" ? s.as : undefined }),
  component: PortalPage,
});

type Mode = "month" | "range" | "year";
/** decisão de 15/09: o caixa é do sócio-investidor; o investidor (papel `viewer`) vê o distribuível, não o caixa */
type Papel = "socio" | "investidor";

/** O que o portal sabe de um mês: o estado do fechamento e o snapshot, quando há. */
type Fechamento = Pick<MesFechadoComSnapshot, "fechado" | "snapshot" | "snapshotEm">;

function PortalPage() {
  const { unit, year, month, setYear, setMonth } = usePeriod();
  const { data: profile } = useMyProfile();
  const navigate = useNavigate();
  const { as: previewUserId } = Route.useSearch();
  const isAdmin = profile?.role === "admin";
  const previewActive = Boolean(previewUserId) && isAdmin;
  const [mode, setMode] = useState<Mode>("month");
  const [fromY, setFromY] = useState(year);
  const [fromM, setFromM] = useState(0);
  const [toY, setToY] = useState(year);
  const [toM, setToM] = useState(month);
  const [openDespesa, setOpenDespesa] = useState(false);
  const [openReceita, setOpenReceita] = useState(false);
  const [chartView, setChartView] = useState<"desp" | "fat" | "rxd">("desp");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBlocks, setExportBlocks] = useState({
    resumo: true,
    participacao: true,
    caixa: true,
    despesas: true,
    faturamento: true,
    evolucao: false,
    detalheDespesas: false,
    indicadores: true,
  });
  const [exportFormat, setExportFormat] = useState<"pdf" | "xlsx" | "csv">("pdf");
  const [chartsOpen, setChartsOpen] = useState(false);
  const [fdrOpen, setFdrOpen] = useState(false);
  const [evoOpen, setEvoOpen] = useState(false);
  const [kpisOpen, setKpisOpen] = useState(false);

  const fetchYear = useServerFn(getYearEntries);
  const fetchUnits = useServerFn(listUnits);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);
  const fetchPart = useServerFn(getMyUnitParticipation);
  const fetchFechados = useServerFn(getMesesFechadosComSnapshot);
  const fetchPreview = useServerFn(getPreviewInvestor);

  const { data: previewData } = useQuery({
    queryKey: ["previewInvestor", previewUserId],
    queryFn: () => fetchPreview({ data: { userId: previewUserId as string } }),
    enabled: previewActive,
    staleTime: 60_000,
  });

  const unitParam = unit === "ALL" ? null : unit;
  const { data: units = [] } = useQuery({
    queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000,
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
  const { data: participation = {} } = useQuery<Record<string, number>>({
    queryKey: ["myUnitParticipation"],
    queryFn: () => fetchPart(),
    staleTime: 60_000,
  });
  const effParticipation = previewActive ? (previewData?.participation ?? {}) : participation;
  const effDisplayName = previewActive ? (previewData?.displayName ?? "") : (profile?.display_name ?? "");
  // O papel decide o que se mostra: o caixa é do sócio-investidor (1615). Na pré-visualização, o do investidor visto.
  const effRole = previewActive ? previewData?.role : profile?.role;
  const papel: Papel = effRole === "socio_investidor" ? "socio" : "investidor";
  const socio = papel === "socio";

  // Período efetivo (mês/ano início e fim)
  const period = useMemo(() => {
    if (mode === "month") return { sY: year, sM: month, eY: year, eM: month };
    if (mode === "year") return { sY: year, sM: 0, eY: year, eM: 11 };
    // range — normaliza se invertido
    const a = fromY * 12 + fromM;
    const b = toY * 12 + toM;
    if (a <= b) return { sY: fromY, sM: fromM, eY: toY, eM: toM };
    return { sY: toY, sM: toM, eY: fromY, eM: fromM };
  }, [mode, year, month, fromY, fromM, toY, toM]);

  // Lista de (y,m) no intervalo
  const monthsInRange = useMemo(() => {
    const arr: { y: number; m: number }[] = [];
    let y = period.sY, m = period.sM;
    while (y < period.eY || (y === period.eY && m <= period.eM)) {
      arr.push({ y, m });
      m++;
      if (m > 11) { m = 0; y++; }
    }
    return arr;
  }, [period]);

  // A Evolução: no modo «mês», os últimos 12 meses até o mês do filtro; senão, o próprio intervalo.
  const monthsForTrend = useMemo(
    () => (mode === "month" ? ultimos12(year, month) : monthsInRange),
    [mode, year, month, monthsInRange],
  );

  // Tudo que precisa ser lido: o intervalo e a evolução (os dois podem atravessar anos)
  const monthsToFetch = useMemo(() => {
    const seen = new Set<string>();
    const out: { y: number; m: number }[] = [];
    for (const x of [...monthsInRange, ...monthsForTrend]) {
      const k = `${x.y}-${x.m}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(x);
    }
    return out;
  }, [monthsInRange, monthsForTrend]);

  const yearsNeeded = useMemo(() => {
    const set = new Set<number>();
    for (const { y } of monthsToFetch) set.add(y);
    return Array.from(set).sort();
  }, [monthsToFetch]);

  const yearQueries = useQueries({
    queries: yearsNeeded.map((y) => ({
      queryKey: ["yearEntries", unitParam, y],
      queryFn: () => fetchYear({ data: { unitId: unitParam, year: y } }),
    })),
  });
  const byYear: Record<number, Record<number, EntriesMap>> = {};
  yearsNeeded.forEach((y, i) => { byYear[y] = (yearQueries[i].data as Record<number, EntriesMap>) || {}; });

  // Combina extras por mês de cada ano
  const combinedByYear = useMemo(() => {
    const out: Record<number, Record<number, EntriesMap>> = {};
    for (const y of yearsNeeded) {
      out[y] = {};
      for (let m = 0; m < 12; m++) {
        const d = (byYear[y] || {})[m] || {};
        const ex = extrasByRowForMonth(extras, y, m, unit === "ALL" ? null : unit);
        out[y][m] = combineEntries(d, ex.totals, ex.fixed);
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearsNeeded.join(","), extras, unit, JSON.stringify(byYear)]);

  // Fechamentos por ano (somente quando uma unidade está selecionada — a linha é da unidade)
  const monthsByYear = useMemo(() => {
    const out = new Map<number, number[]>();
    for (const { y, m } of monthsToFetch) {
      const arr = out.get(y) ?? [];
      arr.push(m);
      out.set(y, arr);
    }
    return Array.from(out.entries()).map(([y, months]) => ({ y, months: months.sort((a, b) => a - b) }));
  }, [monthsToFetch]);

  const fechamentoQueries = useQueries({
    queries: monthsByYear.map(({ y, months }) => ({
      queryKey: ["mesesFechadosComSnapshot", unitParam, y, months.join(",")],
      queryFn: () => fetchFechados({ data: { unitId: unitParam as string, year: y, months } }),
      enabled: unit !== "ALL",
      staleTime: 30_000,
    })),
  });

  const fechamentoByYM = useMemo(() => {
    const map = new Map<string, Fechamento>();
    monthsByYear.forEach(({ y }, i) => {
      const rows = (fechamentoQueries[i]?.data as MesFechadoComSnapshot[] | undefined) ?? [];
      for (const r of rows) map.set(`${y}-${r.month}`, { fechado: r.fechado, snapshot: r.snapshot, snapshotEm: r.snapshotEm });
    });
    return map;
  }, [monthsByYear, fechamentoQueries.map((q) => q.dataUpdatedAt).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trata "ALL" como sem trava (sem linha de unidade); em unidade específica, um mês só entra em
  // qualquer total/gráfico se estiver FECHADO.
  const monthIncluded = (y: number, m: number) =>
    unit === "ALL" ? true : (fechamentoByYM.get(`${y}-${m}`)?.fechado ?? false);

  /**
   * O mês como o portal o lê: o SNAPSHOT quando o fechamento o gravou (uma fonte, os quatro da DRE
   * e os do caixa); senão — mês fechado antes do registro do caixa, ou o consolidado — a DRE sai
   * das entries como sempre saiu, e o caixa é «não medido» (`null`, nunca zero).
   */
  const lerMes = (y: number, m: number): Snapshot | null => {
    if (!monthIncluded(y, m)) return null;
    const f = fechamentoByYM.get(`${y}-${m}`);
    if (f?.snapshot) return f.snapshot;
    // a mesma régua do snapshot e das outras telas: só as custom rows vigentes no mês
    const c = calcMonth((combinedByYear[y] || {})[m] || {}, m, activeCustomRows(customRows, y, m));
    return {
      receitaBruta: c.receitaBruta, receitaLiquida: c.receitaLiquida, despesaTotal: c.despesaTotal, resultado: c.resultado,
      recebimentos: null, pagamentos: null, caixaGerado: null, saldoFechamento: null, reserva: null, distribuivel: null,
    };
  };

  // Agrega EntriesMap somando todas as chaves dos meses FECHADOS (pizza, detalhamento)
  const aggregated: EntriesMap = useMemo(() => {
    const out: EntriesMap = {};
    for (const { y, m } of monthsInRange) {
      if (!monthIncluded(y, m)) continue;
      const map = (combinedByYear[y] || {})[m] || {};
      for (const k in map) out[k] = (out[k] || 0) + (map[k] || 0);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthsInRange, combinedByYear, fechamentoByYM, unit]);

  // Os números do período: a soma dos snapshots dos meses fechados (DRE sempre; caixa só se todos
  // os meses o têm; distribuível = soma dos mensais — o teto é por mês).
  const agg = useMemo(() => {
    const lista: Snapshot[] = [];
    for (const { y, m } of monthsInRange) {
      const s = lerMes(y, m);
      if (s) lista.push(s);
    }
    return somarSnapshots(lista);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthsInRange, combinedByYear, fechamentoByYM, unit, customRows]);

  // Margem do período sobre a receita LÍQUIDA (D4), como `calcMonth` faz mês a mês.
  const margem = agg.receitaLiquida > 0 ? (agg.resultado / agg.receitaLiquida) * 100 : 0;

  const trend = useMemo(() => {
    const spansYears = monthsForTrend.length > 0 && monthsForTrend[0].y !== monthsForTrend[monthsForTrend.length - 1].y;
    return monthsForTrend.map(({ y, m }) => {
      const label = spansYears ? `${MONTHS[m]}/${String(y).slice(2)}` : MONTHS[m];
      const s = lerMes(y, m);
      if (!s) {
        // Mês em aberto: sem valor no gráfico
        return { month: label, Faturamento: null, Resultado: null, "Caixa gerado": null };
      }
      return {
        month: label,
        Faturamento: Math.round(s.receitaBruta),
        Resultado: Math.round(s.resultado),
        "Caixa gerado": s.caixaGerado === null ? null : Math.round(s.caixaGerado),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthsForTrend, combinedByYear, fechamentoByYM, unit, customRows]);

  const singleMonthClosed = mode === "month" ? monthIncluded(year, month) : true;
  const singleFechamento = mode === "month" ? fechamentoByYM.get(`${year}-${month}`) : undefined;

  const PALETTE = CHART_PALETTE;

  // composição da despesa do período (usando aggregated) — só os grupos de DESPESA: o `caixa`
  // (principal, CAPEX, amortização extra) sai do caixa, mas não é despesa
  // Para grupos com onlyMonth: só inclui se algum mês do intervalo == onlyMonth
  const monthsSet = useMemo(() => new Set(monthsInRange.map((x) => x.m)), [monthsInRange]);
  // Uma linha do esquema no período agregado — o mesmo que `sumGroup` faz por mês: respeita
  // `onlyMonths` (só se algum mês do intervalo bate) e `entrada` (soma com sinal contrário).
  const linhaNoPeriodo = (r: DreRow) => r.onlyMonths === undefined || r.onlyMonths.some((mi) => monthsSet.has(mi));
  const valorNoPeriodo = (r: DreRow) => { const v = aggregated[r.id] || 0; return r.entrada ? -v : v; };
  const compRows = GRUPOS_DESPESA
    .map((g, idx) => {
      const total = g.rows.reduce((s, r) => (linhaNoPeriodo(r) ? s + valorNoPeriodo(r) : s), 0);
      // soma chave sintética do grupo
      const extraTotal = aggregated[`__g_${g.id}`] || 0;
      return { name: g.label, value: total + extraTotal, color: PALETTE[idx % PALETTE.length] };
    })
    .filter((c) => c.value > 0);
  const compTotal = compRows.reduce((s, c) => s + c.value, 0);

  // composição da receita do período
  const recGroup = SCHEMA.find((g) => g.id === "rec");
  const revRows = (recGroup?.rows ?? [])
    .map((r, i) => ({
      name: r.name,
      value: aggregated[r.id] || 0,
      color: PALETTE[i % PALETTE.length],
    }))
    .filter((c) => c.value > 0);
  const revTotal = revRows.reduce((s, c) => s + c.value, 0);

  const isPie = mode === "month";
  const despBars = [...compRows].sort((a, b) => b.value - a.value);
  const revBars = [...revRows].sort((a, b) => b.value - a.value);
  const view = (!isPie && chartView === "rxd") ? "desp" : chartView;

  const unitLabel = unit === "ALL" ? "Consolidado" : units.find((u) => u.id === unit)?.name ?? "—";
  const firstName = (effDisplayName).split(" ")[0] || "investidor";

  const periodLabel = useMemo(() => {
    if (mode === "month") return `${MONTHS_FULL[month]} de ${year}`;
    if (mode === "year") return `${year} (Jan–Dez)`;
    return `${MONTHS_FULL[period.sM]}/${period.sY} → ${MONTHS_FULL[period.eM]}/${period.eY}`;
  }, [mode, month, year, period]);
  const trendLabel = useMemo(() => {
    if (mode !== "month") return periodLabel;
    const a = monthsForTrend[0];
    const b = monthsForTrend[monthsForTrend.length - 1];
    return `${MONTHS[a.m]}/${String(a.y).slice(2)} → ${MONTHS[b.m]}/${String(b.y).slice(2)}`;
  }, [mode, monthsForTrend, periodLabel]);

  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear(); y++) years.push(y);

  // ── Sua participação: os dois números ─────────────────────────────────────
  const pct = unit !== "ALL" ? (effParticipation[unit] ?? 0) : 0;
  const fmtPct = pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const meuResultado = agg.resultado * (pct / 100);
  const meuDistribuivel = agg.distribuivel === null ? null : agg.distribuivel * (pct / 100);
  const caixaLivre = agg.caixaGerado !== null && agg.reserva !== null ? agg.caixaGerado - agg.reserva : null;
  const mesesLabel = agg.meses === 1 ? "mês fechado" : "meses fechados";
  const valorOuTraco = (v: number | null) => (v === null ? "—" : fmtBRL(v));
  /**
   * Período/Anual sem nenhum mês fechado no intervalo: zero seria «não há» quando a verdade é «não
   * sei» (§3) — os números da DRE saem como «—», e o hint diz o estado. No modo «mês», o mês aberto
   * já cai no cartão «Mês em andamento»; aqui só o intervalo vazio.
   */
  const semFechados = unit !== "ALL" && agg.meses === 0;
  const dre = (v: number) => (semFechados ? "—" : fmtBRL(v));
  const margemStr = semFechados ? "—" : `${margem.toFixed(1).replace(".", ",")}%`;
  // O sócio (e o admin em pré-visualização) conhece a linha «Salários» de Lançamentos; o investidor não.
  const veLancamentos = socio || previewActive;

  /**
   * Os DOIS estados de «caixa não medido» (§3: «não sei» ≠ «não há»), separados pelo `snapshotEm`:
   *   (a) mês fechado ANTES do registro do caixa — não há snapshot; reabrir e fechar de novo grava;
   *   (b) snapshot gravado com o caixa `null` — no fechamento não havia conta bancária ou extrato do
   *       mês; reabrir sem importar o extrato grava `null` outra vez.
   * `somarSnapshots` conta os dois juntos em `mesesSemCaixa`; `mesesSemSnapshot` separa o (a).
   */
  const fechadoSemSnapshot = mode === "month" && unit !== "ALL" && singleMonthClosed && !singleFechamento?.snapshotEm;
  const mesesSemSnapshot = mode === "month"
    ? (fechadoSemSnapshot ? 1 : 0)
    : unit === "ALL" ? 0 : monthsInRange.filter(({ y, m }) => { const f = fechamentoByYM.get(`${y}-${m}`); return Boolean(f?.fechado) && !f?.snapshotEm; }).length;
  const mesesSemExtrato = Math.max(0, agg.mesesSemCaixa - mesesSemSnapshot);
  /** No Período/Anual: «(1 fechado antes do registro do caixa · 1 sem extrato no fechamento)». */
  const porqueSemCaixa = (): string => {
    const partes: string[] = [];
    if (mesesSemSnapshot > 0) partes.push(`${mesesSemSnapshot} ${mesesSemSnapshot === 1 ? "fechado" : "fechados"} antes do registro do caixa`);
    if (mesesSemExtrato > 0) partes.push(`${mesesSemExtrato} sem extrato no fechamento`);
    return partes.length ? ` (${partes.join(" · ")})` : "";
  };
  /** Por que o caixa é «—»; a instrução («reabra…») só para quem fecha o mês — a pré-visualização do admin. */
  const motivoSemCaixa = (): string => {
    if (mode === "month") {
      if (fechadoSemSnapshot) {
        return `caixa não medido neste mês — fechado antes do registro do caixa${previewActive ? "; reabra e feche de novo para gravar" : "; fica em aberto até a gestão registrar o caixa"}`;
      }
      return `caixa não medido no fechamento — sem conta bancária ou sem extrato do mês${previewActive ? "; cadastre a conta ou importe o extrato, reabra e feche de novo" : "; fica em aberto até a gestão registrar o extrato"}`;
    }
    return `${agg.mesesSemCaixa} de ${agg.meses} ${mesesLabel} sem caixa medido${porqueSemCaixa()}`;
  };
  /** Por que o distribuível é «—»: caixa não medido, ou reserva não medida. Nunca «zero». */
  const motivoSemDistribuivel: string | null = agg.distribuivel !== null ? null
    : agg.meses === 0 ? "sem mês fechado no período"
    : agg.mesesSemCaixa > 0 ? motivoSemCaixa()
    : mode === "month"
      ? `reserva de 13º/férias não medida${veLancamentos ? " — Salários em branco no mês" : " — fica em aberto até a gestão registrar"}`
      : `reserva de 13º/férias não medida em ${agg.mesesSemReserva} de ${agg.meses} ${mesesLabel}${veLancamentos ? " (Salários em branco)" : ""}`;
  /** De onde vêm os números do «Resultado da unidade» — declarado na tela. */
  const origemHint: string | null = mode === "month"
    ? (singleFechamento?.snapshotEm
        ? `números gravados no fechamento em ${dataBrDe(singleFechamento.snapshotEm)}`
        : fechadoSemSnapshot ? "mês fechado antes do registro do caixa — o resultado sai dos lançamentos" : null)
    : unit === "ALL" ? null
    : semFechados
      ? `nenhum mês fechado em ${periodLabel} — o resultado aparece aqui quando a gestão fechar ao menos um mês`
      : `${agg.meses} ${mesesLabel}${agg.mesesSemCaixa > 0 ? ` · ${agg.mesesSemCaixa} sem caixa medido${porqueSemCaixa()}` : ""}`;
  const dataSaldo = mode === "month"
    ? `Saldo em ${String(new Date(Date.UTC(year, month + 1, 0)).getUTCDate()).padStart(2, "0")}/${String(month + 1).padStart(2, "0")}`
    : "Saldo no fechamento";

  async function handleExport() {
    try {
      const sections: SummarySection[] = [];

      if (exportBlocks.resumo) {
        sections.push({
          title: "Resultado da unidade",
          columns: ["Métrica", "Valor"],
          rows: [
            ["Faturamento", dre(agg.receitaBruta)],
            ["Receita líquida", dre(agg.receitaLiquida)],
            ["Despesa total", dre(agg.despesaTotal)],
            ["Resultado", dre(agg.resultado)],
            ["Margem sobre a receita líquida", margemStr],
          ],
        });
      }
      if (exportBlocks.participacao && unit !== "ALL") {
        const rows: (string | number)[][] = [
          ["Participação", `${fmtPct}%`],
          ["Seu resultado (antes da provisão de 13º/férias)", dre(meuResultado)],
          ["Seu distribuível", meuDistribuivel === null ? `— (${motivoSemDistribuivel ?? "não medido"})` : fmtBRL(meuDistribuivel)],
        ];
        sections.push({ title: "Sua participação", columns: ["Item", "Valor"], rows });
      }
      if (exportBlocks.caixa && socio && unit !== "ALL") {
        sections.push({
          title: "Caixa da unidade",
          columns: ["Item", "Valor"],
          rows: [
            ["Recebimentos", valorOuTraco(agg.recebimentos)],
            ["Pagamentos", valorOuTraco(agg.pagamentos)],
            ["Caixa gerado", valorOuTraco(agg.caixaGerado)],
            ["Reserva de 13º/férias", valorOuTraco(agg.reserva)],
            ["Caixa livre", valorOuTraco(caixaLivre)],
            [dataSaldo, valorOuTraco(agg.saldoFechamento)],
          ],
        });
      }
      if (exportBlocks.despesas && compRows.length > 0) {
        sections.push({
          title: "Despesas por natureza",
          columns: ["Natureza", "Valor", "%"],
          rows: compRows.map((c) => [
            c.name,
            fmtBRL(c.value),
            `${compTotal > 0 ? ((c.value / compTotal) * 100).toFixed(1) : "0"}%`,
          ]),
        });
      }
      if (exportBlocks.indicadores && mode === "month" && unit !== "ALL" && singleMonthClosed) {
        const kmap = (combinedByYear[year] || {})[month] || {};
        const kn = (k: string) => Number(kmap[k] || 0);
        const kAtivos = kn("kpi_ativos");
        const kInad = kn("kpi_inadimplentes");
        const kAdimp = Math.max(0, kAtivos - kInad);
        const kInadPct = kAtivos > 0 ? (kInad / kAtivos) * 100 : 0;
        const kPersonais = kn("kpi_personais");
        const kGp = kn("kpi_checkins_gp");
        const kTp = kn("kpi_checkins_tp");
        const kAvulsos = kn("kpi_avulsos");
        const fmtN = (n: number) => n.toLocaleString("pt-BR");
        sections.push({
          title: "Indicadores da unidade",
          columns: ["Indicador", "Valor"],
          rows: [
            ["Alunos ativos", fmtN(kAtivos)],
            ["Adimplentes", fmtN(kAdimp)],
            ["Inadimplência", `${kInadPct.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`],
            ["Planos personais", fmtN(kPersonais)],
            ["Check-ins GymPass", fmtN(kGp)],
            ["Check-ins Totalpass", fmtN(kTp)],
            ["Total de check-ins", fmtN(kGp + kTp)],
            ["Planos avulsos", kAvulsos > 0 ? fmtN(kAvulsos) : "—"],
          ],
        });
      }
      if (exportBlocks.detalheDespesas) {
        const rows: (string | number)[][] = [];
        GRUPOS_DESPESA.forEach((group) => {
          group.rows.forEach((r) => {
            if (!linhaNoPeriodo(r)) return;
            const val = valorNoPeriodo(r);
            // linha `entrada` (rendimentos) sai negativa — é o que abate o grupo
            if (val === 0) return;
            const p = agg.despesaTotal > 0 ? ((val / agg.despesaTotal) * 100).toFixed(1) : "0";
            rows.push([group.label, r.name, fmtBRL(val), `${p}%`]);
          });
          const extraTotal = aggregated[`__g_${group.id}`] || 0;
          if (extraTotal > 0) {
            const p = agg.despesaTotal > 0 ? ((extraTotal / agg.despesaTotal) * 100).toFixed(1) : "0";
            rows.push([group.label, "Itens avulsos", fmtBRL(extraTotal), `${p}%`]);
          }
        });
        if (rows.length) sections.push({ title: "Detalhamento das despesas", columns: ["Grupo", "Item", "Valor", "% desp."], rows });
      }
      if (exportBlocks.faturamento && revRows.length > 0) {
        sections.push({
          title: "Faturamento por fonte",
          columns: ["Fonte", "Valor", "%"],
          rows: revRows.map((c) => [
            c.name,
            fmtBRL(c.value),
            `${revTotal > 0 ? ((c.value / revTotal) * 100).toFixed(1) : "0"}%`,
          ]),
        });
      }
      if (exportBlocks.evolucao) {
        const columns = socio ? ["Mês", "Faturamento", "Resultado", "Caixa gerado"] : ["Mês", "Faturamento", "Resultado"];
        const rows: (string | number)[][] = trend
          .filter((t) => t.Resultado !== null)
          .map((t) => {
            const base: (string | number)[] = [t.month, fmtBRL(t.Faturamento ?? 0), fmtBRL(t.Resultado ?? 0)];
            if (socio) base.push(t["Caixa gerado"] === null ? "—" : fmtBRL(t["Caixa gerado"]));
            return base;
          });
        if (rows.length) sections.push({ title: `Evolução mês a mês — ${trendLabel}`, columns, rows });
      }

      const base = `Resumo_${(unitLabel || "unidade").replace(/\s+/g, "_")}_${periodLabel.replace(/[^\w]+/g, "_")}`;

      if (exportFormat === "pdf") {
        await exportSummaryPdf({
          fileName: `${base}.pdf`,
          unitName: unitLabel,
          investorName: firstName,
          periodLabel,
          sections,
        });
      } else if (exportFormat === "xlsx") {
        await exportSheetsXlsx({
          fileName: `${base}.xlsx`,
          sheets: sections.map((s) => ({ name: s.title, rows: [s.columns, ...s.rows] })),
        });
      } else {
        const rows: (string | number)[][] = [["Seção", "Item", "Valor", "%"]];
        for (const s of sections) {
          s.rows.forEach((r, i) => {
            const item = String(r[0] ?? "");
            const valor = String(r[1] ?? "");
            const pctCol = s.columns.length >= 3 ? String(r[2] ?? "") : "";
            rows.push([i === 0 ? s.title : "", item, valor, pctCol]);
          });
        }
        const esc = (v: unknown) => {
          const ss = v === null || v === undefined ? "" : String(v);
          return /[",\n]/.test(ss) ? `"${ss.replace(/"/g, '""')}"` : ss;
        };
        const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${base}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      toast.success("Exportado");
      setExportOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    }
  }

  type ExportKey = keyof typeof exportBlocks;
  const exportOptions: [ExportKey, string][] = [
    ["resumo", "Resultado da unidade (Faturamento, Despesa total, Resultado, Margem)"],
    ["participacao", "Sua participação — seu resultado e seu distribuível"],
    ...(socio ? [["caixa", "Caixa da unidade (Recebimentos, Pagamentos, Caixa gerado, Saldo)"] as [ExportKey, string]] : []),
    ["despesas", "Despesas por natureza"],
    ["detalheDespesas", "Detalhamento das despesas (linha a linha)"],
    ["faturamento", "Faturamento por fonte"],
    ["indicadores", "Indicadores da unidade (KPIs)"],
    ["evolucao", "Evolução mês a mês"],
  ];

  return (
    <div className="space-y-6">
      {previewActive && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 flex items-center gap-3 flex-wrap">
          <Eye className="size-4 text-foreground" />
          <span className="text-sm text-foreground">Pré-visualização — vendo como <strong className="text-foreground">{previewData?.displayName || "…"}</strong> <span className="opacity-70">· {socio ? "sócio-investidor" : "investidor"} · somente leitura</span></span>
          <button onClick={() => navigate({ to: "/contas/dashboard" })} className="ml-auto text-xs font-semibold px-3 py-1.5 rounded-md border border-warning/50 text-foreground hover:bg-warning/15">Sair da pré-visualização</button>
        </div>
      )}
      {/* Boas-vindas */}

      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 relative overflow-hidden">
        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-2">Portal do Investidor</div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Olá, {firstName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <Chip icon={Building2}>{unitLabel}</Chip>
              <Chip tone="muted" icon={Calendar}>{periodLabel}</Chip>
              <Chip tone="muted" icon={Lock}>Somente leitura</Chip>
              {mode === "month" && unit !== "ALL" && singleMonthClosed && <Chip tone="positive">Mês fechado</Chip>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-xs font-semibold text-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            <FileOutput className="size-4" /> Exportar resumo
          </button>
        </div>
      </section>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileOutput className="size-5 text-primary" /> Exportar resumo
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Período</div>
              <div className="text-sm font-medium">
                {periodLabel} <span className="text-muted-foreground font-normal">· do filtro atual</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">O que incluir</div>
              <div className="space-y-2">
                {exportOptions.map(([key, label]) => (
                  <label key={key} className="flex items-start gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={exportBlocks[key]}
                      onCheckedChange={(v) => setExportBlocks((s) => ({ ...s, [key]: Boolean(v) }))}
                      className="mt-0.5"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Formato</div>
              <div className="flex gap-2">
                {(["pdf", "xlsx", "csv"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setExportFormat(f)}
                    className={cn(
                      "flex-1 rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                      exportFormat === f
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40",
                    )}
                  >
                    {f === "xlsx" ? "Excel" : f.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download className="size-4" /> Exportar
            </button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Barra de filtros do portal */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["month", "range", "year"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wider border transition-colors",
                mode === m
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40",
              )}
            >
              {m === "month" ? "Último Mês" : m === "range" ? "Período" : "Anual"}
            </button>
          ))}
          <span className="ml-auto text-[11px] text-muted-foreground hidden sm:inline">financiamentos sempre no resultado; principal e CAPEX só no caixa</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "month" && (
            <>
              <NativeSelect wrapperClassName="w-[140px]" value={String(month)} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Mês">
                {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </NativeSelect>
              <NativeSelect wrapperClassName="w-[96px]" className="font-mono" value={String(year)} onChange={(e) => setYear(Number(e.target.value))} aria-label="Ano">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            </>
          )}
          {mode === "year" && (
            <NativeSelect wrapperClassName="w-[120px]" className="font-mono" value={String(year)} onChange={(e) => setYear(Number(e.target.value))} aria-label="Ano">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </NativeSelect>
          )}
          {mode === "range" && (
            <>
              <span className="text-xs text-muted-foreground">De</span>
              <NativeSelect wrapperClassName="w-[130px]" value={String(fromM)} onChange={(e) => setFromM(Number(e.target.value))}>
                {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </NativeSelect>
              <NativeSelect wrapperClassName="w-[92px]" className="font-mono" value={String(fromY)} onChange={(e) => setFromY(Number(e.target.value))}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
              <span className="text-xs text-muted-foreground">até</span>
              <NativeSelect wrapperClassName="w-[130px]" value={String(toM)} onChange={(e) => setToM(Number(e.target.value))}>
                {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </NativeSelect>
              <NativeSelect wrapperClassName="w-[92px]" className="font-mono" value={String(toY)} onChange={(e) => setToY(Number(e.target.value))}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            </>
          )}
        </div>
      </section>

      {mode === "month" && !singleMonthClosed && unit !== "ALL" ? (
        <section className="rounded-2xl border border-warning/40 bg-warning/10 p-8 flex flex-col items-center text-center gap-3">
          <Hourglass className="size-10 text-foreground" />
          <h2 className="font-display text-xl font-bold text-foreground">Mês em andamento</h2>
          <p className="text-sm text-foreground/80 max-w-md">
            Aguardando fechamento. O resultado de <strong>{periodLabel}</strong> aparece aqui quando o mês for fechado pela gestão.
          </p>
          <p className="text-[11px] text-foreground/60">
            Você pode escolher outro mês nos filtros acima para ver o histórico.
          </p>
        </section>
      ) : (
      <>
      {/* Sua participação — a seção verde, com dois números */}

      {unit !== "ALL" && (() => {
        const defined = pct > 0;
        return (
          <section className="rounded-2xl border-2 border-positive/40 bg-positive/10 p-5 sm:p-6 relative overflow-hidden">
            <div className="relative space-y-3">
              <div className="text-[10px] uppercase tracking-[0.22em] text-positive">Sua participação</div>
              {defined ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border bg-card/60 p-4">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Participação em {unitLabel}</div>
                    <div className="font-display text-2xl font-extrabold text-positive tabular-nums-mono mt-1">{fmtPct}%</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-4">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Seu resultado no período</div>
                    <div className={cn("mt-1 font-display text-2xl font-extrabold tabular-nums-mono", semFechados ? "" : meuResultado >= 0 ? "text-positive" : "text-warning")} data-testid="portal-seu-resultado">
                      {dre(meuResultado)}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {semFechados
                        ? `nenhum mês fechado em ${periodLabel}`
                        : `${fmtPct}% de ${fmtBRL(agg.resultado)} — ${agg.resultado >= 0 ? "lucro" : "prejuízo"} de ${periodLabel} (DRE), antes da provisão de 13º/férias`}
                    </div>
                  </div>
                  <div className="rounded-xl border border-primary/40 bg-card/60 p-4">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Seu distribuível</div>
                    <div className="mt-1 font-display text-2xl font-extrabold tabular-nums-mono" data-testid="portal-seu-distribuivel">{valorOuTraco(meuDistribuivel)}</div>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {meuDistribuivel === null
                        ? motivoSemDistribuivel
                        : socio
                          ? mode === "month"
                            ? `${fmtPct}% de ${fmtBRL(agg.distribuivel ?? 0)} — o menor entre o lucro e o caixa livre (${valorOuTraco(caixaLivre)}: caixa gerado − reserva de 13º/férias)`
                            : `${fmtPct}% de ${fmtBRL(agg.distribuivel ?? 0)} — soma do distribuível de ${agg.meses} ${mesesLabel}; em cada mês, o menor entre o lucro e o caixa livre (caixa gerado − reserva de 13º/férias; no período, ${valorOuTraco(caixaLivre)})`
                          : mode === "month"
                            ? `${fmtPct}% do distribuível de ${periodLabel} — o menor entre o lucro e o caixa livre, depois da reserva de 13º/férias`
                            : `${fmtPct}% do distribuível de ${periodLabel} — a soma, mês a mês, do menor entre o lucro e o caixa livre, depois da reserva de 13º/férias`}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-card/60 p-4">
                  <p className="text-sm text-muted-foreground italic">
                    Participação não definida — fale com a gestão.
                  </p>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* Resultado da unidade — a seção âmbar, em token (--warning), cartões da opção B */}
      <section className="rounded-2xl border p-5 relative overflow-hidden" style={{ borderColor: "color-mix(in srgb, var(--warning) 40%, transparent)", background: "color-mix(in srgb, var(--warning) 6%, var(--card))" }}>
        <div className="relative space-y-3">
          <div className="text-[10px] uppercase tracking-[0.2em] text-warning flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-warning" /> Resultado da unidade · {periodLabel}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiCard label="Faturamento" value={dre(agg.receitaBruta)} hint={semFechados ? "nenhum mês fechado" : `líquida ${fmtBRL(agg.receitaLiquida)}`} testId="portal-faturamento" />
            <KpiCard label="Despesa total" value={dre(agg.despesaTotal)} hint="sem principal e sem CAPEX" testId="portal-despesa" />
            <KpiCard label="Resultado" value={dre(agg.resultado)} tone={semFechados ? "default" : agg.resultado >= 0 ? "positive" : "negative"} accent="var(--warning)" hint={semFechados ? "nenhum mês fechado" : agg.resultado >= 0 ? "Superávit" : "Déficit"} testId="portal-resultado" />
            <div className="relative min-w-0 rounded-xl border border-border bg-card p-4 pl-[17px] overflow-hidden flex items-center gap-3">
              <span className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: "var(--warning)" }} />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Margem</div>
                <div className="mt-2 font-display font-semibold text-[clamp(15px,1.7vw,28px)] tabular-nums-mono" data-testid="portal-margem">{margemStr}</div>
                <div className="mt-1 text-xs text-muted-foreground">sobre a receita líquida</div>
              </div>
              <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true" className="shrink-0 hidden sm:block">
                <circle cx="23" cy="23" r="16" fill="none" stroke="var(--muted)" strokeWidth="5" />
                <circle cx="23" cy="23" r="16" fill="none" stroke="var(--warning)" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 23 23)" strokeDasharray={`${(Math.min(Math.max(margem, 0), 100) / 100 * 100.53).toFixed(1)} 100.53`} />
              </svg>
            </div>
          </div>
          {origemHint && <p className="text-[11px] text-muted-foreground">{origemHint}</p>}
        </div>
      </section>

      {/* Caixa da unidade — bloco novo (DFC), só para o sócio-investidor */}
      {socio && unit !== "ALL" && (
        <section className="rounded-2xl border border-border bg-card p-5 space-y-3" data-testid="portal-caixa">
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><span className="size-1.5 rounded-full bg-positive" /> Caixa da unidade · {periodLabel}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiCard label="Recebimentos" value={valorOuTraco(agg.recebimentos)} tone={agg.recebimentos === null ? "default" : "positive"} hint="o que caiu no banco" />
            <KpiCard label="Pagamentos" value={valorOuTraco(agg.pagamentos)} hint="o que saiu, por natureza" />
            <KpiCard
              label="Caixa gerado"
              value={valorOuTraco(agg.caixaGerado)}
              accent="var(--positive)"
              hint={agg.caixaGerado === null ? "não medido" : caixaLivre === null ? "reserva de 13º/férias não medida" : `livre ${fmtBRL(caixaLivre)} fora da reserva`}
            />
            <KpiCard label={dataSaldo} value={valorOuTraco(agg.saldoFechamento)} hint={agg.saldoFechamento === null ? "ponta não lida" : "disponível + aplicado"} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {semFechados
              ? `Nenhum mês fechado em ${periodLabel}.`
              : agg.mesesSemCaixa > 0
                ? `${motivoSemCaixa().replace(/^./, (c) => c.toUpperCase())}${mode === "month" ? "." : " — os números do caixa ficam em aberto até todos terem."}`
                : "O resultado diz o que o mês rendeu; o caixa diz o que entrou e saiu do banco. É do caixa que sai o distribuível."}
          </p>
        </section>
      )}

      {/* Indicadores da unidade — só quando o mês está fechado */}
      {mode === "month" && unit !== "ALL" && singleMonthClosed && (() => {
        const map = (combinedByYear[year] || {})[month] || {};
        const num = (k: string) => Number(map[k] || 0);
        const ativos = num("kpi_ativos");
        const inad = num("kpi_inadimplentes");
        const adimp = Math.max(0, ativos - inad);
        const inadPct = ativos > 0 ? (inad / ativos) * 100 : 0;
        const personais = num("kpi_personais");
        const gp = num("kpi_checkins_gp");
        const tp = num("kpi_checkins_tp");
        const avulsos = num("kpi_avulsos");
        const fmtN = (n: number) => n.toLocaleString("pt-BR");
        const cards: Array<{ label: string; value: string }> = [
          { label: "Alunos ativos", value: fmtN(ativos) },
          { label: "Adimplentes", value: fmtN(adimp) },
          { label: "Inadimplência", value: `${inadPct.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` },
          { label: "Planos personais", value: fmtN(personais) },
          { label: "Check-ins GymPass", value: fmtN(gp) },
          { label: "Check-ins Totalpass", value: fmtN(tp) },
          { label: "Total de check-ins", value: fmtN(gp + tp) },
          { label: "Planos avulsos", value: avulsos > 0 ? fmtN(avulsos) : "—" },
        ];
        return (
          <section className="rounded-2xl border border-border bg-card p-5">
            <button
              type="button"
              onClick={() => setKpisOpen((o) => !o)}
              className="w-full flex items-center gap-3 text-left"
            >
              <Users className="size-[18px] text-primary shrink-0" />
              <h2 className="font-display text-base font-extrabold uppercase tracking-tight">Indicadores da unidade</h2>
              <span className="ml-auto text-xs text-muted-foreground">{periodLabel}</span>
              <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !kpisOpen && "-rotate-90")} />
            </button>
            {kpisOpen && (
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {cards.map((c) => (
                  <div key={c.label} className="rounded-xl border border-border bg-background/40 p-4">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{c.label}</div>
                    <div className="font-mono text-base sm:text-xl font-bold tracking-tight mt-2 tabular-nums whitespace-nowrap">{c.value}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Evolução — dos snapshots dos meses fechados; no modo «mês», os últimos 12 */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <button type="button" onClick={() => setEvoOpen((o) => !o)} className="w-full flex items-center gap-3 text-left">
          <TrendingUp className="size-[18px] shrink-0 text-positive" />
          <h2 className="font-display text-base font-extrabold uppercase tracking-tight">
            {mode === "month" ? "Evolução · últimos 12 meses" : mode === "year" ? `Evolução ${year}` : `Evolução · ${periodLabel}`}
          </h2>
          <span className="ml-auto text-xs text-muted-foreground hidden sm:inline">{trendLabel}</span>
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !evoOpen && "-rotate-90")} />
        </button>
        {evoOpen && (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground mb-4">
              {socio
                ? "Faturamento, resultado e caixa gerado mês a mês — as duas curvas de baixo são a mesma unidade vista por competência e por caixa; só meses fechados"
                : "Faturamento e resultado mês a mês — só meses fechados"}
            </p>
            <div className="h-72">
              <ResponsiveContainer>
                <LineChart data={trend}>
                  <CartesianGrid stroke="var(--border)" />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={fmtCompact} width={44} />
                  <Tooltip
                    contentStyle={TOOLTIP_CONTENT_STYLE}
                    formatter={(v: number) => fmtBRL(v)}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {/* ponto visível: com um só mês fechado (junho/2026 em RDP, medido em 15/09) a linha sem ponto não
                      desenha nada e a evolução parece vazia — o eixo vai a 600k e o gráfico fica em branco */}
                  <Line type="monotone" dataKey="Faturamento" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0, fill: "var(--primary)" }} />
                  <Line type="monotone" dataKey="Resultado" stroke="var(--positive)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--positive)" }} />
                  {/* a quarta cor da paleta do chart-theme (marinho/creme) — para não colidir com --primary e --positive das outras duas curvas */}
                  {socio && <Line type="monotone" dataKey="Caixa gerado" stroke={CHART_PALETTE[3]} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: CHART_PALETTE[3] }} strokeDasharray="4 3" />}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <button
          type="button"
          onClick={() => setChartsOpen((o) => !o)}
          className="w-full flex items-center gap-3 text-left"
        >
          <span
            className="inline-block size-[18px] rounded-full ring-1 ring-border"
            style={{ background: "conic-gradient(var(--primary) 0 45%, var(--chart-3) 45% 72%, var(--positive) 72% 100%)" }}
          />
          <h2 className="font-display text-base font-extrabold uppercase tracking-tight">Gráficos</h2>
          <span className="ml-auto text-xs text-muted-foreground">{periodLabel}</span>
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !chartsOpen && "-rotate-90")} />
        </button>

        {chartsOpen && (
          <>
            <div className="flex flex-wrap gap-2 my-4">
              {([
                { key: "desp" as const, label: "Despesas por natureza", icon: miniPie(compRows) },
                { key: "fat" as const, label: "Faturamento por fonte", icon: miniPie(revRows) },
                isPie && {
                  key: "rxd" as const,
                  label: "Receita × Despesa",
                  icon: miniPie([
                    { color: "var(--primary)", value: agg.receitaBruta },
                    { color: "var(--chart-3)", value: agg.despesaTotal },
                  ]),
                },
              ].filter(Boolean) as Array<{ key: "desp" | "fat" | "rxd"; label: string; icon: string }>).map((opt) => {
                const active = view === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setChartView(opt.key)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40",
                    )}
                  >
                    <span
                      className="inline-block size-[14px] rounded-full ring-1 ring-border"
                      style={{ background: opt.icon }}
                    />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {view === "desp" && (
              isPie ? (
                compRows.length === 0 ? (
                  <div className="h-64 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={compRows} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                          {compRows.map((c, i) => <Cell key={i} fill={c.color} />)}
                        </Pie>
                        <Tooltip
                          formatter={(v: number, n: string) => [`${fmtBRL(v)} (${compTotal > 0 ? ((v / compTotal) * 100).toFixed(1) : "0"}%)`, n]}
                          contentStyle={TOOLTIP_CONTENT_STYLE}
                          itemStyle={TOOLTIP_ITEM_STYLE}
                          labelStyle={TOOLTIP_LABEL_STYLE}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )
              ) : (
                despBars.length === 0 ? (
                  <div className="h-72 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
                ) : (
                  <div className="h-72">
                    <ResponsiveContainer>
                      <BarChart layout="vertical" data={despBars} margin={{ left: 8, right: 44, top: 4, bottom: 4 }}>
                        <CartesianGrid horizontal={false} stroke="var(--border)" />
                        <XAxis type="number" tickFormatter={(v) => fmtCompact(Number(v))} stroke="var(--muted-foreground)" fontSize={11} />
                        <YAxis type="category" dataKey="name" width={120} stroke="var(--muted-foreground)" fontSize={11} />
                        <Tooltip formatter={(v: number) => fmtBRL(v)} contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} cursor={{ fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" }} />
                        <Bar dataKey="value" name="Valor" radius={[0, 4, 4, 0]}>
                          {despBars.map((c, i) => <Cell key={i} fill={c.color} />)}
                          <LabelList dataKey="value" position="right" formatter={(v: number) => fmtCompact(Number(v))} fill="var(--foreground)" fontSize={11} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              )
            )}
            {view === "desp" && <p className="text-[11px] text-muted-foreground mt-2">Por natureza, como a DRE; CAPEX e principal não estão aqui — não são despesa, estão no caixa.</p>}

            {view === "fat" && (
              isPie ? (
                revRows.length === 0 ? (
                  <div className="h-64 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={revRows} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                          {revRows.map((c, i) => <Cell key={i} fill={c.color} />)}
                        </Pie>
                        <Tooltip
                          formatter={(v: number, n: string) => [`${fmtBRL(v)} (${revTotal > 0 ? ((v / revTotal) * 100).toFixed(1) : "0"}%)`, n]}
                          contentStyle={TOOLTIP_CONTENT_STYLE}
                          itemStyle={TOOLTIP_ITEM_STYLE}
                          labelStyle={TOOLTIP_LABEL_STYLE}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )
              ) : (
                revBars.length === 0 ? (
                  <div className="h-72 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
                ) : (
                  <div className="h-72">
                    <ResponsiveContainer>
                      <BarChart layout="vertical" data={revBars} margin={{ left: 8, right: 44, top: 4, bottom: 4 }}>
                        <CartesianGrid horizontal={false} stroke="var(--border)" />
                        <XAxis type="number" tickFormatter={(v) => fmtCompact(Number(v))} stroke="var(--muted-foreground)" fontSize={11} />
                        <YAxis type="category" dataKey="name" width={120} stroke="var(--muted-foreground)" fontSize={11} />
                        <Tooltip formatter={(v: number) => fmtBRL(v)} contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} cursor={{ fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" }} />
                        <Bar dataKey="value" name="Valor" radius={[0, 4, 4, 0]}>
                          {revBars.map((c, i) => <Cell key={i} fill={c.color} />)}
                          <LabelList dataKey="value" position="right" formatter={(v: number) => fmtCompact(Number(v))} fill="var(--foreground)" fontSize={11} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              )
            )}

            {isPie && chartView === "rxd" && (
              agg.receitaBruta === 0 && agg.despesaTotal === 0 ? (
                <div className="h-64 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={[
                          { name: "Faturamento", value: agg.receitaBruta, color: "var(--primary)" },
                          { name: "Despesa", value: agg.despesaTotal, color: "var(--chart-3)" },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        <Cell fill="var(--primary)" />
                        <Cell fill="var(--chart-3)" />
                      </Pie>
                      <Tooltip
                        formatter={(v: number, n: string) => {
                          const tot = agg.receitaBruta + agg.despesaTotal;
                          const p = tot > 0 ? ((v / tot) * 100).toFixed(1) : "0";
                          return [`${fmtBRL(v)} (${p}%)`, n];
                        }}
                        contentStyle={TOOLTIP_CONTENT_STYLE}
                        itemStyle={TOOLTIP_ITEM_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )
            )}
          </>
        )}
      </section>

      {/* Faturamento · Despesa · Resultado */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <button type="button" onClick={() => setFdrOpen((o) => !o)} className="w-full flex items-center gap-3 text-left">
          <span className="inline-flex items-end gap-[2.5px] h-[18px]">
            <span className="w-1 rounded-sm" style={{ height: "9px", background: "var(--primary)" }} />
            <span className="w-1 rounded-sm" style={{ height: "16px", background: "var(--chart-3)" }} />
            <span className="w-1 rounded-sm" style={{ height: "12px", background: "var(--positive)" }} />
          </span>
          <h2 className="font-display text-base font-extrabold uppercase tracking-tight">Faturamento · Despesa · Resultado</h2>
          <span className="ml-auto text-xs text-muted-foreground">{periodLabel}</span>
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !fdrOpen && "-rotate-90")} />
        </button>
        {fdrOpen && (
          <div className="mt-4">
            {agg.receitaBruta === 0 && agg.despesaTotal === 0 ? (
              <div className="h-64 grid place-items-center text-sm text-muted-foreground">Sem dados para este período</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={[
                    { name: "Faturamento bruto", value: agg.receitaBruta, color: "var(--primary)" },
                    { name: "Despesa", value: agg.despesaTotal, color: "var(--chart-3)" },
                    { name: "Resultado", value: agg.resultado, color: agg.resultado >= 0 ? "var(--positive)" : "var(--negative)" },
                  ]}>
                    <CartesianGrid stroke="var(--border)" />
                    <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={fmtCompact} />
                    <Tooltip
                      formatter={(v: number) => fmtBRL(v)}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      cursor={{ fill: "color-mix(in srgb, var(--foreground) 6%, transparent)" }}
                    />
                    <Bar dataKey="value" name="Valor" radius={[6, 6, 0, 0]}>
                      {[
                        "var(--primary)",
                        "var(--chart-3)",
                        agg.resultado >= 0 ? "var(--positive)" : "var(--negative)",
                      ].map((c, i) => <Cell key={i} fill={c} />)}
                      <LabelList dataKey="value" position="top" formatter={(v: number) => fmtCompact(v)} fill="var(--foreground)" fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Detalhamento — os dois acordeões, por natureza; cabeçalhos em token (--destructive / --positive) */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-extrabold uppercase tracking-tight mb-4">Detalhamento — {periodLabel}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* DESPESAS */}
          <div className="rounded-xl border border-border overflow-hidden">
            <button
              onClick={() => setOpenDespesa((v) => !v)}
              className="w-full flex items-center justify-between p-4 text-left transition-colors"
              style={{ background: "color-mix(in srgb, var(--destructive) 10%, var(--card))" }}
            >
              <div className="flex items-center gap-2">
                <TrendingDown className="size-5 text-destructive" />
                <span className="font-display font-bold text-foreground tracking-tight">DESPESAS</span>
                <span className="text-[11px] text-muted-foreground font-mono tabular-nums">{fmtBRL(agg.despesaTotal)}</span>
              </div>
              <ChevronDown className={cn("size-5 text-muted-foreground transition-transform duration-300", openDespesa && "rotate-180")} />
            </button>
            {openDespesa && (
              <div className="p-4 space-y-4 bg-surface/30">
                {agg.despesaTotal === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-6">Sem dados para este período</div>
                ) : (
                  GRUPOS_DESPESA
                    .map((group) => {
                      // total do grupo no período (usa sumGroup-equivalente sobre aggregated)
                      const baseTotal = group.rows.reduce((s, r) => (linhaNoPeriodo(r) ? s + valorNoPeriodo(r) : s), 0);
                      const extraTotal = aggregated[`__g_${group.id}`] || 0;
                      const groupTotal = baseTotal + extraTotal;
                      if (groupTotal === 0) return null;
                      // linha `entrada` (rendimentos) aparece negativa — é o que abate o grupo
                      const activeRows = group.rows.filter((r) => linhaNoPeriodo(r) && valorNoPeriodo(r) !== 0);
                      const groupPct = agg.despesaTotal > 0 ? ((groupTotal / agg.despesaTotal) * 100).toFixed(1) : "0";
                      return (
                        <div key={group.id}>
                          <div className="flex items-center justify-between mb-2 pb-1 border-b border-border/60">
                            <span className="text-sm font-semibold text-foreground">{group.label}</span>
                            <div className="text-right">
                              <div className="text-sm font-mono font-semibold text-foreground">{fmtBRL(groupTotal)}</div>
                              <div className="text-[10px] text-muted-foreground">{groupPct}%</div>
                            </div>
                          </div>
                          <div className="space-y-1">
                            {activeRows.map((row) => {
                              const val = valorNoPeriodo(row);
                              const p = agg.despesaTotal > 0 ? ((val / agg.despesaTotal) * 100).toFixed(1) : "0";
                              return (
                                <div key={row.id} className="flex items-center justify-between text-xs text-muted-foreground pl-2">
                                  <span>{row.name}</span>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono tabular-nums-mono">{fmtBRL(val)}</span>
                                    <span className="text-[10px] w-10 text-right">{p}%</span>
                                  </div>
                                </div>
                              );
                            })}
                            {activeRows.length === 0 && extraTotal > 0 && (
                              <div className="text-xs text-muted-foreground pl-2 italic">Itens avulsos do grupo</div>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}
          </div>

          {/* FATURAMENTO */}
          <div className="rounded-xl border border-border overflow-hidden self-start">
            <button
              onClick={() => setOpenReceita((v) => !v)}
              className="w-full flex items-center justify-between p-4 text-left transition-colors"
              style={{ background: "color-mix(in srgb, var(--positive) 10%, var(--card))" }}
            >
              <div className="flex items-center gap-2">
                <TrendingUp className="size-5 text-positive" />
                <span className="font-display font-bold text-foreground tracking-tight">FATURAMENTO</span>
                <span className="text-[11px] text-muted-foreground font-mono tabular-nums">{fmtBRL(agg.receitaBruta)}</span>
              </div>
              <ChevronDown className={cn("size-5 text-muted-foreground transition-transform duration-300", openReceita && "rotate-180")} />
            </button>
            {openReceita && (
              <div className="p-4 space-y-3 bg-surface/30">
                {agg.receitaBruta === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-6">Sem dados para este período</div>
                ) : (
                  <>
                    {revRows.map((row) => {
                      const p = agg.receitaBruta > 0 ? ((row.value / agg.receitaBruta) * 100).toFixed(1) : "0";
                      return (
                        <div key={row.name} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">{row.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums-mono text-foreground">{fmtBRL(row.value)}</span>
                            <span className="text-[10px] w-10 text-right text-muted-foreground">{p}%</span>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/60 pt-2"><span>(–) Deduções · DAS e inadimplência</span><span className="font-mono tabular-nums-mono">{fmtBRL(agg.receitaBruta - agg.receitaLiquida)}</span></div>
                    <div className="flex items-center justify-between text-sm"><span className="font-semibold">= Receita líquida</span><span className="font-mono tabular-nums-mono">{fmtBRL(agg.receitaLiquida)}</span></div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      </>
      )}

      <p className="text-[11px] text-muted-foreground text-center pt-2">
        Visualização somente leitura • Só meses fechados pela gestão aparecem aqui; o mês em andamento mostra «aguardando fechamento»
      </p>

    </div>
  );
}
