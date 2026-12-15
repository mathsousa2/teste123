import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Building2, CheckCircle2, Clock, AlertTriangle, Loader2, QrCode, ShieldOff, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { paginarCare } from "@/lib/care/paginar";
import { OfflineOutboxBadge } from "@/components/care/OfflineOutboxBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePreventiveCompletion } from "@/components/care/usePreventiveCompletion";
import {
  PREVENTIVE_STATUS_META as STATUS_META,
  type PreventiveStatusKey as StatusKey,
  type PreventiveMachine as Machine,
  type PreventiveProduct as Product,
  type PreventiveUnit as Unit,
  type PreventiveRule as Rule,
  type PreventiveEvent as MaintEvent,
  buildPreventiveRows,
  countByStatus,
  sortRowsForDisplay,
  preventiveDaysLabel,
  preventiveCycleLabel,
} from "@/lib/care/preventive";
import { PreventiveProgressBar } from "@/components/care/PreventiveProgressBar";
import { fetchAllActiveReturns } from "@/lib/care/returns";
import { ConclusoesRecentes } from "@/components/care/ConclusoesRecentes";
import { useCareIdentity } from "@/components/care/useCareIdentity";


const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

export async function fetchPreventiveRules(): Promise<Rule[]> {
  const { data, error } = await (supabase as any)
    .from("care_maintenance_rules")
    .select("id, key, nome, material, ideal_days, limite_days, aviso_days");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchPreventiveEvents(): Promise<MaintEvent[]> {
  return paginarCare<MaintEvent>(() =>
    (supabase as any)
      .from("care_maintenance_events")
      .select("id, machine_id, rule_key, done_at, created_at, verified_by_qr, photo_url, completion_method, antecipada, done_by, notes, station_label")
      .order("done_at", { ascending: false }),
  );
}


const fetchRules = fetchPreventiveRules;
const fetchEvents = fetchPreventiveEvents;

export function PreventivaView({
  units,
  machines,
  products,
  currentUnitId,
  canPickAll,
}: {
  units: Unit[];
  machines: Machine[];
  products: Product[];
  currentUnitId: string | null;
  canPickAll: boolean;
}) {
  const completion = usePreventiveCompletion();
  const identity = useCareIdentity();
  const rulesQ = useQuery({ queryKey: ["care", "maintenance_rules"], queryFn: fetchRules });
  const eventsQ = useQuery({ queryKey: ["care", "maintenance_events"], queryFn: fetchEvents });
  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_active"],
    queryFn: fetchAllActiveReturns,
    staleTime: 30_000,
  });

  const [statusFilter, setStatusFilter] = useState<"all" | StatusKey>("all");
  const [unitFilter, setUnitFilter] = useState<string>("all");

  const allRows = useMemo(
    () =>
      buildPreventiveRows({
        units,
        machines,
        products,
        rules: rulesQ.data ?? [],
        events: eventsQ.data ?? [],
        returns: returnsQ.data ?? [],
        currentUnitId,
      }),
    [units, machines, products, rulesQ.data, eventsQ.data, returnsQ.data, currentUnitId],
  );

  const counts = useMemo(() => countByStatus(allRows), [allRows]);

  const filteredRows = useMemo(() => {
    let rs = allRows;
    if (statusFilter !== "all") rs = rs.filter((r) => r.status === statusFilter);
    if (unitFilter !== "all") rs = rs.filter((r) => r.machine.unit_id === unitFilter);
    return sortRowsForDisplay(rs);
  }, [allRows, statusFilter, unitFilter]);

  const loading = rulesQ.isLoading || eventsQ.isLoading;


  return (
    <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">Preventiva</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Rotinas de manutenção preventiva por máquina.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <OfflineOutboxBadge />
          <div className="h-1 w-16 rounded-full" style={{ background: CARE }} />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {(Object.keys(STATUS_META) as StatusKey[])
          .sort((a, b) => STATUS_META[a].order - STATUS_META[b].order)
          .map((k) => {
            const meta = STATUS_META[k];
            const active = statusFilter === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter((cur) => (cur === k ? "all" : k))}
                className={cn(
                  "rounded-xl border bg-card p-4 text-left transition",
                  active ? "border-foreground/30 ring-1 ring-foreground/20" : "border-border hover:bg-muted/40",
                )}
              >
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: meta.color }} />
                  {meta.label}
                </div>
                <div className="mt-1 text-3xl font-extrabold" style={{ color: meta.color }}>
                  {counts[k]}
                </div>
              </button>
            );
          })}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {(Object.keys(STATUS_META) as StatusKey[]).map((k) => (
              <SelectItem key={k} value={k}>{STATUS_META[k].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canPickAll && !currentUnitId && (
          <Select value={unitFilter} onValueChange={setUnitFilter}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Unidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as unidades</SelectItem>
              {units.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="text-xs text-muted-foreground ml-auto">
          {filteredRows.length} rotina(s)
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin inline-block mr-2" />
          Carregando…
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <div
            className="mx-auto size-12 rounded-xl flex items-center justify-center mb-3"
            style={{ background: "color-mix(in srgb, var(--positive) 13%, transparent)", color: "var(--positive)" }}
          >
            <CheckCircle2 className="size-6" />
          </div>
          <div className="font-semibold">Nada por aqui.</div>
          <div className="text-xs text-muted-foreground mt-2">
            Nenhuma rotina corresponde ao filtro.
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {filteredRows.map((r, idx) => {
            const meta = STATUS_META[r.status];
            const seq = String(r.machine.seq_number ?? "—").padStart(3, "0");
            const code = r.unit ? `${r.unit.code}-MAQ-${seq}` : seq;
            const idealLimite = r.rule
              ? `ideal ${r.rule.ideal_days}d · limite ${r.rule.limite_days}d`
              : "";
            const daysStr = preventiveDaysLabel(r);
            const cycleStr = preventiveCycleLabel(r);
            const busy = completion.isBusy(r);

            return (
              <div
                key={`${r.machine.id}::${r.ruleKey}`}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5",
                  idx > 0 && "border-t border-border",
                )}
              >
                <span className="size-2.5 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                <span
                  className="font-mono font-semibold text-xs px-2 py-1 rounded whitespace-nowrap"
                  style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                >
                  {code}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">
                    {r.product?.name ?? "—"}
                    <span className="text-muted-foreground font-normal"> · {r.rule?.nome ?? r.ruleKey}</span>
                    {r.rule?.material && (
                      <span className="text-muted-foreground font-normal"> · {r.rule.material}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 inline-flex items-center gap-2">
                    <Building2 className="size-3" /> {r.unit?.name ?? "—"}
                    <span className="opacity-40">·</span>
                    <Clock className="size-3" /> {daysStr}
                    <span className="opacity-70">{cycleStr}</span>
                    {idealLimite && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>{idealLimite}</span>
                      </>
                    )}
                  </div>
                  <PreventiveProgressBar row={r} className="mt-1.5" />
                  {r.retorno && (
                    <div
                      className="mt-1.5 rounded-md border px-2 py-1.5 text-[11px]"
                      style={{ borderColor: "color-mix(in srgb, var(--chart-5) 40%, transparent)", background: "color-mix(in srgb, var(--chart-5) 8%, transparent)", color: "var(--chart-5)" }}
                    >
                      <span className="font-semibold uppercase tracking-wider">Refazer</span>
                      <span className="text-foreground/80 font-normal"> · {r.retorno.reason}</span>
                    </div>
                  )}
                </div>
                {r.status === "em_dia" && r.daysToPrazo != null && (
                  r.aviso ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap" style={{ color: CARE_TXT }}>
                      <Bell className="size-3" /> {r.daysToPrazo === 0 ? "hoje" : `faltam ${r.daysToPrazo}d`}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                      {r.daysToPrazo === 0 ? "hoje" : `faltam ${r.daysToPrazo}d`}
                    </span>
                  )
                )}
                <span
                  className="inline-flex items-center text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold whitespace-nowrap"
                  style={{ background: `color-mix(in srgb, ${meta.color} 13%, transparent)`, color: meta.color }}
                >
                  {r.status === "a_fazer" ? "a fazer"
                    : r.status === "em_dia" ? "em dia"
                    : r.status === "a_vencer" ? "a vencer"
                    : r.status === "refazer" ? "refazer"
                    : r.status === "carencia" ? "em carência"
                    : "vencida"}
                </span>

                <button
                  type="button"
                  disabled={busy || r.status === "em_dia"}
                  onClick={() => completion.startCompletion(
                    r,
                    filteredRows.filter((x) => x.machine.id === r.machine.id),
                  )}
                  className="text-xs font-semibold px-2 py-1 rounded border border-border hover:bg-muted/60 inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  title={
                    r.status === "em_dia"
                      ? `em dia · disponível em ${(r.rule && r.days != null) ? Math.max(1, r.rule.ideal_days + 1 - r.days) : "?"} dia(s)`
                      : "Escanear QR e marcar como feita"
                  }
                >
                  {busy ? <Loader2 className="size-3 animate-spin" /> : <QrCode className="size-3" />}
                  Escanear e concluir
                </button>
                {completion.canManual(r) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => completion.startManual(r)}
                    className="text-[10px] font-medium px-1.5 py-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted/40 inline-flex items-center gap-1 disabled:opacity-60"
                    title="Concluir sem QR (registro manual — gestão)"
                  >
                    <ShieldOff className="size-3" />
                    Sem QR
                  </button>
                )}

              </div>
            );
          })}
        </div>
      )}

      <ConclusoesRecentes
        events={eventsQ.data ?? []}
        machines={machines}
        products={products}
        units={units}
        rules={rulesQ.data ?? []}
        canManage={(unitId: string) => identity.isAdminOrGG || identity.canManageUnit(unitId)}
      />

      {rulesQ.data && rulesQ.data.length === 0 && (
        <div className="mt-4 rounded-lg border border-warning/40 bg-warning/5 p-3 text-xs text-warning inline-flex items-center gap-2">
          <AlertTriangle className="size-3.5" />
          Nenhuma regra de manutenção cadastrada.
        </div>
      )}


      {completion.overlay}

    </main>
  );
}
