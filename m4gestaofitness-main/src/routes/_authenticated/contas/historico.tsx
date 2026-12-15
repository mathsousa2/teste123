import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueries } from "@tanstack/react-query";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { usePeriod } from "@/components/app/PeriodContext";
import {
  getYearEntries, listUnits, listYearsWithData,
} from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import {
  MONTHS, calcMonth, fmtBRL, type EntriesMap,
  activeCustomRows,
} from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries } from "@/lib/finance/combine";
import { StatStrip } from "@/components/app/StatStrip";

export const Route = createFileRoute("/_authenticated/contas/historico")({
  head: () => ({ meta: [{ title: "Histórico — M4 Contas" }] }),
  component: HistoricoPage,
});

function HistoricoPage() {
  const { unit } = usePeriod();
  const unitParam = unit === "ALL" ? null : unit;
  const fetchUnits = useServerFn(listUnits);
  const fetchYears = useServerFn(listYearsWithData);
  const fetchYear = useServerFn(getYearEntries);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);

  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const { data: years = [] } = useQuery({ queryKey: ["years"], queryFn: () => fetchYears() });
  const { data: extras = [] } = useQuery({ queryKey: ["extras", unitParam], queryFn: () => fetchExtras({ data: { unitId: unitParam } }), staleTime: 30_000 });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitParam],
    queryFn: () => fetchCustomRows({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });

  const yearQueries = useQueries({
    queries: years.map((y) => ({
      queryKey: ["yearEntries", unitParam, y],
      queryFn: () => fetchYear({ data: { unitId: unitParam, year: y } }),
    })),
  });

  const unitMeta = unit === "ALL"
    ? { name: "Consolidado", color: "var(--primary)" }
    : units.find((u) => u.id === unit);

  const summaries = years.map((y, idx) => {
    const byMonth = (yearQueries[idx]?.data || {}) as Record<number, EntriesMap>;
    let receita = 0, receitaLiquida = 0, despesa = 0, resultado = 0;
    const monthly: { m: number; receita: number; resultado: number }[] = [];
    for (let m = 0; m < 12; m++) {
      const d = byMonth[m] || {};
      const ex = extrasByRowForMonth(extras, y, m, unitParam);
      const combined = combineEntries(d, ex.totals, ex.fixed);
      const s = calcMonth(combined, m, activeCustomRows(customRows, y, m));
      receita += s.receitaBruta; receitaLiquida += s.receitaLiquida; despesa += s.despesaTotal; resultado += s.resultado;
      monthly.push({ m, receita: s.receitaBruta, resultado: s.resultado });
    }
    // Margem do ano sobre a receita LÍQUIDA (D4), como `calcMonth` faz mês a mês.
    const margem = receitaLiquida > 0 ? (resultado / receitaLiquida) * 100 : 0;
    return { year: y, receita, despesa, resultado, margem, monthly };
  });

  async function doExport(kind: "xlsx" | "pdf") {
    try {
      const mod = await import("@/lib/finance/export-data");
      const rows = mod.buildHistoryRows(summaries);
      const title = `Histórico ${unitMeta?.name ?? ""}`.trim();
      const file = `Historico_${(unitMeta?.name ?? "GLM").replace(/\s+/g,"_")}`;
      if (kind === "xlsx") {
        await mod.exportRowsXlsx({ title, sheetName: "Histórico", rows, fileName: `${file}.xlsx`,
          colWidths: [10, 16, 16, 16, 12] });
      } else {
        await mod.exportRowsPdf({ title,
          subtitle: `gerado em ${new Date().toLocaleDateString("pt-BR")}`,
          rows, fileName: `${file}.pdf`, orientation: "portrait" });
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
            Histórico — <span style={{ color: unitMeta?.color as string }}>{unitMeta?.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Resultados ano a ano · cadastros aplicados.
          </p>
        </div>
        {years.length > 0 && (
          <div className="flex items-center gap-2">
            <button onClick={() => doExport("xlsx")} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40">
              <FileSpreadsheet className="size-3.5" /> Excel
            </button>
            <button onClick={() => doExport("pdf")} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:border-foreground/40">
              <Download className="size-3.5" /> PDF
            </button>
          </div>
        )}
      </div>

      {years.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Sem dados registrados ainda. Faça lançamentos para popular o histórico.
        </div>
      ) : (
        <div className="space-y-3">
          {summaries.map((s) => (
            <details key={s.year} className="rounded-xl border border-border bg-card overflow-hidden group">
              <summary className="cursor-pointer list-none px-4 py-3 hover:bg-accent/40 sm:grid sm:grid-cols-[80px_repeat(4,minmax(0,1fr))] sm:items-center sm:gap-4">
                <div className="font-display text-lg font-semibold">{s.year}</div>
                <StatStrip
                  stats={[
                    { label: "Receita", value: fmtBRL(s.receita) },
                    { label: "Despesa", value: fmtBRL(s.despesa), valueClassName: "text-warning" },
                    {
                      label: "Resultado",
                      value: fmtBRL(s.resultado),
                      valueClassName: s.resultado >= 0 ? "text-positive" : "text-warning",
                    },
                    {
                      label: "Margem",
                      value: `${s.margem.toFixed(1)}%`,
                      valueClassName: s.margem >= 0 ? "text-positive" : "text-warning",
                    },
                  ]}
                />
              </summary>

              <div className="border-t border-border px-4 py-3">
                <div className="grid grid-cols-12 gap-1">
                  {s.monthly.map((m) => {
                    const max = Math.max(...s.monthly.map((x) => Math.abs(x.resultado)), 1);
                    const h = Math.max(4, (Math.abs(m.resultado) / max) * 80);
                    return (
                      <div key={m.m} className="flex min-w-0 flex-col items-center gap-1">
                        <div className="h-20 flex w-full items-end justify-center">
                          <div className="w-full max-w-6 rounded-t"

                            style={{ height: `${h}px`, background: m.resultado >= 0 ? "var(--positive)" : "var(--primary)" }}
                            title={`${MONTHS[m.m]}: ${fmtBRL(m.resultado)}`} />
                        </div>
                        <div className="text-[10px] text-muted-foreground">{MONTHS[m.m]}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
