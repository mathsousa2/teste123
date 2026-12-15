import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient, useIsMutating } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { ChevronDown, Download, FileSpreadsheet, Eraser, Plus, Trash2, Bell, CornerUpRight, GripVertical, Pin, Search, X, Pencil, Info, Lock, RotateCcw, CloudCheck, Loader2, MoreVertical, TrendingDown, FileText } from "lucide-react";
import { toast } from "sonner";
import { usePeriod } from "@/components/app/PeriodContext";
import { MoneyInput } from "@/components/app/MoneyInput";
import { KpiCard } from "@/components/app/KpiCard";
import { AddExtraDialog, type NewExtraPayload } from "@/components/app/AddExtraDialog";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/app/NativeSelect";
import {
  getEntries, getCurrentRole, upsertEntry, listUnits,
  getEntriesAggregated, getYearEntries, getEntriesOrigem,
  type EntryOrigem,
} from "@/lib/finance/entries.functions";
import { listExtras, saveExtra, deleteExtra, moveExtraGroup, setFixedExpense, unfixFixedExpense } from "@/lib/finance/extras.functions";
import { getMonthClose } from "@/lib/finance/freeze.functions";
import { listCustomRows, addCustomRow, renameCustomRow, deleteCustomRow } from "@/lib/finance/custom-rows.functions";
import { listRowOrder, saveRowOrder } from "@/lib/finance/row-order.functions";
import { listRescisaoItens, saveRescisaoItens } from "@/lib/finance/rescisao.functions";
import { clearMonth } from "@/lib/finance/batch.functions";
import {
  SCHEMA, MONTHS, MONTHS_FULL, calcMonth, fmtBRL, sumGroup, buildRowOrderMap, sortRowsByOrder,
  activeCustomRows, customActive,
  type DreGroup, type EntriesMap, type CustomRowRef, type RowOrderMap, type MonthSummary,
  aceitaDespesaExtra,
} from "@/lib/finance/schema";
import {
  extrasByRowForMonth, extrasByGroupForMonth, combineEntries,
  installmentIndex, iptuReminder, KIND_LABEL, effectiveMonthlyValue, type Extra,
} from "@/lib/finance/combine";
import { estadosDoMes, contarRespostas, gravaVizinha, type EstadoDaLinha } from "@/lib/finance/dre/estadoDaLinha";
import {
  faixaDepoisDe, numeroDoGrupo, tomDoValor, pctDe, terceirosDoMes, alunosNoPontoDeEquilibrio, comSubRotulo,
  LEGENDA_CAIXA, type FaixaDaEscada,
} from "@/lib/finance/dre/escada";
import { Faixa, FaixaTerceiros } from "@/components/finance/dre/Faixa";
import { Ponto } from "@/components/finance/dre/Ponto";
import { ChipOrigem } from "@/components/finance/dre/ChipOrigem";
import { ReguaRespostas } from "@/components/finance/dre/ReguaRespostas";
import { BotaoNaoTem, CampoNaoTem } from "@/components/finance/dre/NaoTem";
import { cn } from "@/lib/utils";

const normalizeStr = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// D7 (folha de 15/09): `da` e `caixa` não aceitam despesa extra nem nova linha; `receita` aceita
// entrada extra e nova linha; os demais (deducao · variavel · fixo · financeiro) aceitam as duas.
const aceitaNovaLinha = (g: DreGroup) => g.papel !== "da" && g.papel !== "caixa";

function groupHasSearchMatch(
  group: DreGroup,
  term: string,
  opts: {
    fixedMap: Record<string, number>;
    groupExtras: Extra[];
    customRows: CustomRowRef[];
    year: number;
    month: number;
  },
): boolean {
  if (!term) return true;
  if (normalizeStr(group.label).includes(term)) return true;
  for (const r of group.rows) if (normalizeStr(r.name).includes(term)) return true;
  for (const e of opts.groupExtras) if (normalizeStr(e.label).includes(term)) return true;
  for (const cr of opts.customRows) {
    if (cr.group_id !== group.id) continue;
    if (!customActive(cr, opts.year, opts.month)) continue;
    if (normalizeStr(cr.name).includes(term)) return true;
  }
  // fixed rows already appear in group.rows (SCHEMA), just noted for clarity
  void opts.fixedMap;
  return false;
}

export const Route = createFileRoute("/_authenticated/contas/lancamentos")({
  head: () => ({ meta: [{ title: "Lançamentos — M4 Contas" }] }),
  component: LancamentosPage,
});

function LancamentosPage() {
  const { unit, year, month } = usePeriod();
  const fetchUnits = useServerFn(listUnits);
  const { data: units = [] } = useQuery({
    queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000,
  });
  if (unit === "ALL") {
    return <AggregatedView year={year} month={month} units={units} />;
  }
  return <UnitView unitId={unit} year={year} month={month} units={units} />;
}

type UnitMeta = { id: string; name: string; color: string };

