import { getLocalUser } from "@/lib/care/localUser";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchAccessRequests, dismissAccessRequest, openInviteFromRequest,
  type CareAccessRequest,
} from "@/lib/care/accessRequests";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Wrench, Map as MapIcon, Users, AlertTriangle, Loader2,
  ShieldAlert, ClipboardList, CheckCircle2, ChevronRight,
  Sparkles, Building2, ListChecks, ArrowRight, Clock, QrCode, Cog, Sun,
} from "lucide-react";
import { useMyProfile } from "@/components/app/useMyProfile";
import { useCareIdentity, CARE_ROLE_LABEL } from "@/components/care/useCareIdentity";
import { PedirMaterialButton, PurchasesInboxSection, MyPurchasesSection } from "@/components/care/ComprasPanel";
import { ManagerApprovalsInbox } from "@/components/care/ManagerApprovalsInbox";
import { PendingProductsInbox } from "@/components/care/PendingProductsInbox";
import { SyncHealthCard } from "@/components/care/SyncHealthCard";
import { setCareUnit } from "@/components/care/careUnitStore";
import { InstallBanner } from "@/components/app/InstallBanner";
import { OfflineOutboxBadge } from "@/components/care/OfflineOutboxBadge";
import { fetchPreventiveRules, fetchPreventiveEvents } from "@/components/care/PreventivaView";
import { paginarCare } from "@/lib/care/paginar";
import { fetchAllActiveReturns } from "@/lib/care/returns";
import { usePreventiveCompletion } from "@/components/care/usePreventiveCompletion";
import {
  PREVENTIVE_STATUS_META,
  type PreventiveStatusKey,
  buildPreventiveRows,
  countByStatus,
  sortRowsForDisplay,
  preventiveDaysLabel,
  preventiveCycleLabel,
} from "@/lib/care/preventive";
import { PreventiveProgressBar } from "@/components/care/PreventiveProgressBar";


type Unit = { id: string; name: string; code: string; initialized_at?: string | null };
type Machine = { id: string; unit_id: string; product_id: string; seq_number: number | null; status: string };
type Occurrence = {
  id: string;
  machine_id: string;
  status: string;
  symptoms: string[] | null;
  description: string | null;
  created_at: string;
  reported_by: string | null;
  assumed_by: string | null;
  assumed_at: string | null;
};

const STATUS_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  ok: { bg: "color-mix(in srgb, var(--positive) 13%, transparent)", fg: "var(--positive)", label: "OK" },
  manutencao: { bg: "color-mix(in srgb, var(--warning) 13%, transparent)", fg: "var(--warning)", label: "Manutenção" },
  interdicao_solicitada: { bg: "color-mix(in srgb, var(--warning) 13%, transparent)", fg: "var(--warning)", label: "Interdição" },
  parado: { bg: "color-mix(in srgb, var(--destructive) 13%, transparent)", fg: "var(--destructive)", label: "Parado" },
};

const OCC_STAGE: Record<string, string> = {
  aberta: "Aberta",
  avaliacao: "Em avaliação",
  execucao: "Em execução",
  concluida: "Resolvida",
  cancelada: "Cancelada",
};

function ageOf(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400_000);
  if (days >= 1) return `há ${days} dia${days > 1 ? "s" : ""}`;
  const h = Math.floor(diff / 3600_000);
  if (h >= 1) return `há ${h}h`;
  const m = Math.floor(diff / 60_000);
  return `há ${Math.max(1, m)}min`;
}

export type CareHomeNav = {
  goCatalog: () => void;
  goInstances: () => void;
  goInstancesWithStatus?: (status: string) => void;
  goMap: (unitId?: string) => void;
  goOccurrences: (unitId?: string) => void;
  goPreventive?: () => void;
  openMachineFicha: (machineId: string) => void;
  openMachineFichaModal?: (machineId: string) => void;
  openReport: (machineId: string) => void;
  openUsers: () => void;
};

type ProductLite = { id: string; name: string };

