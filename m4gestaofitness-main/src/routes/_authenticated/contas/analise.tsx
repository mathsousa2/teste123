import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import { usePeriod } from "@/components/app/PeriodContext";
import { getYearEntries, listUnits } from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import {
  SCHEMA, GRUPOS_DESPESA, MONTHS_FULL, calcMonth, fmtBRL, fmtCompact, type EntriesMap,
  activeCustomRows,
} from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries } from "@/lib/finance/combine";
import { NativeSelect } from "@/components/app/NativeSelect";
import { cn } from "@/lib/utils";
import { TOOLTIP_CONTENT_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "@/lib/finance/chart-theme";

export const Route = createFileRoute("/_authenticated/contas/analise")({
  head: () => ({ meta: [{ title: "Análise — M4 Contas" }] }),
  component: AnalisePage,
});

function useCombinedYear(unitParam: string | null, year: number) {
  const fetchYear = useServerFn(getYearEntries);
  const fetchExtras = useServerFn(listExtras);
  const { data: byMonth = {} } = useQuery({
    queryKey: ["yearEntries", unitParam, year],
    queryFn: () => fetchYear({ data: { unitId: unitParam, year } }),
  });
  const { data: extras = [] } = useQuery({
    queryKey: ["extras", unitParam], queryFn: () => fetchExtras({ data: { unitId: unitParam } }), staleTime: 30_000,
  });
  return useMemo(() => {
    const out: Record<number, EntriesMap> = {};
    for (let m = 0; m < 12; m++) {
      const d = byMonth[m] || {};
      const ex = extrasByRowForMonth(extras, year, m, unitParam);
      out[m] = combineEntries(d, ex.totals, ex.fixed);
    }
    return out;
  }, [byMonth, extras, year, unitParam]);
}

function AnalisePage() {
  const { unit, year } = usePeriod();
  const unitParam = unit === "ALL" ? null : unit;
  const fetchUnits = useServerFn(listUnits);
  const fetchCustomRows = useServerFn(listCustomRows);
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitParam],
    queryFn: () => fetchCustomRows({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });

  const [periodAYear, setAYear] = useState(year);
  const [periodAMonth, setAMonth] = useState(0);
  const [periodAEnd, setAEnd] = useState(11);
  const [periodBYear, setBYear] = useState(year - 1);
  const [periodBMonth, setBMonth] = useState(0);
  const [periodBEnd, setBEnd] = useState(11);

  const aData = useCombinedYear(unitParam, periodAYear);
  const bData = useCombinedYear(unitParam, periodBYear);

  const sumRange = (data: Record<number, EntriesMap>, start: number, end: number) => {
    const agg: EntriesMap = {};
    for (let m = start; m <= end; m++) {
      const s = calcMonth(data[m] || {}, m, activeCustomRows(customRows, year, m));
      Object.entries(s.byGroup).forEach(([k, v]) => { agg[k] = (agg[k] || 0) + v; });
    }
    return agg;
  };
  const totalsRange = (data: Record<number, EntriesMap>, start: number, end: number) => {
    let receita = 0, receitaLiquida = 0, despesa = 0, resultado = 0;
    for (let m = start; m <= end; m++) {
      const s = calcMonth(data[m] || {}, m, activeCustomRows(customRows, year, m));
      receita += s.receitaBruta; receitaLiquida += s.receitaLiquida; despesa += s.despesaTotal; resultado += s.resultado;
    }
    // Margem do período sobre a receita LÍQUIDA (D4), como `calcMonth` faz mês a mês.
    return { receita, despesa, resultado, margem: receitaLiquida > 0 ? (resultado / receitaLiquida) * 100 : 0 };
  };

  const aGroups = sumRange(aData, periodAMonth, periodAEnd);
  const bGroups = sumRange(bData, periodBMonth, periodBEnd);
  const aT = totalsRange(aData, periodAMonth, periodAEnd);
  const bT = totalsRange(bData, periodBMonth, periodBEnd);

  const unitMeta = unit === "ALL"
    ? { name: "Consolidado", color: "var(--primary)" }
    : units.find((u) => u.id === unit);

  const aLabel = `${MONTHS_FULL[periodAMonth].slice(0,3)}–${MONTHS_FULL[periodAEnd].slice(0,3)}/${periodAYear}`;
  const bLabel = `${MONTHS_FULL[periodBMonth].slice(0,3)}–${MONTHS_FULL[periodBEnd].slice(0,3)}/${periodBYear}`;

  const totalsChart = [
    { metric: "Faturamento", A: Math.round(aT.receita), B: Math.round(bT.receita) },
    { metric: "Despesa", A: Math.round(aT.despesa), B: Math.round(bT.despesa) },
    { metric: "Resultado", A: Math.round(aT.resultado), B: Math.round(bT.resultado) },
  ];
  const groupsChart = GRUPOS_DESPESA
    .map((g) => ({ name: g.label, A: Math.round(aGroups[g.id] || 0), B: Math.round(bGroups[g.id] || 0) }))
    .filter((d) => d.A || d.B);

  async function doExport(kind: "xlsx" | "pdf") {
    try {
      const mod = await import("@/lib/finance/export-data");
      const rows = mod.buildCompareRows({
        aLabel, bLabel, aGroups, bGroups, aTotals: aT, bTotals: bT,
      });
      const title = `Análise ${unitMeta?.name ?? ""}`.trim();
      const file = `Analise_${(unitMeta?.name ?? "GLM").replace(/\s+/g,"_")}_${periodAYear}_vs_${periodBYear}`;
      if (kind === "xlsx") {
        await mod.exportRowsXlsx({ title, sheetName: "Análise", rows, fileName: `${file}.xlsx`,
          colWidths: [30, 18, 18, 18, 14] });
      } else {
        await mod.exportRowsPdf({ title: `${title} — ${aLabel} vs ${bLabel}`,
          subtitle: `gerado em ${new Date().toLocaleDateString("pt-BR")}`,
          rows, fileName: `${file}.pdf` });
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
            Análise comparativa — <span className="text-primary">{unitMeta?.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground">Compare dois períodos lado a lado.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => doExport("xlsx")} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40">
            <FileSpreadsheet className="size-3.5" /> Excel
          </button>
          <button onClick={() => doExport("pdf")} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40">
            <Download className="size-3.5" /> PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <PeriodPicker title="Período A" year={periodAYear} setYear={setAYear} from={periodAMonth} setFrom={setAMonth} to={periodAEnd} setTo={setAEnd} accent="var(--primary)" />
        <PeriodPicker title="Período B" year={periodBYear} setYear={setBYear} from={periodBMonth} setFrom={setBMonth} to={periodBEnd} setTo={setBEnd} accent="var(--chart-3)" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompareKpi label="Faturamento" a={aT.receita} b={bT.receita} />
        <CompareKpi label="Despesa total" a={aT.despesa} b={bT.despesa} invert />
        <CompareKpi label="Resultado" a={aT.resultado} b={bT.resultado} />
        <CompareKpi label="Margem" a={aT.margem} b={bT.margem} kind="pct" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-sm font-semibold mb-2">Totais — A vs B</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={totalsChart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="metric" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
              <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} tickFormatter={(v) => fmtCompact(Number(v))} />
              <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE}
                formatter={(v: number) => fmtBRL(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="A" name={aLabel} fill="var(--primary)" radius={[4,4,0,0]} />
              <Bar dataKey="B" name={bLabel} fill="var(--chart-3)" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-sm font-semibold mb-2">Despesa por grupo</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={groupsChart} layout="vertical" margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} tickFormatter={(v) => fmtCompact(Number(v))} />
              <YAxis type="category" dataKey="name" stroke="var(--muted-foreground)" tick={{ fontSize: 10 }} width={110} />
              <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE}
                formatter={(v: number) => fmtBRL(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="A" name={aLabel} fill="var(--primary)" radius={[0,4,4,0]} />
              <Bar dataKey="B" name={bLabel} fill="var(--chart-3)" radius={[0,4,4,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <div className="grid min-w-[560px] grid-cols-[1fr_140px_140px_120px] px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
          <div>Grupo</div>
          <div className="text-right">Período A</div>
          <div className="text-right">Período B</div>
          <div className="text-right">Variação</div>
        </div>
        {/* Todos os grupos, o `caixa` («Abaixo da linha») inclusive — a tabela compara o que saiu, não só o resultado. */}
        {SCHEMA.map((g) => {
          const a = aGroups[g.id] || 0;
          const b = bGroups[g.id] || 0;
          const diff = a - b;
          const pct = b !== 0 ? (diff / Math.abs(b)) * 100 : a !== 0 ? 100 : 0;
          const better = g.papel === "receita" ? diff >= 0 : diff <= 0;
          return (
            <div key={g.id} className="grid min-w-[560px] grid-cols-[1fr_140px_140px_120px] px-4 py-2 text-sm border-b border-border/30 hover:bg-accent/30">
              <div className="font-medium">{g.label}</div>
              <div className="text-right font-mono">{fmtBRL(a)}</div>
              <div className="text-right font-mono text-muted-foreground">{fmtBRL(b)}</div>
              <div className={cn("text-right font-mono text-xs", better ? "text-positive" : "text-warning")}>
                {diff >= 0 ? "+" : ""}{pct.toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PeriodPicker({
  title, year, setYear, from, setFrom, to, setTo, accent,
}: {
  title: string; year: number; setYear: (v: number) => void;
  from: number; setFrom: (v: number) => void;
  to: number; setTo: (v: number) => void; accent: string;
}) {
  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear(); y++) years.push(y);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="size-2 rounded-full" style={{ background: accent }} />
        <span className="font-display text-sm font-semibold">{title}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NativeSelect size="sm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </NativeSelect>
        <NativeSelect size="sm" value={from} onChange={(e) => setFrom(Number(e.target.value))}>
          {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
        </NativeSelect>
        <NativeSelect size="sm" value={to} onChange={(e) => setTo(Number(e.target.value))}>
          {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
        </NativeSelect>
      </div>
    </div>
  );
}

function CompareKpi({ label, a, b, kind, invert }: { label: string; a: number; b: number; kind?: "money" | "pct"; invert?: boolean }) {
  const diff = a - b;
  const pct = b !== 0 ? (diff / Math.abs(b)) * 100 : 0;
  const better = invert ? diff <= 0 : diff >= 0;
  const fmt = (v: number) => kind === "pct" ? `${v.toFixed(1)}%` : fmtBRL(v);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-display text-xl font-semibold mt-1">{fmt(a)}</div>
      <div className="text-xs text-muted-foreground mt-1">B: {fmt(b)}</div>
      <div className={cn("text-xs mt-1 font-mono", better ? "text-positive" : "text-warning")}>
        {diff >= 0 ? "+" : ""}{pct.toFixed(1)}%
      </div>
    </div>
  );
}