function ExportDialogTrigger({
  currentUnitId, currentUnitName, currentYear, currentMonth, units,
}: {
  currentUnitId: string | null;
  currentUnitName: string;
  currentYear: number;
  currentMonth: number;
  units: UnitMeta[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5"
      >
        <Download className="size-3.5" /> Exportar
      </button>
      {open && (
        <ExportDialog
          onClose={() => setOpen(false)}
          currentUnitId={currentUnitId}
          currentUnitName={currentUnitName}
          currentYear={currentYear}
          currentMonth={currentMonth}
          units={units}
        />
      )}
    </>
  );
}

function ExportDialog({
  onClose, currentUnitId, currentUnitName, currentYear, currentMonth, units,
}: {
  onClose: () => void;
  currentUnitId: string | null;
  currentUnitName: string;
  currentYear: number;
  currentMonth: number;
  units: UnitMeta[];
}) {
  const [what, setWhat] = useState<"lancamentos" | "resumo">("lancamentos");
  const [format, setFormat] = useState<"xlsx" | "pdf">("xlsx");
  const [unitsMode, setUnitsMode] = useState<"current" | "select">("current");
  const [selUnits, setSelUnits] = useState<string[]>(
    currentUnitId ? [currentUnitId] : units.map((u) => u.id),
  );
  const [periodMode, setPeriodMode] = useState<"current" | "month" | "range">("current");
  const [pickMonth, setPickMonth] = useState(currentMonth);
  const [pickYear, setPickYear] = useState(currentYear);
  const [rangeFromM, setRangeFromM] = useState(0);
  const [rangeFromY, setRangeFromY] = useState(currentYear);
  const [rangeToM, setRangeToM] = useState(currentMonth);
  const [rangeToY, setRangeToY] = useState(currentYear);
  const [busy, setBusy] = useState(false);

  const effectiveFormat: "xlsx" | "pdf" = what === "resumo" ? "pdf" : format;
  const effectiveUnitIds: string[] =
    unitsMode === "current"
      ? (currentUnitId ? [currentUnitId] : units.map((u) => u.id))
      : selUnits;

  function monthsList(): { y: number; m: number }[] {
    if (periodMode === "current") return [{ y: currentYear, m: currentMonth }];
    if (periodMode === "month") return [{ y: pickYear, m: pickMonth }];
    const out: { y: number; m: number }[] = [];
    let y = rangeFromY, m = rangeFromM;
    while (y < rangeToY || (y === rangeToY && m <= rangeToM)) {
      out.push({ y, m });
      m++; if (m > 11) { m = 0; y++; }
      if (out.length > 120) break;
    }
    return out;
  }
  const mList = monthsList();
  const yearsInvolved = Array.from(new Set(mList.map((x) => x.y))).sort();

  const fetchYear = useServerFn(getYearEntries);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);

  const consolidated = effectiveUnitIds.length !== 1;
  const unitLabel = consolidated
    ? (effectiveUnitIds.length === units.length ? "Todas (consolidado)" : `${effectiveUnitIds.length} unidades (consolidado)`)
    : (units.find((u) => u.id === effectiveUnitIds[0])?.name ?? effectiveUnitIds[0] ?? currentUnitName);

  const periodLabel =
    periodMode === "current" ? `${MONTHS_FULL[currentMonth]}/${currentYear}` :
    periodMode === "month" ? `${MONTHS_FULL[pickMonth]}/${pickYear}` :
    `${MONTHS_FULL[rangeFromM]}/${rangeFromY} → ${MONTHS_FULL[rangeToM]}/${rangeToY}`;

  const whatLabel = what === "lancamentos" ? "Lançamentos" : "Resumo do investidor";
  const fmtLabel = effectiveFormat === "xlsx" ? "Excel" : "PDF";
  const canRun = effectiveUnitIds.length > 0 && mList.length > 0 && !busy;

  async function loadByYear(): Promise<{
    year: number;
    byMonth: Record<number, EntriesMap>;
    months: number[];
    customRows: CustomRowRef[];
    extraLinesByMonth: Record<number, import("@/lib/finance/export-data").DreExtraLine[]>;
  }[]> {
    const extrasPerUnit = new Map<string, Awaited<ReturnType<typeof fetchExtras>>>();
    const customPerUnit = new Map<string, CustomRowRef[]>();
    await Promise.all(
      effectiveUnitIds.map(async (uid) => {
        const [ex, cr] = await Promise.all([
          fetchExtras({ data: { unitId: uid } }),
          fetchCustomRows({ data: { unitId: uid } }),
        ]);
        extrasPerUnit.set(uid, ex);
        customPerUnit.set(uid, cr as CustomRowRef[]);
      }),
    );
    const perUnitYear = new Map<string, Map<number, Record<number, EntriesMap>>>();
    await Promise.all(
      effectiveUnitIds.flatMap((uid) =>
        yearsInvolved.map(async (y) => {
          const rows = await fetchYear({ data: { unitId: uid, year: y } });
          const byM: Record<number, EntriesMap> = {};
          for (let m = 0; m < 12; m++) {
            const d = rows[m] || {};
            const ex = extrasByRowForMonth(extrasPerUnit.get(uid) ?? [], y, m, uid);
            byM[m] = combineEntries(d, ex.totals, ex.fixed);
          }
          if (!perUnitYear.has(uid)) perUnitYear.set(uid, new Map());
          perUnitYear.get(uid)!.set(y, byM);
        }),
      ),
    );
    return yearsInvolved.map((y) => {
      const months = mList.filter((x) => x.y === y).map((x) => x.m);
      const byMonth: Record<number, EntriesMap> = {};
      for (let m = 0; m < 12; m++) {
        const merged: EntriesMap = {};
        for (const uid of effectiveUnitIds) {
          const yMap = perUnitYear.get(uid)?.get(y);
          const src = yMap?.[m] || {};
          for (const [k, v] of Object.entries(src)) {
            merged[k] = (merged[k] || 0) + Number(v || 0);
          }
        }
        byMonth[m] = merged;
      }
      // Union customRows across selected units
      const customRows: CustomRowRef[] = [];
      for (const uid of effectiveUnitIds) {
        for (const cr of customPerUnit.get(uid) ?? []) customRows.push(cr);
      }
      // Build per-month list of group-kind extra lines (entrada/despesa) with labels
      const extraLinesByMonth: Record<number, import("@/lib/finance/export-data").DreExtraLine[]> = {};
      for (const m of months) {
        const lines: import("@/lib/finance/export-data").DreExtraLine[] = [];
        for (const uid of effectiveUnitIds) {
          const items = extrasByRowForMonth(extrasPerUnit.get(uid) ?? [], y, m, uid).items;
          for (const it of items) {
            if (it.kind !== "entrada" && it.kind !== "despesa") continue;
            const value = effectiveMonthlyValue(it, y, m);
            const idx = installmentIndex(it, y, m);
            const suffix = idx && it.installments_total ? ` (${idx}/${it.installments_total})` : "";
            const unitTag = consolidated ? ` — ${units.find((u) => u.id === uid)?.name ?? uid}` : "";
            lines.push({ groupId: it.row_id, label: `${it.label}${suffix}${unitTag}`, value });
          }
        }
        extraLinesByMonth[m] = lines;
      }
      return { year: y, byMonth, months, customRows, extraLinesByMonth };
    });
  }


  async function run() {
    setBusy(true);
    try {
      const yearsData = await loadByYear();
      const mod = await import("@/lib/finance/export-data");
      const baseTitle = consolidated
        ? "M4_Consolidado"
        : `M4_${(effectiveUnitIds[0] ? (units.find((u) => u.id === effectiveUnitIds[0])?.name ?? effectiveUnitIds[0]) : currentUnitName).replace(/\s+/g, "_")}`;
      const periodTag =
        periodMode === "current" ? `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}` :
        periodMode === "month" ? `${pickYear}-${String(pickMonth + 1).padStart(2, "0")}` :
        `${rangeFromY}-${String(rangeFromM + 1).padStart(2, "0")}_a_${rangeToY}-${String(rangeToM + 1).padStart(2, "0")}`;
      const fileBase = `${baseTitle}_${periodTag}`;
      const subtitle = `${unitLabel} · ${periodLabel}`;

      if (what === "lancamentos") {
        if (effectiveFormat === "xlsx") {
          await mod.exportDreMultiXlsx({ title: baseTitle, subtitle, fileBase, years: yearsData });
        } else {
          await mod.exportDreMultiPdf({ title: baseTitle, subtitle, fileBase, years: yearsData });
        }
      } else {
        const monthsFlat: { year: number; month: number; byMonth: EntriesMap; customRows: CustomRowRef[] }[] = [];
        for (const y of yearsData) {
          for (const m of y.months) monthsFlat.push({ year: y.year, month: m, byMonth: y.byMonth[m] || {}, customRows: y.customRows });
        }
        const sections = mod.buildInvestorSummarySections({ months: monthsFlat });
        await mod.exportSummaryPdf({
          fileName: `${fileBase}_Resumo.pdf`,
          unitName: unitLabel,
          investorName: "—",
          periodLabel,
          sections,
        });
      }
      toast.success("Arquivo gerado");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    } finally {
      setBusy(false);
    }
  }

  const yrOptions = Array.from({ length: 6 }, (_, i) => currentYear - 3 + i);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Exportar</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">O que exportar</div>
            <div className="flex flex-col gap-1.5 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={what === "lancamentos"} onChange={() => setWhat("lancamentos")} />
                Lançamentos (DRE)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={what === "resumo"} onChange={() => setWhat("resumo")} />
                Resumo do investidor
              </label>
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">Formato</div>
            <div className="inline-flex rounded-md border border-border p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFormat("xlsx")}
                disabled={what === "resumo"}
                className={cn("px-3 py-1.5 rounded", effectiveFormat === "xlsx" ? "bg-primary text-primary-foreground" : "hover:bg-accent", what === "resumo" && "opacity-40 cursor-not-allowed")}
              >Excel</button>
              <button
                type="button"
                onClick={() => setFormat("pdf")}
                className={cn("px-3 py-1.5 rounded", effectiveFormat === "pdf" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
              >PDF</button>
            </div>
            {what === "resumo" && (
              <div className="text-[10px] text-muted-foreground mt-1">Resumo do investidor é sempre PDF.</div>
            )}
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">Unidades</div>
            <div className="inline-flex rounded-md border border-border p-0.5 text-xs mb-2">
              <button type="button" onClick={() => setUnitsMode("current")} className={cn("px-3 py-1.5 rounded", unitsMode === "current" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>Unidade atual</button>
              <button type="button" onClick={() => setUnitsMode("select")} className={cn("px-3 py-1.5 rounded", unitsMode === "select" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>Selecionar</button>
            </div>
            {unitsMode === "select" && (
              <div className="flex flex-col gap-1.5">
                {units.map((u) => {
                  const checked = selUnits.includes(u.id);
                  return (
                    <label key={u.id} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => {
                          setSelUnits((arr) => v ? Array.from(new Set([...arr, u.id])) : arr.filter((x) => x !== u.id));
                        }}
                      />
                      {u.name}
                    </label>
                  );
                })}
                {selUnits.length >= 2 && (
                  <div className="text-[10px] text-muted-foreground">2+ unidades = consolidado (soma).</div>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">Período</div>
            <div className="inline-flex rounded-md border border-border p-0.5 text-xs mb-2">
              <button type="button" onClick={() => setPeriodMode("current")} className={cn("px-3 py-1.5 rounded", periodMode === "current" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>Mês atual</button>
              <button type="button" onClick={() => setPeriodMode("month")} className={cn("px-3 py-1.5 rounded", periodMode === "month" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>Escolher mês</button>
              <button type="button" onClick={() => setPeriodMode("range")} className={cn("px-3 py-1.5 rounded", periodMode === "range" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>Intervalo</button>
            </div>
            {periodMode === "month" && (
              <div className="flex items-center gap-2">
                <NativeSelect wrapperClassName="w-[130px]" value={String(pickMonth)} onChange={(e) => setPickMonth(Number(e.target.value))}>
                  {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </NativeSelect>
                <NativeSelect wrapperClassName="w-[92px]" className="font-mono" value={String(pickYear)} onChange={(e) => setPickYear(Number(e.target.value))}>
                  {yrOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </NativeSelect>
              </div>
            )}
            {periodMode === "range" && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">de</span>
                <NativeSelect wrapperClassName="w-[130px]" value={String(rangeFromM)} onChange={(e) => setRangeFromM(Number(e.target.value))}>
                  {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </NativeSelect>
                <NativeSelect wrapperClassName="w-[92px]" className="font-mono" value={String(rangeFromY)} onChange={(e) => setRangeFromY(Number(e.target.value))}>
                  {yrOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </NativeSelect>
                <span className="text-xs text-muted-foreground">até</span>
                <NativeSelect wrapperClassName="w-[130px]" value={String(rangeToM)} onChange={(e) => setRangeToM(Number(e.target.value))}>
                  {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </NativeSelect>
                <NativeSelect wrapperClassName="w-[92px]" className="font-mono" value={String(rangeToY)} onChange={(e) => setRangeToY(Number(e.target.value))}>
                  {yrOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </NativeSelect>
              </div>
            )}
          </div>

          <div className="rounded-md bg-accent/40 border border-border px-3 py-2 text-xs">
            <span className="text-muted-foreground">Será exportado:</span>{" "}
            <strong>{fmtLabel} · {whatLabel} · {unitLabel} · {periodLabel}</strong>
          </div>

          <div className="flex items-center gap-2 justify-end">
            <button type="button" onClick={onClose} className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent">Cancelar</button>
            <button
              type="button"
              onClick={run}
              disabled={!canRun}
              className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Download className="size-3.5" /> {busy ? "Gerando..." : "Exportar"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


function UnitView({
  unitId, year, month, units,
}: { unitId: string; year: number; month: number; units: UnitMeta[] }) {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [soTerceiros, setSoTerceiros] = useState(false);
  const fetchEntries = useServerFn(getEntries);
  const fetchYear = useServerFn(getYearEntries);
  const fetchRole = useServerFn(getCurrentRole);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);
  const fetchOrigem = useServerFn(getEntriesOrigem);
  const saveEntry = useServerFn(upsertEntry);
  const fetchMonthClose = useServerFn(getMonthClose);

  const keyArgs = { unitId, year, month };
  const entriesKey = ["entries", unitId, year, month] as const;
  const yearKey = ["yearEntries", unitId, year] as const;
  const extrasKey = ["extras", unitId] as const;
  const origemKey = ["entriesOrigem", unitId, year, month] as const;

  const { data: direct = {}, isLoading: entriesLoading, isError: entriesFalhou, refetch: refetchEntries } = useQuery({
    queryKey: entriesKey, queryFn: () => fetchEntries({ data: keyArgs }),
  });
  // A origem de cada linha (EVO · «não tem») — uma consulta por mês; o `LancarEvoDialog` a invalida.
  const { data: origens = {}, isLoading: origensLoading, isError: origensFalhou, refetch: refetchOrigens } = useQuery({
    queryKey: origemKey, queryFn: () => fetchOrigem({ data: keyArgs }), staleTime: 30_000,
  });
  const isLoading = entriesLoading || origensLoading;
  // §3: consulta que falha vira «não sei», não «tudo em branco». Sem as origens, um zero não se
  // distingue de «não tem» nem do zero que o EVO mediu — então a tela não afirma estado nenhum.
  const leituraFalhou = entriesFalhou || origensFalhou;
  const { data: byMonth = {} } = useQuery({
    queryKey: yearKey, queryFn: () => fetchYear({ data: { unitId, year } }),
  });
  const { data: extras = [] } = useQuery({
    queryKey: extrasKey, queryFn: () => fetchExtras({ data: { unitId } }), staleTime: 30_000,
  });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitId],
    queryFn: () => fetchCustomRows({ data: { unitId } }),
    staleTime: 30_000,
  });
  const fetchRowOrder = useServerFn(listRowOrder);
  const { data: rowOrderRows = [] } = useQuery({
    queryKey: ["rowOrder"], queryFn: () => fetchRowOrder(), staleTime: 60_000,
  });
  const rowOrderMap = buildRowOrderMap(rowOrderRows);
  const { data: role } = useQuery({
    queryKey: ["role"], queryFn: () => fetchRole(), staleTime: 60_000,
  });

  const { data: monthClose } = useQuery({
    queryKey: ["monthClose", unitId, year, month],
    queryFn: () => fetchMonthClose({ data: { unitId, year, month } }),
    staleTime: 30_000,
  });
  const mesFechado = monthClose?.fechado ?? false;
  // Mês fechado é trava dura: o servidor recusa, a UI nem oferece.
  const canEdit = (role?.canEdit ?? false) && !mesFechado;
  const unitMeta = units.find((u) => u.id === unitId);

  const monthExtras = extrasByRowForMonth(extras, year, month, unitId);
  const combined = combineEntries(direct, monthExtras.totals, monthExtras.fixed);
  const customAtivas = activeCustomRows(customRows, year, month);
  const summary = calcMonth(combined, month, customAtivas);
  // Os três estados de cada linha (valor · «não tem» · em branco), contados uma vez para a régua,
  // a bolinha e o «sem resposta» dos grupos. `null` quando uma das consultas falhou: não se
  // calcula estado sobre um `{}` de erro.
  const estados: Record<string, EstadoDaLinha> | null = leituraFalhou ? null : estadosDoMes({
    grupos: SCHEMA, month, direct, extrasMap: monthExtras.totals, fixedMap: monthExtras.fixed, origens, customRows: customAtivas,
  });
  const contagem = contarRespostas(estados ? Object.values(estados) : []);
  const terceiros = terceirosDoMes(combined, month);
  const alunosAtivos = direct["kpi_ativos"] || 0;

  // Combined byMonth for export
  const combinedByMonth: Record<number, EntriesMap> = {};
  for (let m = 0; m < 12; m++) {
    const d = byMonth[m] || {};
    const ex = extrasByRowForMonth(extras, year, m, unitId);
    combinedByMonth[m] = combineEntries(d, ex.totals, ex.fixed);
  }

  const mutation = useMutation({
    mutationFn: (vars: { rowId: string; value: number; naoTem?: boolean }) =>
      saveEntry({ data: { ...keyArgs, rowId: vars.rowId, value: vars.value, naoTem: vars.naoTem } }),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: entriesKey });
      await qc.cancelQueries({ queryKey: origemKey });
      const prev = qc.getQueryData<EntriesMap>(entriesKey);
      const prevOrigens = qc.getQueryData<Record<string, EntryOrigem>>(origemKey);
      qc.setQueryData<EntriesMap>(entriesKey, { ...(prev || {}), [vars.rowId]: vars.naoTem ? 0 : vars.value });
      // A origem anda junto: «não tem» entra no mapa; valor digitado vira 'manual' e sai dele.
      const next: Record<string, EntryOrigem> = { ...(prevOrigens || {}) };
      if (vars.naoTem) {
        next[vars.rowId] = { origem: "nao_tem", origemRef: null, valorOrigem: null, ajusteMotivo: null, value: 0, updatedAt: null, updatedBy: null, updatedByNome: null };
      } else {
        delete next[vars.rowId];
      }
      qc.setQueryData<Record<string, EntryOrigem>>(origemKey, next);
      return { prev, prevOrigens };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(entriesKey, ctx.prev);
      if (ctx?.prevOrigens) qc.setQueryData(origemKey, ctx.prevOrigens);
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      qc.invalidateQueries({ queryKey: origemKey });
    },
  });

  const clearFn = useServerFn(clearMonth);

  const clearMut = useMutation({
    mutationFn: () => clearFn({ data: keyArgs }),
    onSuccess: () => {
      toast.success("Mês limpo");
      qc.invalidateQueries({ queryKey: entriesKey });
      qc.invalidateQueries({ queryKey: yearKey });
      // o DELETE levou os «não tem» e as marcas do EVO junto — sem isto o mapa de origens (30 s
      // de staleTime) seguiria dizendo «não tem» numa linha que já não existe
      qc.invalidateQueries({ queryKey: origemKey });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });

  const isSaving = useIsMutating() > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        {/* O nome da unidade em `text-foreground`, não `text-primary`: o vermelho de marca como texto dá 2,93:1
            sobre iron-0 (a trava da skill: 2,76:1 sobre `--card`); a Caixa e o Consolidado (abaixo) já falam
            em `--foreground` — uma voz (leva 2e). */}
        <h1 className="font-display text-2xl font-semibold">
          Lançamentos — <span className="text-foreground">{unitMeta?.name}</span>
        </h1>
        <span className="text-sm text-muted-foreground">
          {MONTHS_FULL[month]} de {year}
        </span>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {canEdit ? (
            isSaving ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-warning">
                <Loader2 className="size-3.5 animate-spin" /> Salvando…
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-positive">
                <CloudCheck className="size-3.5" /> Salvo
              </span>
            )
          ) : mesFechado ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning">
              <Lock className="size-3.5" /> Mês fechado
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Somente leitura</span>
          )}
          <button
            type="button"
            onClick={() => setSoTerceiros((v) => !v)}
            aria-pressed={soTerceiros}
            className={cn(
              "text-xs px-3 py-1.5 rounded-md border transition-colors",
              soTerceiros ? "border-foreground/40 bg-accent text-foreground" : "border-border hover:border-foreground/40",
            )}
          >
            {soTerceiros ? "Todas as linhas" : "Só terceiros (PJ)"}
          </button>
          <ExportDialogTrigger
            currentUnitId={unitId}
            currentUnitName={unitMeta?.name ?? unitId}
            currentYear={year}
            currentMonth={month}
            units={units}
          />
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center justify-center size-8 rounded-md border border-border hover:bg-accent text-muted-foreground"
                  aria-label="Mais"
                >
                  <MoreVertical className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                  onClick={() => { if (confirm("Apagar TODOS os lançamentos deste mês desta unidade?")) clearMut.mutate(); }}
                  disabled={clearMut.isPending}
                >
                  <Eraser className="size-3.5 mr-2" /> Limpar mês
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <IptuReminderBanner extras={extras} unitId={unitId} unitName={unitMeta?.name ?? unitId} canEdit={canEdit} />

      {!isLoading && (leituraFalhou ? (
        <div className="flex items-center gap-3 text-[11px] text-warning" data-testid="regua-falhou">
          <span>
            {entriesFalhou ? "não foi possível ler os lançamentos do mês" : "não foi possível ler a origem das linhas"}
            {" "}— a tela não sabe o que está em branco e o que é «não tem»
          </span>
          <button
            type="button"
            onClick={() => { void refetchEntries(); void refetchOrigens(); }}
            className="text-[10px] uppercase tracking-wider text-muted-foreground border border-border rounded px-1.5 py-0.5 hover:text-foreground hover:border-foreground/40 transition-colors"
          >
            tentar de novo
          </button>
        </div>
      ) : (
        <ReguaRespostas contagem={contagem} />
      ))}

      <CartoesDaDre summary={summary} alunosAtivos={alunosAtivos} faltam={isLoading || leituraFalhou ? 0 : contagem.faltam} />

      <div className="relative">
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar item…"
          className="w-full bg-card border border-border rounded-lg pl-9 pr-9 py-2 text-sm outline-none focus:border-foreground/40" />
        {query && (<button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpar busca"><X className="size-4" /></button>)}
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground py-12 text-center">Carregando…</div>
      ) : (() => {
        const term = normalizeStr(query.trim());
        const extrasByGroup = extrasByGroupForMonth(extras, year, month, unitId);
        const anyMatch = !term || SCHEMA.some((g) =>
          groupHasSearchMatch(g, term, {
            fixedMap: monthExtras.fixed,
            groupExtras: extrasByGroup[g.id] || [],
            customRows: customRows ?? [],
            year, month,
          }),
        );
        if (term && !anyMatch) {
          return (
            <div className="rounded-xl border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              Nenhum item encontrado para “{query.trim()}”.
            </div>
          );
        }
        return (
          <>
            <div className="space-y-3">
              {SCHEMA.map((group) => (
                <div key={group.id} className="space-y-3">
                  <DreGroupSection
                    group={group} direct={direct} extrasMap={monthExtras.totals}
                    fixedMap={monthExtras.fixed}
                    groupExtras={extrasByGroup[group.id] || []}
                    extraItems={monthExtras.items}
                    syntheticItems={monthExtras.synthetic}
                    year={year} month={month} unitId={unitId} canEdit={canEdit} canReorder={role?.roles?.includes("admin") ?? false}
                    customRows={customRows}
                    rowOrderMap={rowOrderMap}
                    estados={estados}
                    origens={origens}
                    soTerceiros={soTerceiros}
                    onChange={(rowId, value, naoTem) => mutation.mutate({ rowId, value, naoTem })}
                    query={query}
                  />
                  {!term && <FaixasDepoisDo group={group} summary={summary} terceiros={terceiros} />}
                </div>
              ))}
            </div>
            <LegendaDosEstados />
          </>
        );
      })()}
    </div>
  );
}

/** Os quatro cartões (opção B, D4) com as fórmulas novas (D3) e a linha de apoio abaixo deles. */
function CartoesDaDre({ summary, alunosAtivos, faltam }: { summary: MonthSummary; alunosAtivos: number; faltam: number }) {
  const alunosEq = alunosNoPontoDeEquilibrio(summary.pontoEquilibrio, summary.receitaLiquida, alunosAtivos);
  const mono = "font-mono tabular-nums text-foreground";
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Faturamento" value={fmtBRL(summary.receitaBruta)} accent="var(--primary)" hint={`líquida ${fmtBRL(summary.receitaLiquida)}`} />
        <KpiCard label="Despesa total" value={fmtBRL(summary.despesaTotal)} tone="negative" hint="sem principal e sem CAPEX" />
        <KpiCard
          label="Resultado líquido" value={fmtBRL(summary.resultado)}
          tone={summary.resultado >= 0 ? "positive" : "negative"}
          hint={summary.resultado >= 0 ? "Superávit" : "Déficit"}
        />
        <KpiCard label="Margem líquida" value={pctDe(summary.resultado, summary.receitaLiquida)} accent="var(--primary)" hint="sobre a receita líquida" />
      </div>
      <p className="text-[11px] text-muted-foreground -mt-2" data-testid="apoio-dos-cartoes">
        Margem de contribuição <span className={mono}>{pctDe(summary.margemContribuicao, summary.receitaLiquida)}</span> · EBITDA{" "}
        <span className={mono}>{fmtBRL(summary.ebitda)}</span> · ponto de equilíbrio{" "}
        <span className={mono}>{fmtBRL(summary.pontoEquilibrio)}</span> de receita líquida
        {alunosEq !== null && (
          <> — <span className={mono}>{alunosEq}</span> alunos pagam a estrutura (hoje <span className="font-mono tabular-nums">{alunosAtivos}</span>)</>
        )}
        .
        {faltam > 0 && <span className="text-warning"> Com {faltam} {faltam === 1 ? "resposta" : "respostas"} em branco, o EBITDA é teto, não medição.</span>}
      </p>
    </>
  );
}

/** A faixa de subtotal que fecha depois deste grupo (por papel), e a dos terceiros logo abaixo do EBITDA. */
function FaixasDepoisDo({ group, summary, terceiros }: { group: DreGroup; summary: MonthSummary; terceiros: { n: number; total: number } }) {
  const f: FaixaDaEscada | null = faixaDepoisDe(group);
  if (!f) return null;
  const valor = summary[f.campo];
  return (
    <>
      <Faixa
        nome={f.nome} valor={valor} chave={f.chave}
        base={f.comBase ? summary.receitaLiquida : undefined}
        tone={tomDoValor(f, valor)}
        testId={`faixa-${f.campo}`}
      />
      {f.terceiros && <FaixaTerceiros n={terceiros.n} total={terceiros.total} fixos={summary.fixos} />}
    </>
  );
}

function LegendaDosEstados() {
  return (
    <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5"><Ponto estado="em_branco" /> em branco — não é zero</span>
      <span className="flex items-center gap-1.5"><Ponto estado="nao_tem" /> «não tem» — vale para esta linha, neste mês; digitar um valor desfaz</span>
      <span className="flex items-center gap-1.5"><Lock className="size-3" /> vem do cadastro, do cronograma ou do cálculo — não se digita</span>
    </div>
  );
}

function AggregatedView({
  year, month, units,
}: { year: number; month: number; units: UnitMeta[] }) {
  const fetchAgg = useServerFn(getEntriesAggregated);
  const fetchExtras = useServerFn(listExtras);
  const fetchYear = useServerFn(getYearEntries);
  const fetchCustomRows = useServerFn(listCustomRows);

  const { data: agg } = useQuery({
    queryKey: ["agg", year, month], queryFn: () => fetchAgg({ data: { year, month } }),
  });
  const { data: extras = [] } = useQuery({
    queryKey: ["extras", null], queryFn: () => fetchExtras({ data: { unitId: null } }), staleTime: 30_000,
  });
  const { data: byMonthAll = {} } = useQuery({
    queryKey: ["yearEntries", null, year], queryFn: () => fetchYear({ data: { unitId: null, year } }),
  });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", null],
    queryFn: () => fetchCustomRows({ data: { unitId: null } }),
    staleTime: 30_000,
  });
  const fetchRowOrder = useServerFn(listRowOrder);
  const { data: rowOrderRows = [] } = useQuery({
    queryKey: ["rowOrder"], queryFn: () => fetchRowOrder(), staleTime: 60_000,
  });
  const rowOrderMap = buildRowOrderMap(rowOrderRows);

  const monthExtras = extrasByRowForMonth(extras, year, month);
  // O fallback de despesa fixa é POR UNIDADE: aplicá-lo sobre o agregado da rede
  // descartaria o padrão de uma unidade só porque outra digitou valor na mesma
  // linha. Combinamos unidade a unidade e somamos os mapas já combinados.
  const combined: EntriesMap = (() => {
    const ids = new Set<string>([...units.map((u) => u.id), ...Object.keys(agg?.byUnit ?? {})]);
    const out: EntriesMap = {};
    for (const uid of ids) {
      const ex = extrasByRowForMonth(extras, year, month, uid);
      const c = combineEntries((agg?.byUnit ?? {})[uid] ?? {}, ex.totals, ex.fixed);
      for (const k in c) out[k] = (out[k] || 0) + c[k];
    }
    return out;
  })();
  const summary = calcMonth(combined, month, activeCustomRows(customRows, year, month));
  const terceiros = terceirosDoMes(combined, month);
  const alunosAtivos = combined["kpi_ativos"] || 0;

  const combinedByMonth: Record<number, EntriesMap> = {};
  for (let m = 0; m < 12; m++) {
    const d = byMonthAll[m] || {};
    const ex = extrasByRowForMonth(extras, year, m);
    combinedByMonth[m] = combineEntries(d, ex.totals, ex.fixed);
  }

  // as mesmas colunas em todos os cartões, para os números alinharem de um grupo ao outro. A
  // largura mínima mora no rolador único abaixo (cabeçalho + grupos + faixas), não em cada peça:
  // N roladores independentes deixavam o cabeçalho parado enquanto os grupos rolavam.
  const colunas = "grid grid-cols-[1fr_repeat(3,minmax(110px,1fr))_140px] px-4";
  const exPorUnidade = new Map(units.map((u) => [u.id, extrasByRowForMonth(extras, year, month, u.id)] as const));

  return (
    <div className="space-y-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <h1 className="font-display text-2xl font-semibold">
          Lançamentos — <span style={{ color: "var(--foreground)" }}>Consolidado</span>
        </h1>
        <span className="text-sm text-muted-foreground">
          {MONTHS_FULL[month]} de {year}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">● Soma das unidades · somente leitura</span>
          <ExportDialogTrigger
            currentUnitId={null}
            currentUnitName="Consolidado"
            currentYear={year}
            currentMonth={month}
            units={units}
          />

        </div>
      </div>

      <CartoesDaDre summary={summary} alunosAtivos={alunosAtivos} faltam={0} />

      <div className="overflow-x-auto">
      <div className="space-y-3 min-w-[620px]">
        <div className={cn(colunas, "py-2 text-[11px] uppercase tracking-wider text-muted-foreground")}>
          <div>Linha</div>
          {units.map((u) => <div key={u.id} className="text-right" style={{ color: u.color }}>{u.name}</div>)}
          {/* pr-2: a mesma borda de 24 px do total do grupo (px-4 + pr-2) e da Faixa (pr-6) */}
          <div className="text-right pr-2">Consolidado</div>
        </div>
        {SCHEMA.map((g) => {
          const numero = numeroDoGrupo(g);
          const linhas = sortRowsByOrder(g.rows, g.id, rowOrderMap)
            .filter((r) => r.onlyMonths === undefined || r.onlyMonths.includes(month))
            .map((r) => {
              const cells = units.map((u) => {
                const ex = exPorUnidade.get(u.id) ?? { totals: {} as Record<string, number>, fixed: {} as Record<string, number> };
                const dv = (agg?.byUnit[u.id] || {})[r.id];
                const base = (dv != null && dv !== 0) ? dv : (ex.fixed[r.id] || 0);
                return base + (ex.totals[r.id] || 0);
              });
              return { r, cells, total: cells.reduce((a, b) => a + b, 0) };
            })
            .filter((x) => x.total !== 0);
          const total = summary.byGroup[g.id] ?? 0;
          return (
            <div key={g.id} className="space-y-3">
              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="font-display font-semibold text-sm">
                    {numero && <span className="text-muted-foreground font-mono tabular-nums mr-2">{numero}</span>}
                    {g.label}
                  </span>
                  {g.papel === "caixa" && <span className="text-[11px] text-muted-foreground">{LEGENDA_CAIXA}</span>}
                  <span className={cn("ml-auto pr-2 font-mono tabular-nums text-sm", tomDoTotalDoGrupo(g, total))}>{fmtBRL(total)}</span>
                </div>
                {linhas.length > 0 && (
                  <div className="border-t border-border divide-y divide-border/60">
                    {comSubRotulo(linhas.map((x) => x.r)).map(({ row: r, subNovo }, i) => (
                      <div key={r.id}>
                        {subNovo && <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground/60">{subNovo}</div>}
                        <div className={cn(colunas, "py-1.5 text-sm hover:bg-accent/30")}>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="truncate">{r.name}</span>
                            {r.calculada && <ChipOrigem origem="calculado" />}
                            {r.entrada && <span className="text-[10px] uppercase tracking-wider text-positive">entra</span>}
                          </div>
                          {linhas[i].cells.map((v, j) => (
                            <div key={j} className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                              {v ? fmtBRL(v) : "—"}
                            </div>
                          ))}
                          <div className="text-right pr-2 font-mono text-sm tabular-nums">
                            {fmtBRL(linhas[i].total)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <FaixasDepoisDo group={g} summary={summary} terceiros={terceiros} />
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

/** cor do total do grupo: receita sempre positiva; financeiro negativo (mais rendimento que juros) também */
function tomDoTotalDoGrupo(g: DreGroup, total: number): string {
  if (g.papel === "receita") return "text-positive";
  if (g.papel === "financeiro" && total < 0) return "text-positive";
  return "text-foreground";
}

/** as origens gravadas pelo importador do EVO (`aplicarEvo`); 'manual' e 'nao_tem' não são dele */
const ORIGENS_DO_EVO: ReadonlySet<string> = new Set(["evo", "evo_ajustado"]);

/**
 * O chip «EVO» de uma linha que veio do importador — a marca antiga (`MarcaOrigemEvo`) virou este
 * chip, com o mesmo texto de tooltip. A origem chega pronta de `UnitView` (uma consulta por mês).
 */
function ChipOrigemEvo({ info, year, month }: { info: EntryOrigem; year: number; month: number }) {
  const ref = info.origemRef ?? `${year}-${String(month + 1).padStart(2, "0")}`;
  const partes = [`veio do EVO (${ref})`];
  if (info.origem === "evo_ajustado") {
    if (info.valorOrigem != null) partes.push(`EVO trouxe ${fmtBRL(info.valorOrigem)}`);
    partes.push(`gravado ${fmtBRL(info.value)}`);
    if (info.ajusteMotivo) partes.push(info.ajusteMotivo);
  }
  if (info.updatedAt) partes.push(quandoEmSaoPaulo(info.updatedAt));
  return <ChipOrigem origem="evo" ajustado={info.origem === "evo_ajustado"} title={partes.join(" · ")} />;
}

/** «15/09/2026, 14:03» — sempre no fuso de São Paulo, na SSR (UTC) e no navegador (CLAUDE.md §5). */
function quandoEmSaoPaulo(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

/**
 * O parágrafo sob a linha cujo valor do EVO foi conferido e alterado à mão (`evo_ajustado`) — o
 * desenho do mockup: «Veio de X e foi ajustado para Y — «motivo» · autor, quando». É esta linha,
 * não o chip, que conta a divergência: divergência grita mais que falha de leitura (design-m4).
 * O que não se sabe se omite (§3): sem `valorOrigem` não se inventa o X; sem nome não se imprime uuid.
 */
function AjusteDoEvo({ info }: { info: EntryOrigem }) {
  const mono = "font-mono tabular-nums text-foreground";
  const assinatura = [info.updatedByNome, info.updatedAt ? quandoEmSaoPaulo(info.updatedAt) : null].filter(Boolean).join(", ");
  return (
    <p className="mt-1 ml-4 border-l-2 border-warning/60 pl-2 text-[11px] text-muted-foreground" data-testid="ajuste-do-evo">
      {info.valorOrigem != null ? (
        <>Veio de <span className={mono}>{fmtBRL(info.valorOrigem)}</span> e foi ajustado para{" "}</>
      ) : (
        <>Veio do EVO e foi ajustado para{" "}</>
      )}
      <span className={mono}>{fmtBRL(info.value)}</span>
      {info.ajusteMotivo && <> — «{info.ajusteMotivo}»</>}
      {assinatura && <> · {assinatura}</>}
    </p>
  );
}

function RowFixControl({ unitId, rowId, rowName, year, month, isFixed, fixedValue }: {
  unitId: string; rowId: string; rowName: string; year: number; month: number; isFixed: boolean; fixedValue: number;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(fixedValue || 0);
  const valRef = useRef(fixedValue || 0);
  const setFixFn = useServerFn(setFixedExpense);
  const unfixFn = useServerFn(unfixFixedExpense);
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["extras"] });
    qc.invalidateQueries({ queryKey: ["yearEntries"] });
    qc.invalidateQueries({ queryKey: ["entries"] });
  };
  const setMut = useMutation({
    mutationFn: (v: number) => setFixFn({ data: { unitId, rowId, label: rowName, value: v, year, month } }),
    onSuccess: () => { toast.success("Valor fixado"); invalidate(); setOpen(false); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  const unfixMut = useMutation({
    mutationFn: () => unfixFn({ data: { unitId, rowId, year, month } }),
    onSuccess: () => { toast.success("Desafixado"); invalidate(); setOpen(false); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) { setVal(fixedValue || 0); valRef.current = fixedValue || 0; } }}>
      <PopoverTrigger asChild>
        {isFixed ? (
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            title="Editar valor fixo"
            className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground transition-colors group-hover:bg-warning/15 group-hover:text-warning cursor-pointer shrink-0"
          >
            FIXA
          </button>
        ) : (
          <button
            type="button"
            className="p-1 rounded hover:bg-accent shrink-0 transition-opacity text-muted-foreground/50 opacity-0 group-hover:opacity-100"
            title="Fixar valor"
          >
            <Pin className="size-3.5" />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <div className="space-y-2">
          <div className="text-sm font-medium">{rowName}</div>
          <div className="text-[11px] text-muted-foreground">
            Valor fixo — vale a partir de <span className="text-foreground font-medium">{MONTHS_FULL[month]}/{year}</span>. Meses anteriores não mudam.
          </div>
          <MoneyInput value={val} onCommit={(v) => { setVal(v); valRef.current = v; }} />
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setMut.mutate(valRef.current)}
              disabled={setMut.isPending}
              className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {isFixed ? "Salvar" : "Fixar"}
            </button>
            {isFixed && (
              <button
                type="button"
                onClick={() => unfixMut.mutate()}
                disabled={unfixMut.isPending}
                className="text-xs px-3 py-1.5 rounded-md border border-border text-warning hover:border-warning/60 disabled:opacity-50"
              >
                Desafixar
              </button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CustomLine({ cr, value, estado, canEdit, apagada, onChange }: {
  cr: { id: string; group_id: string; name: string };
  value: number; estado: EstadoDaLinha; canEdit: boolean; apagada?: boolean;
  onChange: (rowId: string, value: number, naoTem?: boolean) => void;
}) {
  const qc = useQueryClient();
  const renameFn = useServerFn(renameCustomRow);
  const delFn = useServerFn(deleteCustomRow);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cr.name);
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["customRows"] });
    qc.invalidateQueries({ queryKey: ["yearEntries"] });
    qc.invalidateQueries({ queryKey: ["entries"] });
  };
  const renameMut = useMutation({
    mutationFn: () => renameFn({ data: { id: cr.id, name: name.trim() } }),
    onSuccess: () => { toast.success("Linha renomeada"); invalidate(); setEditing(false); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  const delMut = useMutation({
    mutationFn: () => delFn({ data: { id: cr.id } }),
    onSuccess: () => { toast.success("Linha removida"); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  return (
    <div className={cn("group grid grid-cols-[1fr_88px_200px] gap-2 items-center px-4 py-1.5 hover:bg-accent/30", apagada && "opacity-30")}>
      <div className={cn("text-sm flex items-center gap-2 min-w-0", estado === "nao_tem" && "text-muted-foreground")}>
        <Ponto estado={estado} />
        {editing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (name.trim() && name.trim() !== cr.name) renameMut.mutate();
                else setEditing(false);
              }
              if (e.key === "Escape") { setName(cr.name); setEditing(false); }
            }}
            onBlur={() => {
              if (name.trim() && name.trim() !== cr.name) renameMut.mutate();
              else { setName(cr.name); setEditing(false); }
            }}
            className="bg-surface border border-border rounded px-2 py-0.5 text-sm w-56"
          />
        ) : (
          <span className="truncate">{cr.name}</span>
        )}
        <span
          className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ backgroundColor: "color-mix(in srgb, var(--nevoa) 28%, transparent)", color: "var(--foreground)" }}
        >
          linha extra
        </span>
        {canEdit && !editing && (
          <>
            <button
              type="button"
              onClick={() => { setName(cr.name); setEditing(true); }}
              className="p-1 rounded hover:bg-accent text-muted-foreground/60 opacity-0 group-hover:opacity-100"
              title="Renomear"
            >
              <Pencil className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => { if (confirm(`Excluir a linha "${cr.name}" e seus valores?`)) delMut.mutate(); }}
              className="p-1 rounded hover:bg-accent text-warning opacity-0 group-hover:opacity-100"
              title="Excluir"
            >
              <Trash2 className="size-3" />
            </button>
          </>
        )}
      </div>
      <div className="flex justify-end">
        {estado === "em_branco" && canEdit && <BotaoNaoTem onClick={() => onChange(cr.id, 0, true)} />}
      </div>
      {estado === "nao_tem" ? (
        <CampoNaoTem disabled={!canEdit} onCommit={(v) => onChange(cr.id, v)} />
      ) : (
        <MoneyInput
          value={value} disabled={!canEdit} onCommit={(v) => onChange(cr.id, v)}
          className={cn(estado === "em_branco" && "border-warning/50 hover:border-warning")}
        />
      )}
    </div>
  );
}

function parseBRL(s: string): number {
  const cleaned = s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function LockedValue({
  displayValue, baseValue, isManual, hasCadastro, cadastroItems, total, year, month, canEdit,
  onCommitManual, onClearManual,
}: {
  displayValue: number; baseValue: number; isManual: boolean; hasCadastro: boolean;
  cadastroItems: Extra[]; total: number; year: number; month: number; canEdit: boolean;
  onCommitManual: (v: number) => void; onClearManual: () => void;
}) {
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [raw, setRaw] = useState("");
  const [pop, setPop] = useState(false);
  const mesLabel = MONTHS[month].toLowerCase();

  if (isManual) {
    return (
      <div className="w-full flex items-center justify-end gap-2">
        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-warning/15 text-warning">manual · {mesLabel}</span>
        <span className="font-mono text-sm tabular-nums text-warning">{fmtBRL(displayValue)}</span>
        {canEdit && (
          <button type="button" onClick={onClearManual}
            title={`Voltar ao valor ${hasCadastro ? "do cadastro" : "fixo"} (${fmtBRL(baseValue)})`}
            className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground">
            <RotateCcw className="size-3.5" />
          </button>
        )}
      </div>
    );
  }

  if (mode === "edit") {
    const save = () => { onCommitManual(parseBRL(raw)); setMode("view"); setRaw(""); };
    return (
      <div className="w-full flex items-center justify-end gap-2">
        <span className="text-[11px] text-muted-foreground">{mesLabel}:</span>
        <input
          autoFocus placeholder="0,00" value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); save(); }
            else if (e.key === "Escape") { e.preventDefault(); setMode("view"); setRaw(""); }
          }}
          className="w-24 bg-surface border border-border rounded px-2 py-1 text-sm text-right font-mono tabular-nums outline-none focus:border-primary"
        />
        <button type="button" onClick={save} className="text-[11px] px-2 py-1 rounded bg-primary text-primary-foreground hover:opacity-90">Salvar</button>
        <button type="button" onClick={() => { setMode("view"); setRaw(""); }} className="text-[11px] px-2 py-1 rounded border border-border hover:bg-accent">Cancelar</button>
      </div>
    );
  }

  return (
    <div className="w-full flex items-center justify-end gap-2">
      {canEdit && (
        <button type="button" onClick={() => setMode("edit")}
          title={`Lançar valor só de ${mesLabel}`}
          className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center size-5 rounded border border-dashed border-warning/40 text-warning hover:bg-warning/10">
          <Plus className="size-3" />
        </button>
      )}
      {hasCadastro ? (
        <Popover open={pop} onOpenChange={setPop}>
          <PopoverTrigger asChild>
            <button
              type="button"
              onMouseEnter={() => setPop(true)}
              onMouseLeave={() => setPop(false)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded font-mono text-sm tabular-nums text-foreground hover:text-warning hover:bg-warning/10 transition-colors cursor-help"
            >
              <Lock className="size-3 opacity-50" />
              {fmtBRL(displayValue)}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Cadastros nesta linha</div>
            <div className="space-y-1.5">
              {cadastroItems.map((it) => {
                const idx = installmentIndex(it, year, month);
                return (
                  <div key={it.id} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm truncate">{it.label}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {KIND_LABEL[it.kind as keyof typeof KIND_LABEL] ?? it.kind}
                        {it.installments_total && idx !== null ? ` · parcela ${idx}/${it.installments_total}` : ""}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-warning whitespace-nowrap">{fmtBRL(effectiveMonthlyValue(it, year, month))}</span>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-border/60 mt-2 pt-2 flex justify-between text-[11px] text-muted-foreground">
              <span>Total</span>
              <span className="font-mono text-foreground">+{fmtBRL(total)}</span>
            </div>
            <div className="text-[10px] text-muted-foreground/70 mt-2">
              <Link to="/contas/cadastros" className="hover:text-foreground hover:underline">Editar em Cadastros →</Link>
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <span title="Valor fixo — edite pelo selo FIXA" className="inline-flex items-center gap-1.5 px-2 py-1 font-mono text-sm tabular-nums text-foreground">
          <Lock className="size-3 opacity-50" />
          {fmtBRL(displayValue)}
        </span>
      )}
    </div>
  );
}

function ExtraDetailBadge({ e, year, month, isEntrada }: { e: Extra; year: number; month: number; isEntrada: boolean }) {
  const [open, setOpen] = useState(false);
  const meta = (e.meta ?? {}) as Record<string, unknown>;
  const parcelada = !!(e.installments_total && e.installments_total > 1);
  const idx = installmentIndex(e, year, month);
  const totalValue = parcelada ? Number((meta.totalValue as number) ?? Number(e.monthly_value) * (e.installments_total ?? 1)) : Number(e.monthly_value);
  const dueDay = typeof meta.dueDay === "number" ? (meta.dueDay as number) : null;
  const startLabel = `${MONTHS[e.start_month]}/${e.start_year}`;
  const endYM = e.installments_total ? (e.start_year * 12 + e.start_month + e.installments_total - 1) : null;
  const quitLabel = endYM != null ? `${MONTHS[((endYM % 12) + 12) % 12]}/${Math.floor(endYM / 12)}` : null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onClick={(ev) => { ev.stopPropagation(); setOpen((o) => !o); }}
          className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground transition-colors group-hover:bg-primary/15 group-hover:text-primary cursor-help shrink-0"
        >
          {isEntrada ? "ENTRADA" : "EXTRA"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div className="text-sm font-medium mb-1">{e.label}</div>
        <div className="space-y-1 text-[11px] text-muted-foreground">
          <div>{parcelada ? "Parcelada" : "Avulsa (1 mês)"}{parcelada && idx !== null ? ` · parcela ${idx}/${e.installments_total}` : ""}</div>
          {parcelada ? (
            <div>Valor total <span className="font-mono text-foreground">{fmtBRL(totalValue)}</span> · parcela <span className="font-mono text-foreground">{fmtBRL(Number(e.monthly_value))}</span></div>
          ) : (
            <div>Valor <span className="font-mono text-foreground">{fmtBRL(Number(e.monthly_value))}</span></div>
          )}
          {dueDay != null && <div>Vencimento: dia {dueDay}</div>}
          <div>Início {startLabel}{quitLabel ? ` · quita ${quitLabel}` : ""}</div>
          {e.notes && <div className="pt-1 mt-1 border-t border-border/60 text-foreground/80 whitespace-pre-wrap">{e.notes}</div>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SalesEditor({
  currentBruto, currentTaxas, canEdit, onSave,
}: {
  currentBruto: number; currentTaxas: number; canEdit: boolean;
  onSave: (bruto: number, taxa: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [bruto, setBruto] = useState(currentBruto);
  const [liquido, setLiquido] = useState(Math.max(0, currentBruto - currentTaxas));
  const taxa = Math.max(0, bruto - liquido);
  const pct = bruto > 0 ? (taxa / bruto) * 100 : 0;
  const invalid = liquido > bruto + 0.005;
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) { setBruto(currentBruto); setLiquido(Math.max(0, currentBruto - currentTaxas)); }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!canEdit}
          className={cn(
            "w-full text-right font-mono tabular-nums text-sm px-2 py-1.5 rounded-md border border-transparent transition-colors",
            canEdit && "hover:border-border cursor-pointer",
            !canEdit && "cursor-not-allowed opacity-60",
          )}
          title={canEdit ? "Editar Bruto / Líquido" : undefined}
        >
          {currentBruto ? fmtBRL(currentBruto) : "0,00"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="space-y-3">
          <div className="text-sm font-medium">Vendas — Bruto e Líquido</div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Bruto (o que vendeu)</div>
            <MoneyInput value={bruto} onCommit={setBruto} />
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Líquido (o que caiu na conta)</div>
            <MoneyInput value={liquido} onCommit={setLiquido} />
          </div>
          <div className="flex items-center justify-between text-xs rounded-md bg-warning/10 border border-warning/20 px-2 py-1.5 text-foreground">
            <span className="inline-flex items-center gap-1.5"><Lock className="size-3" /> Taxa de cartão</span>
            <span className="font-mono">{fmtBRL(taxa)} · {pct.toFixed(2)}%</span>
          </div>
          {invalid && (
            <div className="text-[11px] text-warning">Líquido não pode ser maior que o Bruto.</div>
          )}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={invalid}
              onClick={() => { onSave(bruto, taxa); setOpen(false); }}
              className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
          <div className="text-[10px] text-muted-foreground/80">
            A taxa é gravada em "Taxas de cartão / maquininha". Você pode editá-la manualmente depois.
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function KpiPassEditor({
  label, currentValue, currentCheckins, canEdit, onSave,
}: {
  label: string; currentValue: number; currentCheckins: number; canEdit: boolean;
  onSave: (value: number, checkins: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(currentValue);
  const [ck, setCk] = useState(currentCheckins);
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) { setVal(currentValue); setCk(currentCheckins); }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!canEdit}
          className={cn(
            "w-full text-right font-mono tabular-nums text-sm px-2 py-1.5 rounded-md border border-transparent transition-colors",
            canEdit && "hover:border-border cursor-pointer",
            !canEdit && "cursor-not-allowed opacity-60",
          )}
          title={canEdit ? "Editar repasse e check-ins" : undefined}
        >
          {currentValue ? fmtBRL(currentValue) : "0,00"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="space-y-3">
          <div className="text-sm font-medium">{label}</div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Repasse (o que caiu do banco)</div>
            <MoneyInput value={val} onCommit={setVal} />
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Check-ins no mês (opcional)</div>
            <input
              type="number" min={0} step={1}
              value={ck || ""}
              onChange={(e) => setCk(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              placeholder="0"
              className="w-full bg-transparent border border-border rounded-md px-2 py-1.5 text-sm text-right font-mono tabular-nums outline-none focus:border-primary"
            />
          </div>
          <div className="text-[10px] text-muted-foreground/80">
            Check-ins são informativos e não afetam o DRE.
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => { onSave(val, ck); setOpen(false); }}
              className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RoyaltiesEditor({
  currentRoyalties, currentFpp, canEdit, onSave,
}: {
  currentRoyalties: number;
  currentFpp: number;
  canEdit: boolean;
  onSave: (royalties: number, fpp?: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [valorPago, setValorPago] = useState(0);
  const [fpp, setFpp] = useState(0);
  const [deduzirFpp, setDeduzirFpp] = useState(true);
  const royaltiesCalc = Math.max(0, valorPago - (deduzirFpp ? fpp : 0));
  const invalid = deduzirFpp && fpp > valorPago + 0.005;
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setValorPago(currentRoyalties + currentFpp);
          setFpp(currentFpp > 0 ? currentFpp : 2000);
          setDeduzirFpp(true);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!canEdit}
          className={cn(
            "w-full text-right font-mono tabular-nums text-sm px-2 py-1.5 rounded-md border border-transparent transition-colors",
            canEdit && "hover:border-border cursor-pointer",
            !canEdit && "cursor-not-allowed opacity-60",
          )}
          title={canEdit ? "Editar Royalties e FPP" : undefined}
        >
          {currentRoyalties ? fmtBRL(currentRoyalties) : "0,00"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="space-y-3">
          <div className="text-sm font-medium">Royalties</div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Valor pago (royalties + FPP)</div>
            <MoneyInput value={valorPago} onCommit={setValorPago} />
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id="deduzir-fpp"
              checked={deduzirFpp}
              onCheckedChange={(c) => setDeduzirFpp(!!c)}
            />
            <label htmlFor="deduzir-fpp" className="text-sm cursor-pointer select-none">
              Descontar FPP
            </label>
          </div>
          {deduzirFpp && (
            <div>
              <div className="text-[11px] text-muted-foreground mb-1">Valor do FPP</div>
              <MoneyInput value={fpp} onCommit={setFpp} />
            </div>
          )}
          <div className="space-y-1.5 rounded-md bg-warning/10 border border-warning/20 px-2 py-2 text-foreground">
            <div className="flex items-center justify-between text-xs">
              <span>Royalties</span>
              <span className="font-mono">{fmtBRL(royaltiesCalc)}</span>
            </div>
            {deduzirFpp && (
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5"><Lock className="size-3" /> FPP</span>
                <span className="font-mono">{fmtBRL(fpp)}</span>
              </div>
            )}
          </div>
          {invalid && (
            <div className="text-[11px] text-warning">O valor do FPP não pode ser maior que o valor pago.</div>
          )}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={invalid}
              onClick={() => {
                if (deduzirFpp) {
                  onSave(royaltiesCalc, fpp);
                } else {
                  onSave(valorPago, undefined);
                }
                setOpen(false);
              }}
              className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
          <div className="text-[10px] text-muted-foreground/80">
            O FPP é gravado na linha "Fundo de Propaganda". Você pode editá-la manualmente depois.
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ItemizedLineEditor({
  rowId, title, unitId, year, month, currentValue, canEdit, onSave,
}: {
  rowId: string; title: string;
  unitId: string; year: number; month: number; currentValue: number; canEdit: boolean;
  onSave: (total: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"total" | "por">("total");
  const [totalVal, setTotalVal] = useState(0);
  const [itens, setItens] = useState<{ nome: string; valor: number }[]>([]);
  const qc = useQueryClient();
  const listFn = useServerFn(listRescisaoItens);
  const saveFn = useServerFn(saveRescisaoItens);

  const itensQuery = useQuery({
    queryKey: ["rescisaoItens", rowId, unitId, year, month],
    queryFn: () => listFn({ data: { unitId, year, month, rowId } }),
    enabled: open,
    staleTime: 0,
  });

  const initedRef = useRef<string | null>(null);
  const key = `${rowId}:${unitId}:${year}:${month}:${open ? 1 : 0}`;
  if (open && itensQuery.data && initedRef.current !== key) {
    initedRef.current = key;
    const arr = itensQuery.data;
    if (arr.length > 0) {
      setMode("por");
      setItens(arr.map((i) => ({ nome: i.nome, valor: i.valor })));
      setTotalVal(currentValue);
    } else {
      setMode("total");
      setItens([]);
      setTotalVal(currentValue);
    }
  }
  if (!open && initedRef.current !== null) initedRef.current = null;

  const somaItens = itens.reduce((s, it) => s + (Number(it.valor) || 0), 0);
  const total = mode === "por" ? somaItens : totalVal;

  const saveMut = useMutation({
    mutationFn: async () => {
      const cleanItens = mode === "por"
        ? itens
            .map((it) => ({ nome: (it.nome ?? "").trim(), valor: Number(it.valor) || 0 }))
            .filter((it) => it.nome.length > 0 || it.valor !== 0)
        : [];
      await saveFn({ data: { unitId, year, month, rowId, itens: cleanItens } });
    },
    onSuccess: () => {
      onSave(total);
      toast.success(`${title} atualizado(a)s`);
      qc.invalidateQueries({ queryKey: ["rescisaoItens", rowId, unitId, year, month] });
      setOpen(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });


  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!canEdit}
          className={cn(
            "w-full text-right font-mono tabular-nums text-sm px-2 py-1.5 rounded-md border border-transparent transition-colors",
            canEdit && "hover:border-border cursor-pointer",
            !canEdit && "cursor-not-allowed opacity-60",
          )}
          title={canEdit ? `Editar ${title.toLowerCase()}` : undefined}
        >
          {currentValue ? fmtBRL(currentValue) : "0,00"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96">
        <div className="space-y-3">
          <div className="text-sm font-medium">{title}</div>
          <div className="flex items-center gap-1 rounded-md border border-border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("total")}
              className={cn("flex-1 px-2 py-1 rounded", mode === "total" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
            >
              Valor total
            </button>
            <button
              type="button"
              onClick={() => setMode("por")}
              className={cn("flex-1 px-2 py-1 rounded", mode === "por" ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
            >
              Por funcionário
            </button>
          </div>

          {mode === "total" ? (
            <div>
              <div className="text-[11px] text-muted-foreground mb-1">Valor total de {title.toLowerCase()}</div>
              <MoneyInput value={totalVal} onCommit={setTotalVal} />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {itens.length === 0 && (
                  <div className="text-[11px] text-muted-foreground">Nenhum funcionário. Clique em "Adicionar funcionário".</div>
                )}
                {itens.map((it, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={it.nome}
                      onChange={(e) => {
                        const v = e.target.value;
                        setItens((arr) => arr.map((x, i) => i === idx ? { ...x, nome: v } : x));
                      }}
                      placeholder="Nome"
                      className="flex-1 min-w-0 bg-transparent border border-border rounded-md px-2 py-1 text-xs outline-none focus:border-primary"
                    />
                    <div className="w-32 shrink-0">
                      <MoneyInput
                        value={it.valor}
                        onCommit={(v) => setItens((arr) => arr.map((x, i) => i === idx ? { ...x, valor: v } : x))}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setItens((arr) => arr.filter((_, i) => i !== idx))}
                      className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                      aria-label="Remover"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setItens((arr) => [...arr, { nome: "", valor: 0 }])}
                className="text-xs px-2 py-1 rounded-md border border-border hover:bg-accent inline-flex items-center gap-1.5"
              >
                <Plus className="size-3" /> Adicionar funcionário
              </button>
              <div className="flex items-center justify-between text-xs rounded-md bg-warning/10 border border-warning/20 px-2 py-1.5 text-foreground">
                <span>Total na linha</span>
                <span className="font-mono">{fmtBRL(somaItens)}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={saveMut.isPending}
              onClick={() => saveMut.mutate()}
              className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
          <div className="text-[10px] text-muted-foreground/80">
            O total é gravado na linha "{title}" do DRE. O detalhe por funcionário fica salvo separadamente.
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}



/**
 * Linhas do DRE que NÃO podem ser digitadas: o valor vem do cronograma de
 * financiamento (juros e principal da parcela) ou do registro de amortização
 * extraordinária. Um lançamento manual aqui somaria em dobro com o valor sintético.
 * Quem diz quais são é `calculada` na ficha da linha (schema.ts) — não uma lista local.
 */
const FIN_READONLY_HINT: Record<string, string> = {
  juros_fin: "Juros da parcela do cronograma de financiamentos — despesa financeira.",
  principal: "Amortização de principal da parcela do cronograma — sai do caixa, não entra no resultado.",
  amortizacao_extra: "Registre pelo botão Amortizar, nos financiamentos.",
};

/** Atalho discreto de volta para os financiamentos (hover no desktop, sempre visível no mobile). */
function FinRowAction({ rowId }: { rowId: string }) {
  const amort = rowId === "amortizacao_extra";
  return (
    <Link
      to="/contas/cadastros"
      search={{ fin: amort ? "amortizar" : "1" }}
      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-opacity opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 whitespace-nowrap"
      title={amort ? "Registrar amortização extraordinária" : "Ver contratos de financiamento"}
    >
      {amort ? <TrendingDown className="size-3" /> : <FileText className="size-3" />}
      {amort ? "Amortizar" : "Ver contratos"}
    </Link>
  );
}

function FinReadOnlyValue({ rowId, value, items, year, month }: {
  rowId: string; value: number; items: Extra[]; year: number; month: number;
}) {
  const [pop, setPop] = useState(false);
  const hint = FIN_READONLY_HINT[rowId] ?? "Valor calculado — não editável.";
  const quebra = items.reduce(
    (acc, it) => {
      const m = (it.meta ?? {}) as Record<string, unknown>;
      if (typeof m.amortizacao === "number" && typeof m.juros === "number") {
        return { amort: acc.amort + m.amortizacao, juros: acc.juros + m.juros, has: true };
      }
      return acc;
    },
    { amort: 0, juros: 0, has: false },
  );
  const totalAmort = quebra.has ? quebra.amort : null;
  const totalJuros = quebra.has ? quebra.juros : null;

  if (!value) {
    return (
      <div className="w-full flex items-center justify-end gap-2">
        <FinRowAction rowId={rowId} />
        <span title={hint} className="px-2 py-1 font-mono text-sm tabular-nums text-muted-foreground/60 cursor-help">—</span>
      </div>
    );
  }
  return (
    <div className="w-full flex items-center justify-end gap-2">
      <FinRowAction rowId={rowId} />
      <Popover open={pop} onOpenChange={setPop}>
        <PopoverTrigger asChild>
          <button
            type="button"
            onMouseEnter={() => setPop(true)}
            onMouseLeave={() => setPop(false)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded font-mono text-sm tabular-nums text-foreground hover:text-warning hover:bg-warning/10 transition-colors cursor-help"
          >
            <Lock className="size-3 opacity-50" />
            {fmtBRL(value)}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-3">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
            {rowId === "amortizacao_extra" ? "Contratos amortizados no mês" : "Origem do valor"}
          </div>
          <div className="space-y-1.5">
            {items.map((it) => {
              const m = (it.meta ?? {}) as Record<string, unknown>;
              const am = typeof m.amortizacao === "number" ? m.amortizacao : null;
              const jr = typeof m.juros === "number" ? m.juros : null;
              return (
                <div key={it.id} className="space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm truncate min-w-0">{it.label}</div>
                    <span className="font-mono text-xs text-warning whitespace-nowrap">
                      {fmtBRL(effectiveMonthlyValue(it, year, month))}
                    </span>
                  </div>
                  {am !== null && jr !== null && (
                    <div className="text-[10px] text-muted-foreground/80">
                      parcela: amortização <span className="font-mono">{fmtBRL(am)}</span> e juros{" "}
                      <span className="font-mono">{fmtBRL(jr)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="border-t border-border/60 mt-2 pt-2 flex justify-between text-[11px] text-muted-foreground">
            <span>Total</span>
            <span className="font-mono text-foreground">{fmtBRL(value)}</span>
          </div>
          {totalAmort !== null && totalJuros !== null && (
            <div className="text-[10px] text-muted-foreground/80 text-right">
              parcelas: amortização <span className="font-mono">{fmtBRL(totalAmort)}</span> e juros{" "}
              <span className="font-mono">{fmtBRL(totalJuros)}</span>
            </div>
          )}
          <div className="text-[10px] text-muted-foreground/70 mt-2">{hint}</div>
        </PopoverContent>

      </Popover>
    </div>
  );
}

function DreGroupSection({
  group, direct, extrasMap, fixedMap, groupExtras, extraItems, syntheticItems = [], year, month, unitId, canEdit, canReorder, customRows, rowOrderMap,
  estados, origens, soTerceiros, onChange, query,
}: {
  group: DreGroup;
  direct: EntriesMap;
  extrasMap: Record<string, number>;
  fixedMap: Record<string, number>;
  groupExtras: Extra[];
  extraItems: Extra[];
  syntheticItems?: Extra[];
  year: number;
  month: number;
  unitId: string;
  canEdit: boolean;
  canReorder?: boolean;
  customRows?: CustomRowRef[];
  rowOrderMap?: RowOrderMap;
  /**
   * o estado de cada linha do mês (`estadosDoMes`), por id — linha fora do mapa não é pergunta.
   * `null` = a leitura falhou: nenhuma linha afirma estado (sem bolinha, sem «não tem», sem borda)
   */
  estados: Record<string, EstadoDaLinha> | null;
  /** `origem` por linha (`getEntriesOrigem`): EVO e «não tem» */
  origens: Record<string, EntryOrigem>;
  /** «Só terceiros (PJ)»: apaga (opacity) as linhas sem `terceiro` */
  soTerceiros?: boolean;
  /** `naoTem` grava «não tem» (value 0, origem 'nao_tem'); sem ele, o valor é manual */
  onChange: (rowId: string, value: number, naoTem?: boolean) => void;
  query?: string;
}) {
  const [open, setOpen] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingExtra, setEditingExtra] = useState<Extra | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const qc = useQueryClient();
  const saveExtraFn = useServerFn(saveExtra);
  const delExtraFn = useServerFn(deleteExtra);
  const moveExtraFn = useServerFn(moveExtraGroup);
  const saveOrderFn = useServerFn(saveRowOrder);
  const [dragRow, setDragRow] = useState<{ id: string; block: "fixed" | "normal" } | null>(null);
  const addCustomFn = useServerFn(addCustomRow);
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const addCustomMut = useMutation({
    mutationFn: (nm: string) => addCustomFn({ data: { unitId, groupId: group.id, name: nm } }),
    onSuccess: () => {
      toast.success("Linha criada");
      qc.invalidateQueries({ queryKey: ["customRows"] });
      setAddingCustom(false);
      setCustomName("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });

  const combined = combineEntries(direct, extrasMap, fixedMap);
  const total = sumGroup(group, combined, month, activeCustomRows(customRows, year, month));
  const tone = tomDoTotalDoGrupo(group, total);
  const numero = numeroDoGrupo(group);
  const isRevenue = group.papel === "receita";
  const allowAdd = canEdit && aceitaNovaLinha(group);
  const acceptsDrop = canEdit && aceitaDespesaExtra(group);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["extras"] });
    qc.invalidateQueries({ queryKey: ["yearEntries"] });
  };

  const saveMut = useMutation({
    mutationFn: (payload: NewExtraPayload) =>
      saveExtraFn({ data: { ...payload, category: null, meta: payload.meta ?? {} } }),
    onSuccess: () => { toast.success("Despesa extra salva"); invalidate(); setAdding(false); setEditingExtra(null); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => delExtraFn({ data: { id } }),
    onSuccess: () => { toast.success("Removido"); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  const moveMut = useMutation({
    mutationFn: (vars: { id: string; row_id: string; label: string }) =>
      moveExtraFn({ data: { id: vars.id, row_id: vars.row_id } }),
    onSuccess: (_r, vars) => { toast.success(`Movido para ${vars.label}`); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao mover"),
  });
  const saveOrderMut = useMutation({
    mutationFn: (rowIds: string[]) => saveOrderFn({ data: { groupId: group.id, rowIds } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rowOrder"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao salvar ordem"),
  });
  function handleRowDrop(targetId: string, block: "fixed" | "normal") {
    if (!dragRow || dragRow.block !== block || dragRow.id === targetId) { setDragRow(null); return; }
    const ids = (block === "fixed" ? fixedRows : normalRows).map((r) => r.id);
    const from = ids.indexOf(dragRow.id);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) { setDragRow(null); return; }
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    const full = block === "fixed"
      ? [...ids, ...normalRows.map((r) => r.id)]
      : [...fixedRows.map((r) => r.id), ...ids];
    saveOrderMut.mutate(full);
    setDragRow(null);
  }

  const targetGroups = SCHEMA.filter((g) => aceitaDespesaExtra(g) && g.id !== group.id);

  function onDropExtra(ev: React.DragEvent) {
    ev.preventDefault();
    setDragOver(false);
    if (!acceptsDrop) return;
    const payload = ev.dataTransfer.getData("application/x-extra");
    if (!payload) return;
    try {
      const { id, fromGroup, label } = JSON.parse(payload) as { id: string; fromGroup: string; label: string };
      if (fromGroup === group.id) return;
      moveMut.mutate({ id, row_id: group.id, label: group.label });
      void label;
    } catch { /* noop */ }
  }


  const isExpenseRow = group.papel !== "receita" && group.papel !== "caixa";
  const orderedRows = sortRowsByOrder(group.rows, group.id, rowOrderMap);
  const fixedRows = orderedRows.filter((r) => fixedMap[r.id] != null);
  const normalRows = orderedRows.filter((r) => fixedMap[r.id] == null);
  const term = normalizeStr((query ?? "").trim());
  const groupMatch = term.length > 0 && normalizeStr(group.label).includes(term);
  const matchRow = (r: typeof group.rows[number]) => !term || groupMatch || normalizeStr(r.name).includes(term);
  const visFixed = fixedRows.filter(matchRow);
  const visNormal = normalRows.filter(matchRow);
  const visGroupExtras = groupExtras.filter((e) => !term || groupMatch || normalizeStr(e.label).includes(term));
  const myCustom = (customRows ?? []).filter((cr) => cr.group_id === group.id);
  const visCustom = myCustom.filter((cr) => (!term || groupMatch || normalizeStr(cr.name).includes(term)) && customActive(cr, year, month));
  const hasAny = visFixed.length + visNormal.length + visGroupExtras.length + visCustom.length > 0;
  if (term && !hasAny) return null;
  const effectiveOpen = term ? true : open;
  // «sem resposta» do grupo: as linhas do mês (SCHEMA + custom) que estão em branco
  const semResposta = estados === null ? 0 : [...orderedRows.map((r) => r.id), ...myCustom.filter((cr) => customActive(cr, year, month)).map((cr) => cr.id)]
    .filter((id) => estados[id] === "em_branco").length;
  /** o estado que a tela afirma para uma linha: com a leitura falhada, nenhum (`valor` = neutro) */
  const estadoDe = (id: string): EstadoDaLinha => (estados === null ? "valor" : (estados[id] ?? "em_branco"));
  function renderRow(row: typeof group.rows[number], block: "fixed" | "normal") {
    const inactive = row.onlyMonths !== undefined && !row.onlyMonths.includes(month);
    const hasDirect = row.id in direct;
    const directVal = direct[row.id] || 0;
    const extraVal = extrasMap[row.id] || 0;
    const fixedVal = fixedMap[row.id];
    const isFixed = fixedVal != null;
    const displayVal = (hasDirect && directVal !== 0) ? directVal : (isFixed ? fixedVal : 0);
    const hasCadastro = extraVal > 0;
    // Linhas alimentadas SOMENTE pelo cronograma/registro de financiamento (`calculada` na ficha).
    // Digitar aqui gravaria em `monthly_entries` e somaria em dobro com o sintético.
    const finReadOnly = row.calculada === true;
    const finItems = finReadOnly ? syntheticItems.filter((it) => it.row_id === row.id) : [];
    const cadastroItems = hasCadastro ? extraItems.filter((it) => it.row_id === row.id) : [];
    // linha fora do mês (`onlyMonths`) não é pergunta: sem bolinha, sem chip, sem contar
    const estado: EstadoDaLinha = inactive ? "valor" : estadoDe(row.id);
    const travada = finReadOnly || hasCadastro || isFixed;
    const info = origens[row.id];
    const doEvo = info !== undefined && ORIGENS_DO_EVO.has(info.origem);
    const ajustado = info !== undefined && info.origem === "evo_ajustado";
    const apagada = soTerceiros && !row.terceiro;
    const podeNaoTer = canEdit && !inactive && !travada && estados !== null;
    return (
      <div
        key={row.id}
        className={cn("group relative px-4 py-1.5 hover:bg-accent/30", apagada && "opacity-30")}
        onDragOver={(e) => { if (canReorder && dragRow && dragRow.block === block) e.preventDefault(); }}
        onDrop={() => { if (canReorder) handleRowDrop(row.id, block); }}
      >
        {canReorder && (
          <span
            draggable
            onDragStart={() => setDragRow({ id: row.id, block })}
            onDragEnd={() => setDragRow(null)}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground/60 cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="size-3.5" />
          </span>
        )}
        <div className="grid grid-cols-[1fr_88px_200px] gap-2 items-center">
        <div className={cn("text-sm flex items-center gap-2 min-w-0", estado === "nao_tem" && "text-muted-foreground")}>
          <div className={cn("flex items-center gap-2 min-w-0", canReorder && "transition-transform group-hover:translate-x-4")}>
            <Ponto estado={estado} />
            <span className="truncate">{row.name}</span>
            {doEvo ? (
              <ChipOrigemEvo info={info} year={year} month={month} />
            ) : hasCadastro ? (
              <ChipOrigem origem="cadastro" />
            ) : finReadOnly ? (
              <ChipOrigem origem="calculado" />
            ) : null}
            {row.entrada && <span className="text-[10px] uppercase tracking-wider text-positive">entra</span>}
            {row.onlyMonths !== undefined && (
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">somente {row.onlyMonths.map((mi) => MONTHS[mi].toLowerCase()).join("/")}</span>
            )}
            {canEdit && isExpenseRow && !inactive && !finReadOnly && (
              <RowFixControl unitId={unitId} rowId={row.id} rowName={row.name} year={year} month={month} isFixed={isFixed} fixedValue={fixedVal ?? 0} />
            )}
          </div>
        </div>
        {/* coluna de ação — antes do valor, para o valor alinhar com o total do grupo */}
        <div className="flex justify-end">
          {finReadOnly ? (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">travado</span>
          ) : hasCadastro ? (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
              {cadastroItems.length} {cadastroItems.length === 1 ? "cadastro" : "cadastros"}
            </span>
          ) : estado === "em_branco" && podeNaoTer ? (
            <BotaoNaoTem onClick={() => onChange(row.id, 0, true)} />
          ) : null}
        </div>
        {finReadOnly ? (
          <FinReadOnlyValue rowId={row.id} value={extraVal} items={finItems} year={year} month={month} />
        ) : (hasCadastro || isFixed) ? (
          <LockedValue
            displayValue={hasCadastro ? (extraVal + directVal) : (directVal !== 0 ? directVal : (fixedVal ?? 0))}
            baseValue={hasCadastro ? extraVal : (fixedVal ?? 0)}
            isManual={hasCadastro ? (directVal !== 0) : (directVal !== 0 && Math.abs(directVal - (fixedVal ?? 0)) > 0.005)}
            hasCadastro={hasCadastro}
            cadastroItems={cadastroItems}
            total={extraVal}
            year={year} month={month} canEdit={!!canEdit && !inactive}
            onCommitManual={(v) => onChange(row.id, v)}
            onClearManual={() => onChange(row.id, 0)}
          />
        ) : estado === "nao_tem" ? (
          <CampoNaoTem disabled={!canEdit || inactive} onCommit={(v) => onChange(row.id, v)} />
        ) : row.id === "vendas" ? (
          <div className={cn(estado === "em_branco" && "rounded-md ring-1 ring-warning/50")}>
            <SalesEditor
              currentBruto={displayVal}
              currentTaxas={direct["taxas"] || 0}
              canEdit={canEdit && !inactive}
              onSave={(b, t) => {
                onChange("vendas", b);
                // `taxas` em «não tem» e taxa zero = nada mudou nela; gravar o zero apagaria o «não tem»
                if (gravaVizinha(estadoDe("taxas"), t)) onChange("taxas", t);
                toast.success("Vendas atualizadas");
              }}
            />
          </div>
        ) : (row.id === "gympass" || row.id === "totalpass") ? (
          <div className={cn(estado === "em_branco" && "rounded-md ring-1 ring-warning/50")}>
            <KpiPassEditor
              label={row.name}
              currentValue={displayVal}
              currentCheckins={direct[row.id === "gympass" ? "kpi_checkins_gp" : "kpi_checkins_tp"] || 0}
              canEdit={canEdit && !inactive}
              onSave={(v, ck) => {
                onChange(row.id, v);
                onChange(row.id === "gympass" ? "kpi_checkins_gp" : "kpi_checkins_tp", ck);
                toast.success("Salvo");
              }}
            />
          </div>
        ) : row.id === "royalties" ? (
          <div className={cn(estado === "em_branco" && "rounded-md ring-1 ring-warning/50")}>
            <RoyaltiesEditor
              currentRoyalties={displayVal}
              currentFpp={direct["fpp"] || 0}
              canEdit={canEdit && !inactive}
              onSave={(royaltiesVal, fppVal) => {
                onChange("royalties", royaltiesVal);
                // idem `taxas`: `fpp` em «não tem» com zero devolvido não se grava
                if (fppVal !== undefined && gravaVizinha(estadoDe("fpp"), fppVal)) onChange("fpp", fppVal);
                toast.success("Royalties atualizados");
              }}
            />
          </div>
        ) : row.id === "rescisoes" || row.id === "ferias" ? (
          <div className={cn(estado === "em_branco" && "rounded-md ring-1 ring-warning/50")}>
            <ItemizedLineEditor
              rowId={row.id}
              title={row.id === "rescisoes" ? "Rescisões" : "Férias"}
              unitId={unitId}
              year={year}
              month={month}
              currentValue={displayVal}
              canEdit={canEdit && !inactive}
              onSave={(total: number) => onChange(row.id, total)}
            />
          </div>
        ) : (
          <MoneyInput
            value={displayVal} disabled={!canEdit || inactive} onCommit={(v) => onChange(row.id, v)}
            className={cn(estado === "em_branco" && "border-warning/50 hover:border-warning")}
          />
        )}
        </div>
        {ajustado && <AjusteDoEvo info={info} />}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group/card rounded-xl border bg-card overflow-hidden transition-colors",
        dragOver && acceptsDrop ? "border-primary ring-2 ring-primary/50" : "border-border",
      )}
      onDragOver={(ev) => {
        if (!acceptsDrop) return;
        if (!ev.dataTransfer.types.includes("application/x-extra")) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(ev) => {
        if (ev.currentTarget.contains(ev.relatedTarget as Node)) return;
        setDragOver(false);
      }}
      onDrop={onDropExtra}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-accent/40 transition-colors"
      >
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !effectiveOpen && "-rotate-90")} />
        <span className="font-display font-semibold text-sm">
          {numero && <span className="text-muted-foreground font-mono tabular-nums mr-2">{numero}</span>}
          {group.label}
        </span>
        {group.papel === "caixa" && <span className="text-[11px] text-muted-foreground">{LEGENDA_CAIXA}</span>}
        {semResposta > 0 && !term && (
          <span className="text-[10px] uppercase tracking-wider text-warning">{semResposta} sem resposta</span>
        )}
        {dragOver && acceptsDrop && (
          <span className="text-[10px] uppercase tracking-wider text-primary">solte para mover</span>
        )}
        <span className={cn("ml-auto pr-2 font-mono tabular-nums text-sm", tone)}>{fmtBRL(total)}</span>
      </button>
      {effectiveOpen && (
        <div className="border-t border-border divide-y divide-border/60">
          {visFixed.length > 0 && (
            <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground/60">Fixas</div>
          )}
          {comSubRotulo(visFixed).flatMap(({ row: r, subNovo }) => [
            subNovo ? <SubRotulo key={`sub-${r.id}`} nome={subNovo} /> : null,
            renderRow(r, "fixed"),
          ])}
          {visFixed.length > 0 && visNormal.length > 0 && (
            <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground/60">Variáveis</div>
          )}
          {comSubRotulo(visNormal).flatMap(({ row: r, subNovo }) => [
            subNovo ? <SubRotulo key={`sub-${r.id}`} nome={subNovo} /> : null,
            renderRow(r, "normal"),
            ...visCustom.filter((cr) => cr.anchor_row_id === r.id).map((cr) => (
              <CustomLine key={cr.id} cr={cr} value={direct[cr.id] || 0} estado={estadoDe(cr.id)} canEdit={canEdit} apagada={soTerceiros} onChange={onChange} />
            )),
          ])}
          {visCustom.filter((cr) => !cr.anchor_row_id || !visNormal.some((r) => r.id === cr.anchor_row_id)).map((cr) => (
            <CustomLine key={cr.id} cr={cr} value={direct[cr.id] || 0} estado={estadoDe(cr.id)} canEdit={canEdit} apagada={soTerceiros} onChange={onChange} />
          ))}



          {visGroupExtras.map((e) => {
            const idx = installmentIndex(e, year, month);
            const isEntrada = e.kind === "entrada";
            const movable = canEdit && !isEntrada;
            const deletable = canEdit;
            return (
              <div
                key={e.id}
                className={cn("group relative grid grid-cols-[1fr_88px_200px] gap-2 items-center px-4 py-1.5 bg-accent/10", soTerceiros && "opacity-30")}
              >
                {movable && (
                  <span
                    draggable={movable}
                    onDragStart={(ev) => {
                      ev.dataTransfer.effectAllowed = "move";
                      ev.dataTransfer.setData(
                        "application/x-extra",
                        JSON.stringify({ id: e.id, fromGroup: group.id, label: e.label }),
                      );
                    }}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground/60 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="size-3.5" />
                  </span>
                )}
                <div className="text-sm min-w-0 flex items-center gap-2 transition-transform group-hover:translate-x-4">
                  {/* o espaçador da bolinha: o rótulo alinha com os nomes das outras linhas do cartão */}
                  <Ponto estado="valor" />
                  <span className="truncate">{e.label}</span>
                  {e.installments_total && idx !== null ? (
                    <span className="text-xs text-muted-foreground font-mono shrink-0">
                      {idx}/{e.installments_total}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground shrink-0">avulsa</span>
                  )}
                  <ExtraDetailBadge e={e} year={year} month={month} isEntrada={isEntrada} />
                </div>
                <div />
                <div className="relative flex items-center justify-end">
                  <span className={cn("font-mono text-sm tabular-nums px-2 text-right", isEntrada && "text-positive")}>
                    {fmtBRL(Number(e.monthly_value))}
                  </span>
                  <div className="absolute right-full mr-2 top-1/2 -translate-y-1/2 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    {movable && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                            title="Mover para outro grupo"
                          >
                            <CornerUpRight className="size-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Mover para…</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {targetGroups.map((g) => (
                            <DropdownMenuItem
                              key={g.id}
                              onSelect={() => moveMut.mutate({ id: e.id, row_id: g.id, label: g.label })}
                            >
                              {g.label}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {deletable && (
                      <button
                        onClick={() => setEditingExtra(e)}
                        className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                        title="Editar"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                    {deletable && (
                      <button
                        onClick={() => { if (confirm(`Remover "${e.label}"?`)) delMut.mutate(e.id); }}
                        className="p-1 rounded hover:bg-accent text-warning"
                        title="Remover despesa extra"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}


          {allowAdd && (
            <div className={cn("px-4 py-2 bg-surface/40 transition-opacity", addingCustom ? "opacity-100" : "opacity-0 group-hover/card:opacity-100")}>
              {addingCustom ? (
                <div className="flex items-center gap-2">
                  <input autoFocus value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Nome da linha (ex.: Água — Estacionamento)"
                    onKeyDown={(e) => { if (e.key === "Enter" && customName.trim()) addCustomMut.mutate(customName.trim()); if (e.key === "Escape") { setAddingCustom(false); setCustomName(""); } }}
                    className="flex-1 bg-surface border border-border rounded-md px-2 py-1.5 text-sm" />
                  <button type="button" onClick={() => customName.trim() && addCustomMut.mutate(customName.trim())} disabled={addCustomMut.isPending} className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground disabled:opacity-50">Adicionar</button>
                  <button type="button" onClick={() => { setAddingCustom(false); setCustomName(""); }} className="text-xs px-2 py-1.5 rounded-md border border-border">Cancelar</button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  {allowAdd && (
                    <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-dashed border-border text-muted-foreground/70 hover:border-primary/60 hover:text-primary transition-colors">
                      <Plus className="size-3.5" /> {isRevenue ? "Adicionar entrada extra" : "Adicionar despesa extra"}
                    </button>
                  )}
                  {allowAdd && (
                    <button type="button" onClick={() => setAddingCustom(true)} title="Linha só desta unidade" className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-dashed border-border text-muted-foreground/70 hover:border-primary/60 hover:text-primary transition-colors">
                      <Plus className="size-3.5" /> Nova linha
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {adding && (
        <AddExtraDialog
          unitId={unitId}
          year={year}
          month={month}
          groupId={group.id}
          kind={isRevenue ? "entrada" : "despesa"}
          onClose={() => setAdding(false)}
          onSave={(p) => saveMut.mutate(p)}
          saving={saveMut.isPending}
        />
      )}

      {editingExtra && (
        <AddExtraDialog
          unitId={unitId}
          year={year}
          month={month}
          groupId={group.id}
          kind={editingExtra.kind === "entrada" ? "entrada" : "despesa"}
          editExtra={editingExtra}
          onClose={() => setEditingExtra(null)}
          onSave={(p) => saveMut.mutate(p)}
          saving={saveMut.isPending}
        />
      )}
    </div>
  );
}


/** «ENCARGOS», «SISTEMAS»… — a linha de sub-rótulo, impressa quando `row.sub` muda dentro do grupo. */
function SubRotulo({ nome }: { nome: string }) {
  return <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground/60">{nome}</div>;
}

function IptuReminderBanner({ extras, unitId, unitName, canEdit }: {
  extras: Extra[]; unitId: string; unitName: string; canEdit: boolean;
}) {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();
  const reminder = iptuReminder(extras, unitId, currentYear);
  if (!reminder.needed || !canEdit) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 text-foreground px-4 py-3">
      <Bell className="size-4 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0 text-sm">
        Lembrete: o IPTU de {currentYear} ainda não foi cadastrado para {unitName}.
      </div>
      <button
        onClick={() => navigate({ to: "/contas/cadastros" })}
        className="shrink-0 px-3 py-1.5 text-xs font-semibold rounded-md bg-warning/20 hover:bg-warning/30 text-foreground border border-warning/40"
      >
        Cadastrar em IPTUs
      </button>
    </div>
  );
}