export function CareHome({
  units, machines, products, nav, currentUnitId, canPickAll,
}: {
  units: Unit[];
  machines: Machine[];
  products?: ProductLite[];
  nav: CareHomeNav;
  currentUnitId?: string | null;
  canPickAll?: boolean;
}) {
  const identity = useCareIdentity();
  const profile = useMyProfile();

  const occQ = useQuery<Occurrence[]>({
    queryKey: ["care", "home", "occurrences"],
    queryFn: async () => {
      return paginarCare<Occurrence>(() =>
        (supabase as any)
          .from("care_occurrences")
          .select("id, machine_id, status, symptoms, description, created_at, reported_by, assumed_by, assumed_at")
          .is("deleted_at", null)
          .not("status", "in", "(concluida,cancelada)")
          .order("created_at", { ascending: false }),
      );
    },
    staleTime: 30_000,
  });

  const machineById = useMemo(
    () => Object.fromEntries(machines.map((m) => [m.id, m])),
    [machines],
  );
  const unitById = useMemo(
    () => Object.fromEntries(units.map((u) => [u.id, u])),
    [units],
  );

  const openOccs = occQ.data ?? []; // servidor já exclui concluídas/canceladas

  if (identity.loading || profile.isLoading) {
    return (
      <div className="p-8 flex items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  }

  const greeting = `Olá, ${profile.data?.display_name?.split(" ")[0] || "bem-vindo"}`;
  const roleLabel = identity.isAppAdmin
    ? "Administrador"
    : identity.isGerenteGeral
    ? "Gerente geral"
    : identity.roles[0]
    ? CARE_ROLE_LABEL[identity.roles[0].role]
    : "Sem papel no Zelo";

  const home = identity.homeRole;

  if (home === "professor") {
    return <ProfessorHome greeting={greeting} roleLabel={roleLabel} occs={openOccs} allOccs={occQ.data ?? []} machineById={machineById} unitById={unitById} nav={nav} />;
  }
  if (home === "tecnico") {
    return <TecnicoHome greeting={greeting} roleLabel={roleLabel} identity={identity} units={units} machines={machines} products={products ?? []} occs={openOccs} machineById={machineById} unitById={unitById} nav={nav} currentUnitId={currentUnitId ?? null} />;
  }

  if (home === "admin_gg" || home === "manager_unit") {
    return (
      <NetworkOrUnitHome
        greeting={greeting}
        roleLabel={roleLabel}
        identity={identity}
        units={units}
        machines={machines}
        products={products ?? []}
        occs={openOccs}
        machineById={machineById}
        unitById={unitById}
        nav={nav}
        currentUnitId={currentUnitId}
        canPickAll={canPickAll}
      />
    );
  }
  return (
    <div className="p-8 text-center text-muted-foreground">
      <ShieldAlert className="size-8 mx-auto mb-2" />
      Sem papel no Zelo atribuído. Peça acesso à gestão.
    </div>
  );
}

/* -------- ADMIN/GG (visão de rede) e Gerente/Líder (visão por unidade) -------- */

function NetworkOrUnitHome({
  greeting, roleLabel, identity, units, machines, products, occs, machineById, unitById, nav,
  currentUnitId, canPickAll,
}: any) {
  // Which units the user sees
  const visibleUnits: Unit[] = identity.isAdminOrGG
    ? units
    : units.filter((u: Unit) => identity.myUnitIds.includes(u.id));

  // Follow the global header unit: admin/GG can see the network (all units);
  // everyone else lands on the concrete global unit.
  const isNetworkView = identity.isAdminOrGG && canPickAll && !currentUnitId;
  const activeUnitId = isNetworkView
    ? visibleUnits[0]?.id
    : (currentUnitId || visibleUnits[0]?.id);
  const activeUnit = unitById[activeUnitId] || visibleUnits[0];

  return (
    <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-base font-semibold text-foreground truncate">{greeting}</span>
          <span className="text-xs text-muted-foreground truncate">· {roleLabel}</span>
        </div>
        <OfflineOutboxBadge />
      </div>

      <InstallBanner module="care" />

      <PendingProductsInbox />
      <SyncHealthCard />


      {isNetworkView ? (
        <NetworkView
          visibleUnits={visibleUnits}
          machines={machines}
          products={products ?? []}
          occs={occs}
          identity={identity}
          nav={nav}
        />
      ) : (
        <UnitPanel
          identity={identity}
          unit={activeUnit}
          machines={machines.filter((m: Machine) => m.unit_id === activeUnitId)}
          products={products}
          allUnits={visibleUnits}
          occs={occs.filter((o: Occurrence) => {
            const m = machineById[o.machine_id];
            return m && m.unit_id === activeUnitId;
          })}
          machineById={machineById}
          nav={nav}
        />
      )}
    </div>
  );
}

type UnitPrevCounts = Record<PreventiveStatusKey, number>;

function NetworkView({
  visibleUnits, machines, products, occs, identity, nav,
}: {
  visibleUnits: Unit[];
  machines: Machine[];
  products: ProductLite[];
  occs: Occurrence[];
  identity: any;
  nav: CareHomeNav;
}) {
  const rulesQ = useQuery({
    queryKey: ["care", "maintenance_rules"],
    queryFn: fetchPreventiveRules,
    staleTime: 5 * 60_000,
  });
  const eventsQ = useQuery({
    queryKey: ["care", "maintenance_events"],
    queryFn: fetchPreventiveEvents,
    staleTime: 30_000,
  });
  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_active"],
    queryFn: fetchAllActiveReturns,
    staleTime: 30_000,
  });

  const rows = useMemo(
    () =>
      buildPreventiveRows({
        units: visibleUnits as any,
        machines: machines as any,
        products: products as any,
        rules: rulesQ.data ?? [],
        events: eventsQ.data ?? [],
        returns: returnsQ.data ?? [],
        currentUnitId: null,
      }),
    [visibleUnits, machines, products, rulesQ.data, eventsQ.data, returnsQ.data],
  );

  const totalPrev = useMemo(() => countByStatus(rows), [rows]);

  const perUnit = useMemo(() => {
    const obj: Record<string, UnitPrevCounts> = {};
    for (const u of visibleUnits) {
      obj[u.id] = { refazer: 0, em_dia: 0, a_vencer: 0, vencida: 0, a_fazer: 0, carencia: 0 };
    }
    for (const r of rows) {
      const uid = r.unit?.id ?? r.machine.unit_id;
      const c = uid ? obj[uid] : undefined;
      if (c) c[r.status] += 1;
    }
    return obj;
  }, [rows, visibleUnits]);

  return (
    <>
      <ManagerApprovalsInbox visibleUnitIds={identity.isAdminOrGG ? null : identity.myUnitIds} />
      <ManagerPurchasesInbox unitId={null} allMachines={machines} allUnits={visibleUnits} />
      <NetworkSummary
        visibleUnits={visibleUnits}
        machines={machines}
        occs={occs}
        prevCounts={totalPrev}
      />
      <PreventivaCard
        units={visibleUnits}
        machines={machines}
        products={products}
        currentUnitId={null}
        onSeeAll={() => nav.goPreventive?.()}
      />
      <NetworkGrid
        units={visibleUnits}
        machines={machines}
        occs={occs}
        perUnitPrev={perUnit}
        onOpen={(id: string) => setCareUnit(id)}
      />
    </>
  );
}

