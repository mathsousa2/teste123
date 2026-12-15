import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line, LabelList,
} from "recharts";
import { usePeriod } from "@/components/app/PeriodContext";
import { KpiCard } from "@/components/app/KpiCard";
import { getYearEntries, listUnits } from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import { GRUPOS_DESPESA, MONTHS, calcMonth, activeCustomRows, fmtBRL, fmtCompact, type EntriesMap } from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries, effectiveMonthlyValue, installmentIndex } from "@/lib/finance/combine";
import { CHART_PALETTE, TOOLTIP_CONTENT_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "@/lib/finance/chart-theme";

export const Route = createFileRoute("/_authenticated/contas/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — M4 Contas" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { unit, year, month } = usePeriod();
  const fetchYear = useServerFn(getYearEntries);
  const fetchUnits = useServerFn(listUnits);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);

  const unitParam = unit === "ALL" ? null : unit;
  const { data: units = [] } = useQuery({
    queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000,
  });
  const { data: byMonth = {}, isLoading } = useQuery({
    queryKey: ["yearEntries", unitParam, year],
    queryFn: () => fetchYear({ data: { unitId: unitParam, year } }),
  });
  const { data: extras = [] } = useQuery({
    queryKey: ["extras", unitParam], queryFn: () => fetchExtras({ data: { unitId: unitParam } }), staleTime: 30_000,
  });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitParam],
    queryFn: () => fetchCustomRows({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });

  const unitMeta =
    unit === "ALL"
      ? { name: "Consolidado", color: "var(--primary)" }
      : units.find((u) => u.id === unit);

  // Combine extras per month
  const combinedByMonth: Record<number, EntriesMap> = {};
  for (let m = 0; m < 12; m++) {
    const d = byMonth[m] || {};
    const ex = extrasByRowForMonth(extras, year, m, unit === "ALL" ? null : unit);
    combinedByMonth[m] = combineEntries(d, ex.totals, ex.fixed);
  }
  const monthly = Array.from({ length: 12 }, (_, m) => calcMonth(combinedByMonth[m], m, activeCustomRows(customRows, year, m)));
  const current = monthly[month];
  const monthsHasData = monthly.some((m) => m.receitaBruta || m.despesaTotal);

  const trend = monthly.map((m, i) => ({
    month: MONTHS[i],
    Faturamento: Math.round(m.receitaBruta),
    Despesa: Math.round(m.despesaTotal),
    Resultado: Math.round(m.resultado),
  }));
  const marginTrend = monthly.map((m, i) => ({
    month: MONTHS[i],
    Margem: m.receitaBruta > 0 ? +(m.margem.toFixed(1)) : 0,
  }));

  // As fatias são os grupos de DESPESA (deduções, variáveis, fixos, D&A, financeiro) — as mesmas
  // partes do KPI «Despesa total». O grupo `caixa` (principal, CAPEX, amortização extra) fica fora:
  // sai do caixa, mas não é despesa. (Antes, o «Não Operacional» era quebrado à mão em
  // Investimentos + Financiamento por misturar as duas coisas; o schema por natureza já separa.)
  const composition = GRUPOS_DESPESA.map((g) => ({
    name: g.label, value: Math.round(current.byGroup[g.id] || 0),
  }))
    .filter((d) => d.value > 0)
    .map((d, i) => ({ ...d, color: CHART_PALETTE[i % CHART_PALETTE.length] }));


  const ytdReceita = monthly.reduce((s, m) => s + m.receitaBruta, 0);
  const ytdDespesa = monthly.reduce((s, m) => s + m.despesaTotal, 0);
  const ytdResult = monthly.reduce((s, m) => s + m.resultado, 0);

  const [busy, setBusy] = useState<"" | "xlsx" | "pdf">("");
  async function exportFile(kind: "xlsx" | "pdf") {
    setBusy(kind);
    try {
      const mod = await import("@/lib/finance/export-data");
      // M5: o export precisa das linhas personalizadas e dos avulsos/parcelados,
      // senão o Excel/PDF sai com subtotal diferente do que a tela mostra.
      const extraLinesByMonth: Record<number, import("@/lib/finance/export-data").DreExtraLine[]> = {};
      for (let m = 0; m < 12; m++) {
        const items = extrasByRowForMonth(extras, year, m, unit === "ALL" ? null : unit).items;
        extraLinesByMonth[m] = items
          .filter((it) => it.kind === "entrada" || it.kind === "despesa")
          .map((it) => {
            const idx = installmentIndex(it, year, m);
            const suffix = idx && it.installments_total ? ` (${idx}/${it.installments_total})` : "";
            return {
              groupId: it.row_id,
              label: `${it.label}${suffix}`,
              value: effectiveMonthlyValue(it, year, m),
            };
          });
      }
      const args = {
        title: `M4_${unitMeta?.name ?? "Grupo"}`,
        year, byMonth: combinedByMonth,
        customRows, extraLinesByMonth,
      };
      if (kind === "xlsx") await mod.exportYearXlsx(args);
      else await mod.exportYearPdf(args);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao exportar");
    } finally { setBusy(""); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-semibold">
            Dashboard — <span style={{ color: unitMeta?.color as string }}>{unitMeta?.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastros recorrentes aplicados automaticamente.
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={() => exportFile("xlsx")} disabled={!!busy}
            className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5 disabled:opacity-50">
            <FileSpreadsheet className="size-3.5" /> {busy === "xlsx" ? "..." : "Excel"}
          </button>
          <button onClick={() => exportFile("pdf")} disabled={!!busy}
            className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5 disabled:opacity-50">
            <Download className="size-3.5" /> {busy === "pdf" ? "..." : "PDF"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label={`Faturamento · ${MONTHS[month]}`} value={fmtBRL(current.receitaBruta)} accent={unitMeta?.color as string} />
        <KpiCard label="Despesa total" value={fmtBRL(current.despesaTotal)} tone="negative" />
        <KpiCard label="Resultado líquido" value={fmtBRL(current.resultado)}
          tone={current.resultado >= 0 ? "positive" : "negative"} />
        <KpiCard label="Margem" value={`${current.margem.toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <KpiCard label={`YTD ${year} · Faturamento`} value={fmtBRL(ytdReceita)} />
        <KpiCard label="YTD · Despesa" value={fmtBRL(ytdDespesa)} tone="negative" />
        <KpiCard label="YTD · Resultado" value={fmtBRL(ytdResult)} tone={ytdResult >= 0 ? "positive" : "negative"} />
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-semibold mb-2">Faturamento · Despesa · Resultado · {MONTHS[month]}</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={[
            { name: "Faturamento", value: current.receitaBruta },
            { name: "Despesa", value: current.despesaTotal },
            { name: "Resultado", value: current.resultado },
          ]} margin={{ left: 0, right: 8, top: 16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="name" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
            <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} tickFormatter={(v) => fmtCompact(Number(v))} />
            <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(v: number) => fmtBRL(v)} />
            <Bar dataKey="value" name="Valor" radius={[4, 4, 0, 0]}>
              {["var(--primary)", "var(--chart-3)", current.resultado >= 0 ? "var(--positive)" : "var(--negative)"].map((c, i) => <Cell key={i} fill={c} />)}
              <LabelList dataKey="value" position="top" formatter={(v: number) => fmtCompact(Number(v))} fill="var(--foreground)" fontSize={11} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-4">
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="font-display text-sm font-semibold">Mês a mês — {year}</h3>
            <span className="text-[11px] text-muted-foreground">em R$</span>
          </div>
          {isLoading ? <div className="h-72 grid place-items-center text-sm text-muted-foreground">Carregando…</div>
            : !monthsHasData ? <div className="h-72 grid place-items-center text-sm text-muted-foreground">Sem dados para este ano.</div>
            : (
            <ResponsiveContainer width="100%" height={288}>
              <BarChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
                <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} tickFormatter={(v) => fmtCompact(Number(v))} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(v: number) => fmtBRL(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Faturamento" fill="var(--chart-2)" radius={[4,4,0,0]} />
                <Bar dataKey="Despesa" fill="var(--primary)" radius={[4,4,0,0]} />
                <Bar dataKey="Resultado" fill="var(--chart-3)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-sm font-semibold mb-2">Composição da despesa · {MONTHS[month]}</h3>
          {composition.length === 0 ? <div className="h-72 grid place-items-center text-sm text-muted-foreground">Sem despesas neste mês.</div>
            : (
            <ResponsiveContainer width="100%" height={288}>
              <PieChart>
                <Pie data={composition} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} stroke="var(--background)" strokeWidth={2}>
                  {composition.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(v: number) => fmtBRL(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-semibold mb-2">Margem líquida · {year}</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={marginTrend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="month" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
            <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE}
              formatter={(v: number) => `${v}%`} />
            <Line dataKey="Margem" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