function NetworkSummary({
  visibleUnits, machines, occs, prevCounts,
}: {
  visibleUnits: Unit[];
  machines: Machine[];
  occs: Occurrence[];
  prevCounts: Record<PreventiveStatusKey, number>;
}) {
  const unitIds = new Set(visibleUnits.map((u) => u.id));
  const mIn = machines.filter((m) => unitIds.has(m.unit_id));
  const ok = mIn.filter((m) => m.status === "ok").length;
  const manut = mIn.filter((m) => m.status === "manutencao").length;
  const parado = mIn.filter((m) => m.status === "parado").length;
  const machineIds = new Set(mIn.map((m) => m.id));
  const openOccs = occs.filter((o) => machineIds.has(o.machine_id)).length;
  const vencidas = prevCounts.vencida;

  const Stat = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 min-w-0">
      <span className="size-2.5 rounded-full shrink-0" style={{ background: color }} />
      <div className="flex flex-col leading-tight min-w-0">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{label}</span>
        <span className="text-base font-bold">{value}</span>
      </div>
    </div>
  );

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
        <Building2 className="size-4" /> Rede · resumo
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <Stat label="Máq. OK" value={ok} color="var(--positive)" />
        <Stat label="Manutenção" value={manut} color="var(--warning)" />
        <Stat label="Paradas" value={parado} color="var(--destructive)" />
        <Stat label="Ocorr. abertas" value={openOccs} color="var(--destructive)" />
        <Stat label="Prev. vencidas" value={vencidas} color={PREVENTIVE_STATUS_META.vencida.color} />
      </div>
    </section>
  );
}

function NetworkGrid({
  units, machines, occs, perUnitPrev, onOpen,
}: {
  units: Unit[]; machines: Machine[]; occs: Occurrence[];
  perUnitPrev: Record<string, Record<PreventiveStatusKey, number>>;
  onOpen: (unitId: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {units.map((u) => {
        const ums = machines.filter((m) => m.unit_id === u.id);
        const counts = {
          ok: ums.filter((m) => m.status === "ok").length,
          manutencao: ums.filter((m) => m.status === "manutencao").length,
          parado: ums.filter((m) => m.status === "parado").length,
        };
        const uOccIds = new Set(ums.map((m) => m.id));
        const openOccCount = occs.filter((o) => uOccIds.has(o.machine_id)).length;
        const prev = perUnitPrev[u.id] ?? { em_dia: 0, a_vencer: 0, vencida: 0, a_fazer: 0, carencia: 0 };
        return (
          <button
            key={u.id}
            onClick={() => onOpen(u.id)}
            className="text-left rounded-xl border border-border bg-card p-4 hover:border-primary/60 transition space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-semibold flex items-center gap-2 min-w-0">
                <Building2 className="size-4 shrink-0" />
                <span className="truncate">{u.name}</span>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <Dot color="var(--positive)" label={`${counts.ok} OK`} />
              <Dot color="var(--warning)" label={`${counts.manutencao} manut.`} />
              <Dot color="var(--destructive)" label={`${counts.parado} paradas`} />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                Preventiva
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <Dot color={PREVENTIVE_STATUS_META.vencida.color} label={`${prev.vencida} venc.`} />
                <Dot color={PREVENTIVE_STATUS_META.a_vencer.color} label={`${prev.a_vencer} a vencer`} />
                <Dot color={PREVENTIVE_STATUS_META.a_fazer.color} label={`${prev.a_fazer} a fazer`} />
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              {openOccCount} ocorrência{openOccCount === 1 ? "" : "s"} aberta{openOccCount === 1 ? "" : "s"}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function Dot({ color, label, ring }: { color: string; label: string; ring?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        className={cn("size-2 rounded-full", ring && "ring-2 ring-destructive/50")}
        style={{ background: color }}
      />
      <span>{label}</span>
    </div>
  );
}

type DrillKey = "ok" | "manutencao" | "parado" | "interdicao_solicitada";

function UnitPanel({ identity, unit, machines, products, occs, machineById, nav }: any) {
  const counts = {
    ok: machines.filter((m: Machine) => m.status === "ok").length,
    manutencao: machines.filter((m: Machine) => m.status === "manutencao").length,
    parado: machines.filter((m: Machine) => m.status === "parado").length,
  };

  const productById = useMemo(
    () => Object.fromEntries((products ?? []).map((p: ProductLite) => [p.id, p])),
    [products],
  );
  const [drill, setDrill] = useState<DrillKey | null>(null);
  const toggle = (k: DrillKey, disabled: boolean) => {
    if (disabled) return;
    setDrill((cur) => (cur === k ? null : k));
  };

  const openMachine = (mid: string) => {
    if (nav.openMachineFichaModal) nav.openMachineFichaModal(mid);
    else nav.openMachineFicha(mid);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Building2 className="size-4" /> {unit?.name}
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
            <Cog className="size-4" style={{ color: "var(--primary-tinta)" }} /> Máquinas
          </h3>
          <button
            type="button"
            onClick={() => nav.goInstances()}
            className="ml-auto text-xs inline-flex items-center gap-1 text-primary hover:underline"
          >
            Ver aba Máquinas <ArrowRight className="size-3" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <KpiButton label="OK" value={counts.ok} color="var(--positive)"
            active={drill === "ok"} onClick={() => toggle("ok", counts.ok === 0)} />
          <KpiButton label="Manutenção" value={counts.manutencao} color="var(--warning)"
            active={drill === "manutencao"} onClick={() => toggle("manutencao", counts.manutencao === 0)} />
          <KpiButton label="Paradas" value={counts.parado} color="var(--destructive)"
            active={drill === "parado"} onClick={() => toggle("parado", counts.parado === 0)} />
        </div>
      </section>

      {drill && (
        <StatusDrillList
          status={drill}
          unit={unit}
          machines={machines.filter((m: Machine) => m.status === drill)}
          occs={occs}
          productById={productById}
          onOpenMachine={openMachine}
          onSeeAll={() => {
            if (drill === "ok") nav.goInstancesWithStatus?.("ok");
            else nav.goOccurrences?.(unit?.id);
          }}
        />
      )}

      <PreventivaCard
        units={unit ? [unit] : []}
        machines={machines}
        products={products ?? []}
        currentUnitId={unit?.id ?? null}
        onSeeAll={() => nav.goPreventive?.()}
      />


      <AccessRequestsSection unitId={unit?.id} />

      {unit?.id && <ManagerApprovalsInbox visibleUnitIds={[unit.id]} />}

      <ManagerPurchasesInbox unitId={unit?.id} allMachines={machines} allUnits={[unit].filter(Boolean)} />




      <section className="space-y-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ClipboardList className="size-4" /> Ocorrências abertas ({occs.length})
        </h3>
        <OccurrenceList occs={occs} machineById={machineById} onOpen={(mid) => nav.openMachineFicha(mid)} />
      </section>

      {unit?.id && <LiderPedirMaterial unitId={unit.id} />}
    </div>
  );
}

function Shortcut({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl border border-border bg-card hover:border-primary/60 p-3 text-left transition flex items-center gap-2"
    >
      <Icon className="size-4" /> <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

function Kpi({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-black flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ background: color }} />
        {value}
      </div>
    </div>
  );
}

function KpiButton({
  label, value, color, active, onClick,
}: { label: string; value: number; color: string; active: boolean; onClick: () => void }) {
  const disabled = value === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "rounded-xl border bg-card p-3 text-left transition w-full",
        disabled ? "opacity-60 cursor-not-allowed border-border" : "hover:border-primary/60 border-border",
        active && "border-primary/70 ring-1 ring-ring/40",
      )}
    >
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center justify-between">
        <span>{label}</span>
        {!disabled && <ChevronRight className={cn("size-3 transition", active && "rotate-90")} />}
      </div>
      <div className="mt-1 text-2xl font-black flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ background: color }} />
        {value}
      </div>
    </button>
  );
}

function StatusDrillList({
  status, unit, machines, occs, productById, onOpenMachine, onSeeAll,
}: {
  status: DrillKey;
  unit: Unit | undefined;
  machines: Machine[];
  occs: Occurrence[];
  productById: Record<string, ProductLite | undefined>;
  onOpenMachine: (mid: string) => void;
  onSeeAll: () => void;
}) {
  const [expandedMachine, setExpandedMachine] = useState<string | null>(null);
  const st = STATUS_COLORS[status] ?? STATUS_COLORS.ok;
  const MAX = 8;
  const shown = machines.slice(0, MAX);
  const rest = Math.max(0, machines.length - shown.length);
  const openOccsFor = (mid: string) => occs.filter((o) => o.machine_id === mid);
  const isOk = status === "ok";

  if (machines.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
        Nenhuma máquina neste status.
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card/60 p-3 space-y-2">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: st.fg }} />
        {st.label} · {machines.length}
      </div>
      <ul className="space-y-1.5">
        {shown.map((m) => {
          const p = productById[m.product_id];
          const machOccs = openOccsFor(m.id);
          const isExpanded = expandedMachine === m.id;
          const multi = machOccs.length >= 2 && !isOk;
          const seq = String(m.seq_number ?? "—").padStart(3, "0");
          return (
            <li key={m.id} className="rounded-md border border-border/60 bg-background/40">
              <button
                type="button"
                onClick={() => {
                  if (multi) setExpandedMachine((cur) => (cur === m.id ? null : m.id));
                  else onOpenMachine(m.id);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left hover:bg-muted/40 transition"
              >
                <span
                  className="inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold shrink-0"
                  style={{ background: `color-mix(in srgb, ${st.fg} 13%, transparent)`, color: st.fg, border: `1px solid color-mix(in srgb, ${st.fg} 33%, transparent)` }}
                >
                  #{seq}
                </span>
                <span className="size-2 rounded-full shrink-0" style={{ background: st.fg }} />
                <span className="text-sm truncate flex-1 min-w-0">{p?.name ?? "Máquina"}</span>
                {!isOk && machOccs.length >= 2 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                    {machOccs.length} ocorr.
                  </span>
                )}
                <ChevronRight className={cn("size-3.5 text-muted-foreground shrink-0 transition", isExpanded && "rotate-90")} />
              </button>
              {isExpanded && multi && (
                <ul className="border-t border-border/60 divide-y divide-border/40">
                  {machOccs.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => onOpenMachine(m.id)}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-muted/40 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs truncate">
                            {(o.symptoms ?? []).slice(0, 3).join(" · ") || "Sem sintomas listados"}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {OCC_STAGE[o.status] || o.status} · {ageOf(o.created_at)}
                          </div>
                        </div>
                        <ChevronRight className="size-3 text-muted-foreground shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {rest > 0 && (
        <div className="text-[11px] text-muted-foreground px-1">+ {rest} outra{rest === 1 ? "" : "s"}</div>
      )}
      <div className="pt-1">
        <button
          type="button"
          onClick={onSeeAll}
          className="text-xs inline-flex items-center gap-1 text-primary hover:underline"
        >
          {isOk ? "Ver na aba Máquinas (filtrado)" : "Ver em Ocorrências (filtrado)"}
          <ArrowRight className="size-3" />
        </button>
      </div>
    </section>
  );
}

function OccurrenceList({
  occs, machineById, onOpen, emptyLabel = "Nenhuma ocorrência aberta.", currentUid, namesByUid,
}: {
  occs: Occurrence[];
  machineById: Record<string, Machine>;
  onOpen: (mid: string) => void;
  emptyLabel?: string;
  currentUid?: string | null;
  namesByUid?: Record<string, string>;
}) {
  if (occs.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }
  const sorted = [...occs].sort((a, b) => {
    const ma = machineById[a.machine_id];
    const mb = machineById[b.machine_id];
    const rank = (s?: string) => (s === "parado" ? 0 : 1);
    const r = rank(ma?.status) - rank(mb?.status);
    if (r) return r;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
  return (
    <ul className="space-y-2">
      {sorted.map((o) => {
        const m = machineById[o.machine_id];
        const st = m ? STATUS_COLORS[m.status] : null;
        const assumedByOther = !!o.assumed_by && !!currentUid && o.assumed_by !== currentUid;
        const assumedName = o.assumed_by ? (namesByUid?.[o.assumed_by] ?? "outro técnico") : "";
        const Row = (
          <>
            <span
              className="size-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
              style={{ background: st?.bg, color: st?.fg }}
              title={st?.label}
            >
              #{String(m?.seq_number ?? "—").padStart(3, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm truncate">
                {(o.symptoms ?? []).slice(0, 3).join(" · ") || "Sem sintomas listados"}
              </div>
              <div className="text-xs text-muted-foreground">
                {assumedByOther
                  ? <>Assumida por {assumedName} · {ageOf(o.created_at)}</>
                  : <>{OCC_STAGE[o.status] || o.status} · {ageOf(o.created_at)}</>}
              </div>
            </div>
            {!assumedByOther && <ChevronRight className="size-4 text-muted-foreground shrink-0" />}
          </>
        );
        return (
          <li key={o.id}>
            {assumedByOther ? (
              <div className="w-full text-left rounded-lg border border-border p-3 flex items-center gap-3 opacity-60">
                {Row}
              </div>
            ) : (
              <button
                className="w-full text-left rounded-lg border border-border p-3 hover:border-primary/60 transition flex items-center gap-3"
                onClick={() => onOpen(o.machine_id)}
              >
                {Row}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* -------- TÉCNICO -------- */

function TecnicoHome({ greeting, roleLabel, identity, units, machines, products, occs, machineById, unitById, nav, currentUnitId }: any) {
  const activeUnitId: string = currentUnitId || identity.myUnitIds[0] || "";
  const [uid, setUid] = useState<string | null>(null);
  useMemo(() => { getLocalUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);
  const [q, setQ] = useState("");
  const [occFilter, setOccFilter] = useState<"todas" | "paradas">("todas");
  const [prevStatusFilter, setPrevStatusFilter] = useState<PreventiveStatusKey | null>(null);

  const productById = useMemo(
    () => Object.fromEntries((products as any[]).map((p: any) => [p.id, p])),
    [products],
  );

  const normalize = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const qNorm = normalize(q.trim());
  const matchesQuery = (machineId: string): boolean => {
    if (!qNorm) return true;
    const m = machineById[machineId];
    if (!m) return false;
    const unit = unitById[m.unit_id];
    const seq = m.seq_number ?? 0;
    const seqPadded = String(seq).padStart(3, "0");
    const code = unit ? `${unit.code}-MAQ-${seqPadded}` : "";
    const product = productById[m.product_id];
    const name = product?.name ?? "";
    const haystack = normalize([code, seqPadded, String(seq), name].join(" "));
    return qNorm.split(/\s+/).every((w) => haystack.includes(w));
  };

  const unitOccsAll = occs.filter((o: Occurrence) => {
    const m = machineById[o.machine_id];
    return m && (activeUnitId ? m.unit_id === activeUnitId : identity.myUnitIds.includes(m.unit_id));
  });
  const paradas = unitOccsAll.filter((o: Occurrence) => machineById[o.machine_id]?.status === "parado").length;
  const fila = unitOccsAll.length;
  const unitOccs = unitOccsAll
    .filter((o: Occurrence) => (occFilter === "paradas" ? machineById[o.machine_id]?.status === "parado" : true))
    .filter((o: Occurrence) => matchesQuery(o.machine_id));

  const assumedIds = Array.from(new Set(unitOccs.map((o: Occurrence) => o.assumed_by).filter((x: any): x is string => !!x))) as string[];
  const namesQ = useQuery<Record<string, string>>({
    queryKey: ["care", "assumed_names", assumedIds.sort().join(",")],
    enabled: assumedIds.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", assumedIds);
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const r of (data ?? [])) map[r.id] = r.display_name || r.email || "Usuário";
      return map;
    },
  });

  // Preventivas hoje (KPI) — eventos done_by=uid entre início e fim do dia local.
  const todayRange = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 3600_000);
    return { startIso: start.toISOString(), endIso: end.toISOString() };
  }, []);
  const todayEventsQ = useQuery<number>({
    queryKey: ["care", "maintenance_events_today", uid, todayRange.startIso],
    enabled: !!uid,
    staleTime: 30_000,
    queryFn: async () => {
      const { count, error } = await (supabase as any)
        .from("care_maintenance_events")
        .select("id", { count: "exact", head: true })
        .eq("done_by", uid!)
        .gte("done_at", todayRange.startIso)
        .lt("done_at", todayRange.endIso);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });

  const firstName = greeting.replace(/^Olá,\s*/, "");

  return (
    <div className="mx-auto max-w-[900px] px-4 sm:px-6 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 truncate">
          <span className="text-base font-semibold text-foreground">Olá, {firstName}</span>
          <span className="text-xs text-muted-foreground ml-1.5">· {roleLabel}</span>
        </div>
        <OfflineOutboxBadge />
      </div>

      <div className="relative">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar máquina (código, nome, marca)"
          className="w-full rounded-md border border-border bg-background pl-3 pr-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
        />
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
          <Sun className="size-4" style={{ color: "var(--primary-tinta)" }} />
          Seu dia
        </h3>
        <div className="grid grid-cols-3 gap-2">
          <KpiButton
            label="Paradas"
            value={paradas}
            color="var(--destructive)"
            active={occFilter === "paradas"}
            onClick={() => setOccFilter((f) => (f === "paradas" ? "todas" : "paradas"))}
          />
          <KpiButton
            label="Na fila"
            value={fila}
            color="var(--warning)"
            active={occFilter === "todas" && fila > 0}
            onClick={() => setOccFilter("todas")}
          />
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Preventivas hoje</div>
            <div className="mt-1 text-2xl font-black flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: "var(--primary)" }} />
              {todayEventsQ.data ?? 0}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
          <ListChecks className="size-4" />
          Fila — prioridade
          {occFilter === "paradas" && (
            <span className="text-[10px] font-normal normal-case text-muted-foreground">
              (filtro: paradas) ·{" "}
              <button type="button" onClick={() => setOccFilter("todas")} className="underline hover:text-foreground">limpar</button>
            </span>
          )}
        </h3>
        <OccurrenceList occs={unitOccs} machineById={machineById} onOpen={nav.openMachineFicha} emptyLabel={qNorm ? "Nada encontrado para a busca." : "Fila zerada. Boa!"}
          currentUid={uid} namesByUid={namesQ.data ?? {}} />
      </section>

      <TecnicoMinhasPreventivas
        units={activeUnitId ? units.filter((u: Unit) => u.id === activeUnitId) : units.filter((u: Unit) => identity.myUnitIds.includes(u.id))}
        machines={machines.filter((m: Machine) =>
          activeUnitId ? m.unit_id === activeUnitId : identity.myUnitIds.includes(m.unit_id),
        )}
        products={products}
        currentUnitId={activeUnitId || null}
        onSeeAll={() => nav.goPreventive?.()}
        query={qNorm}
        matchesQuery={matchesQuery}
        statusFilter={prevStatusFilter}
        onToggleStatus={(k) => setPrevStatusFilter((cur) => (cur === k ? null : k))}
      />

      <MyPurchasesSection uid={uid} machines={Object.values(machineById) as any} units={units as any} />

      {/* Sticky bottom action bar */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 border-t"
        style={{ background: "var(--background)", borderColor: "var(--border)" }}
      >
        <div className="mx-auto max-w-[900px] px-4 sm:px-6 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center gap-2">
          <button
            type="button"
            onClick={() => nav.goMap(activeUnitId || undefined)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-sm font-semibold py-2.5 transition"
          >
            <MapIcon className="size-4" style={{ color: "var(--primary-tinta)" }} />
            Mapa
          </button>
          {activeUnitId && uid ? (
            <PedirMaterialButton unitId={activeUnitId} uid={uid} />
          ) : (
            <button
              type="button"
              disabled
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card text-muted-foreground/60 text-sm font-semibold py-2.5"
            >
              Material
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TecnicoMinhasPreventivas({
  units, machines, products, currentUnitId, onSeeAll, query, matchesQuery, statusFilter, onToggleStatus,
}: {
  units: Unit[];
  machines: Machine[];
  products: ProductLite[];
  currentUnitId: string | null;
  onSeeAll?: () => void;
  query?: string;
  matchesQuery?: (machineId: string) => boolean;
  statusFilter?: PreventiveStatusKey | null;
  onToggleStatus?: (k: PreventiveStatusKey) => void;
}) {
  const completion = usePreventiveCompletion();
  const rulesQ = useQuery({
    queryKey: ["care", "maintenance_rules"],
    queryFn: fetchPreventiveRules,
    staleTime: 5 * 60_000,
  });
  const eventsQ = useQuery({
    queryKey: ["care", "maintenance_events"],
    queryFn: fetchPreventiveEvents,
    staleTime: 30_000,
  });
  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_active"],
    queryFn: fetchAllActiveReturns,
    staleTime: 30_000,
  });

  const rows = useMemo(
    () =>
      buildPreventiveRows({
        units: units as any,
        machines: machines as any,
        products: products as any,
        rules: rulesQ.data ?? [],
        events: eventsQ.data ?? [],
        returns: returnsQ.data ?? [],
        currentUnitId,
      }),
    [units, machines, products, rulesQ.data, eventsQ.data, returnsQ.data, currentUnitId],
  );

  const counts = useMemo(() => countByStatus(rows), [rows]);
  const pending = useMemo(() => {
    let list = rows.filter((r) => r.status !== "em_dia");
    if (statusFilter) list = list.filter((r) => r.status === statusFilter);
    if (matchesQuery) list = list.filter((r) => matchesQuery(r.machine.id));
    return sortRowsForDisplay(list);
  }, [rows, statusFilter, matchesQuery]);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
          <Wrench className="size-4" style={{ color: "var(--primary-tinta)" }} /> Minhas preventivas
        </h3>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="ml-auto text-xs inline-flex items-center gap-1 text-primary hover:underline"
          >
            Ver aba <ArrowRight className="size-3" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 text-[10px]">
        {(["vencida", "a_vencer", "a_fazer", "em_dia"] as PreventiveStatusKey[]).map((k) => {
          const meta = PREVENTIVE_STATUS_META[k];
          const active = statusFilter === k;
          const disabled = counts[k] === 0 || !onToggleStatus;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onToggleStatus?.(k)}
              disabled={disabled}
              aria-pressed={active}
              className={cn(
                "rounded-md border bg-card px-2 py-1.5 text-left transition",
                disabled ? "opacity-60 cursor-not-allowed border-border" : "hover:border-primary/60 border-border",
                active && "border-primary/70 ring-1 ring-primary/40",
              )}
            >
              <div className="uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <span className="size-1.5 rounded-full" style={{ background: meta.color }} />
                {meta.label}
              </div>
              <div className="text-lg font-black" style={{ color: meta.color }}>
                {counts[k]}
              </div>
            </button>
          );
        })}
      </div>

      {pending.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {query || statusFilter ? "Nada encontrado com este filtro." : "Preventivas em dia."}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {pending.map((r, idx) => {
            const meta = PREVENTIVE_STATUS_META[r.status];
            const seq = String(r.machine.seq_number ?? "—").padStart(3, "0");
            const code = r.unit ? `${r.unit.code}-MAQ-${seq}` : seq;
            const daysStr = preventiveDaysLabel(r);
            const cycleStr = preventiveCycleLabel(r);
            const busy = completion.isBusy(r);
            return (
              <div
                key={`${r.machine.id}::${r.ruleKey}`}
                className={cn(
                  "flex items-center gap-2 px-3 py-2.5",
                  idx > 0 && "border-t border-border",
                )}
              >
                <span className="size-2.5 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                <span
                  className="font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--primary) 13%, transparent)", color: "var(--primary-tinta)" }}
                >
                  {code}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {r.product?.name ?? "Máquina"}
                    <span className="text-muted-foreground font-normal"> · {r.rule?.nome ?? r.ruleKey}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground inline-flex items-center gap-1.5">
                    <Clock className="size-3" /> {daysStr} <span className="opacity-70">{cycleStr}</span>
                  </div>
                  <PreventiveProgressBar row={r} className="mt-1" />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => completion.startCompletion(
                    r,
                    rows.filter((x) => x.machine.id === r.machine.id),
                  )}
                  className="text-[11px] font-semibold px-2 py-1 rounded border border-border hover:bg-muted/60 inline-flex items-center gap-1 disabled:opacity-60"
                  title="Escanear QR e concluir"
                >
                  {busy ? <Loader2 className="size-3 animate-spin" /> : <QrCode className="size-3" />}
                  Escanear
                </button>
              </div>
            );
          })}
        </div>
      )}

      {completion.overlay}
    </section>
  );
}


/* -------- PROFESSOR -------- */

function ProfessorHome({ greeting, roleLabel, occs, allOccs, machineById, unitById, nav }: any) {
  const [uid, setUid] = useState<string | null>(null);
  useMemo(() => { getLocalUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);
  // allOccs agora só traz abertas (filtro no servidor); as resolvidas vêm de consulta própria.
  const closedMineQ = useQuery<Occurrence[]>({
    queryKey: ["care", "home", "my_closed_occurrences", uid],
    enabled: !!uid,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_occurrences")
        .select("id, machine_id, status, symptoms, description, created_at, reported_by, assumed_by, assumed_at")
        .eq("reported_by", uid)
        .eq("status", "concluida")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw new Error(error.message);
      return data as Occurrence[];
    },
  });
  const mine = (allOccs as Occurrence[]).filter((o) => o.reported_by === uid);
  const openMine = mine.filter((o) => o.status !== "concluida" && o.status !== "cancelada");
  const recentlyClosed = closedMineQ.data ?? [];

  return (
    <div className="mx-auto max-w-[720px] px-4 sm:px-6 py-5 space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{roleLabel}</div>
          <h1 className="text-2xl font-black">{greeting}</h1>
        </div>
        <OfflineOutboxBadge />
      </div>

      <button
        onClick={() => nav.openReport("")}
        className="w-full rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-6 flex items-center justify-center gap-3 text-lg transition"
      >
        <Wrench className="size-6" /> Reportar problema em máquina
      </button>

      <Shortcut icon={MapIcon} label="Ver mapa da unidade" onClick={() => nav.goMap()} />

      {recentlyClosed.length > 0 && (
        <section className="rounded-xl border border-positive/40 bg-positive/5 p-4 space-y-1">
          <div className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 text-positive" /> Resolvidas
          </div>
          {recentlyClosed.map((o) => {
            const m = machineById[o.machine_id];
            return (
              <div key={o.id} className="text-sm">
                Seu reporte da máquina #{String(m?.seq_number ?? "—").padStart(3, "0")} foi resolvido.
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider">Meus reportes</h3>
        <OccurrenceList
          occs={openMine}
          machineById={machineById}
          onOpen={nav.openMachineFicha}
          emptyLabel="Você ainda não abriu nenhum reporte."
        />
      </section>
    </div>
  );
}

/* -------- Solicitações de acesso (Precisa de você) -------- */

function AccessRequestsSection({ unitId }: { unitId?: string | null }) {
  const identity = useCareIdentity();
  const qc = useQueryClient();
  const canSee = identity.isAdminOrGG || identity.roles.some(
    (r: any) => (r.role === "gerente_unidade" || r.role === "lider") && (!unitId || r.unit_id === unitId),
  );
  const q = useQuery<CareAccessRequest[]>({
    queryKey: ["care", "access-requests", unitId ?? "all"],
    enabled: canSee,
    queryFn: async () => fetchAccessRequests(["pending"], unitId ?? null),
    staleTime: 30_000,
  });

  const dismiss = useMutation({
    mutationFn: async (id: string) => dismissAccessRequest(id),
    onSuccess: () => {
      toast.success("Solicitação recusada.");
      qc.invalidateQueries({ queryKey: ["care", "access-requests"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao recusar"),
  });

  const items = q.data ?? [];
  if (!canSee || items.length === 0) return null;

  return (
    <section className="rounded-xl border border-warning/40 bg-warning/5 p-4 space-y-2">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Users className="size-4 text-warning" /> Solicitações de acesso ({items.length})
      </h3>
      <ul className="space-y-1.5">
        {items.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 text-sm rounded-md border border-border/60 bg-background/50 px-3 py-2">
            <div className="min-w-0">
              <div className="font-medium truncate">{r.name}</div>
              <div className="text-xs text-muted-foreground truncate">
                {r.email}{r.machine_code ? ` · via ${r.machine_code}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button size="sm" onClick={() => openInviteFromRequest(r)}>
                Criar convite
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs text-muted-foreground"
                disabled={dismiss.isPending}
                onClick={() => {
                  if (!window.confirm(`Recusar a solicitação de ${r.name}?`)) return;
                  dismiss.mutate(r.id);
                }}
              >
                Recusar
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ManagerPurchasesInbox({
  unitId, allMachines, allUnits,
}: { unitId?: string | null; allMachines: Machine[]; allUnits: any[] }) {
  const [uid, setUid] = useState<string | null>(null);
  useMemo(() => { getLocalUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);
  const unitIds = unitId ? [unitId] : null;
  return (
    <PurchasesInboxSection
      unitIds={unitIds}
      machines={allMachines as any}
      units={allUnits as any}
      uid={uid}
    />
  );
}

function LiderPedirMaterial({ unitId }: { unitId: string }) {
  const identity = useCareIdentity();
  const [uid, setUid] = useState<string | null>(null);
  useMemo(() => { getLocalUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);
  const canPedir = identity.roles.some((r: any) => (r.role === "lider" || r.role === "tecnico") && r.unit_id === unitId);
  if (!canPedir || !uid) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <PedirMaterialButton unitId={unitId} uid={uid} />
    </div>
  );
}

/* -------- Preventiva (card do Início) -------- */

function PreventivaCard({
  units, machines, products, currentUnitId, onSeeAll,
}: {
  units: Unit[];
  machines: Machine[];
  products: ProductLite[];
  currentUnitId: string | null;
  onSeeAll?: () => void;
}) {
  const rulesQ = useQuery({
    queryKey: ["care", "maintenance_rules"],
    queryFn: fetchPreventiveRules,
    staleTime: 5 * 60_000,
  });
  const eventsQ = useQuery({
    queryKey: ["care", "maintenance_events"],
    queryFn: fetchPreventiveEvents,
    staleTime: 30_000,
  });
  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_active"],
    queryFn: fetchAllActiveReturns,
    staleTime: 30_000,
  });

  const [drill, setDrill] = useState<PreventiveStatusKey | null>(null);

  const rows = useMemo(
    () =>
      buildPreventiveRows({
        units: units as any,
        machines: machines as any,
        products: products as any,
        rules: rulesQ.data ?? [],
        events: eventsQ.data ?? [],
        returns: returnsQ.data ?? [],
        currentUnitId,
      }),
    [units, machines, products, rulesQ.data, eventsQ.data, returnsQ.data, currentUnitId],
  );

  const counts = useMemo(() => countByStatus(rows), [rows]);

  const toggle = (k: PreventiveStatusKey, disabled: boolean) => {
    if (disabled) return;
    setDrill((cur) => (cur === k ? null : k));
  };

  const drillRows = useMemo(() => {
    if (!drill) return [];
    return sortRowsForDisplay(rows.filter((r) => r.status === drill)).slice(0, 8);
  }, [rows, drill]);
  const totalDrill = drill ? counts[drill] : 0;
  const rest = drill ? Math.max(0, totalDrill - drillRows.length) : 0;

  const statusColor = (s: PreventiveStatusKey) => PREVENTIVE_STATUS_META[s].color;
  const statusLabel = (s: PreventiveStatusKey) => PREVENTIVE_STATUS_META[s].label;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
          <Wrench className="size-4" style={{ color: "var(--primary-tinta)" }} /> Preventiva
        </h3>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="ml-auto text-xs inline-flex items-center gap-1 text-primary hover:underline"
          >
            Ver aba Preventiva <ArrowRight className="size-3" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["em_dia", "a_vencer", "vencida", "a_fazer"] as PreventiveStatusKey[]).map((k) => (
          <KpiButton
            key={k}
            label={statusLabel(k)}
            value={counts[k]}
            color={statusColor(k)}
            active={drill === k}
            onClick={() => toggle(k, counts[k] === 0)}
          />
        ))}
      </div>

      {drill && (
        <section className="rounded-xl border border-border bg-card/60 p-3 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: statusColor(drill) }} />
            {statusLabel(drill)} · {totalDrill}
          </div>
          {drillRows.length === 0 ? (
            <div className="text-xs text-muted-foreground">Nenhuma rotina.</div>
          ) : (
            <ul className="space-y-1.5">
              {drillRows.map((r) => {
                const seq = String(r.machine.seq_number ?? "—").padStart(3, "0");
                const daysStr = preventiveDaysLabel(r);
                const cycleStr = preventiveCycleLabel(r);
                return (
                  <li
                    key={`${r.machine.id}::${r.ruleKey}`}
                    className="rounded-md border border-border/60 bg-background/40 px-2.5 py-2 flex items-center gap-2.5"
                  >
                    <span
                      className="inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold shrink-0"
                      style={{
                        background: `color-mix(in srgb, ${statusColor(drill)} 13%, transparent)`,
                        color: statusColor(drill),
                        border: `1px solid color-mix(in srgb, ${statusColor(drill)} 33%, transparent)`,
                      }}
                    >
                      #{seq}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm truncate">
                        {r.product?.name ?? "Máquina"}
                        <span className="text-muted-foreground font-normal">
                          {" "}
                          · {r.rule?.nome ?? r.ruleKey}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground inline-flex items-center gap-2 mt-0.5">
                        <Building2 className="size-3" /> {r.unit?.name ?? "—"}
                        <span className="opacity-40">·</span>
                        <Clock className="size-3" /> {daysStr} <span className="opacity-70">{cycleStr}</span>
                      </div>
                      <PreventiveProgressBar row={r} className="mt-1" />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {rest > 0 && (
            <div className="text-[11px] text-muted-foreground px-1">
              + {rest} outra{rest === 1 ? "" : "s"}
            </div>
          )}
          {onSeeAll && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onSeeAll}
                className="text-xs inline-flex items-center gap-1 text-primary hover:underline"
              >
                Ver na aba Preventiva <ArrowRight className="size-3" />
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
