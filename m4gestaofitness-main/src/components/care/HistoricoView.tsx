import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Building2, Clock, ArrowLeft, User as UserIcon, Wrench, Calendar, AlertCircle, ShieldCheck, ShieldAlert, X as XIcon, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { paginarCare } from "@/lib/care/paginar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { CarePhoto, openCarePhoto } from "@/lib/care/photoUrl";
import {
  fetchPreventiveRules,
  fetchPreventiveEvents,
} from "@/components/care/PreventivaView";
import type {
  PreventiveMachine as Machine,
  PreventiveProduct as Product,
  PreventiveUnit as Unit,
} from "@/lib/care/preventive";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

type Period = "month" | "all" | "range";
type SubTab = "preventiva" | "corretiva" | "report";

type CompletionMethod = "qr" | "qr_damaged" | "manual" | "link";

type EventRow = {
  id: string;
  machine_id: string;
  rule_key: string;
  done_at: string;
  done_by: string | null;
  verified_by_qr?: boolean | null;
  photo_url?: string | null;
  completion_method?: CompletionMethod | null;
  antecipada?: boolean | null;
};

function AntecipadaBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded"
      style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: "var(--chart-5)" }}
      title="Conclusão antecipada (manual, fora da janela) — revisar"
    >
      <Zap className="size-3" /> Antecipada
    </span>
  );
}

type OccurrenceRow = {
  id: string;
  machine_id: string;
  reported_by: string;
  symptoms: string[] | null;
  description: string | null;
  status: string;
  station_label: string | null;
  created_at: string;
  resolved_by?: string | null;
  resolved_at?: string | null;
  resolution_notes?: string | null;
  resolution_cost?: number | null;
  resolution_photos?: string[] | null;
  assumed_by?: string | null;
  photo_url?: string | null;
};

function fmtBRLValue(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "2 dias", "6 horas", "1 dia e 4 h" */
function humanDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const totalHours = Math.round(ms / 3_600_000);
  if (totalHours < 1) {
    const mins = Math.max(1, Math.round(ms / 60_000));
    return `${mins} min`;
  }
  if (totalHours < 24) return `${totalHours} hora${totalHours === 1 ? "" : "s"}`;
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const d = `${days} dia${days === 1 ? "" : "s"}`;
  return hours > 0 ? `${d} e ${hours} h` : d;
}

const SYMPTOM_LABEL: Record<string, string> = {
  barulho: "Barulho estranho",
  estofado: "Estofado rasgado/solto",
  pegada: "Pegada solta/ressecada",
  ajuste_nao_trava: "Ajuste não trava",
  peca_solta: "Peça solta/folga",
  peca_quebrada: "Peça quebrada",
  movimento_seco: "Movimento seco (raspando/travando)",
  outro: "Outro",
  cabo: "Cabo desfiado/arrebentado",
  peso_travando: "Peso travando",
  pino_seletor: "Pino seletor com problema",
  bateria_desalinhada: "Bateria desalinhada (pino não entra)",
  carenagem: "Carenagem solta/quebrada",
  articulacao: "Articulação rangendo/folga",
  suporte_anilha: "Suporte de anilha danificado",
  tela_touch: "Tela touch com problema",
  motor_resistencia: "Motor sem carga/resistência irregular",
};
const symptomLabel = (k: string) => SYMPTOM_LABEL[k] ?? k;

function SymptomChips({ symptoms }: { symptoms: string[] | null | undefined }) {
  const list = symptoms ?? [];
  if (list.length === 0) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {list.map((s) => (
        <span
          key={s}
          className="text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground"
        >
          {symptomLabel(s)}
        </span>
      ))}
    </span>
  );
}


type PersonInfo = { id: string; name: string; role: string | null };

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR") + " às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}


function formatDateSec(iso: string) {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("pt-BR") +
    " " +
    d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );
}

function QrSeal({
  method,
  verified,
}: {
  method?: CompletionMethod | null;
  verified?: boolean | null;
}) {
  // Deriva método a partir de verified_by_qr quando o campo não veio (legado).
  const m: CompletionMethod = method ?? (verified ? "qr" : "manual");
  if (m === "qr") {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded"
        style={{ background: "color-mix(in srgb, var(--positive) 13%, transparent)", color: "var(--positive)" }}
        title="Presença verificada por QR"
      >
        <ShieldCheck className="size-3" /> Verificado por QR
      </span>
    );
  }
  if (m === "link") {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded"
        style={{ background: "color-mix(in srgb, var(--muted-foreground) 13%, transparent)", color: "var(--muted-foreground)" }}
        title="Concluída pelo deep-link do QR (sem verificação forte de presença)"
      >
        <ShieldAlert className="size-3" /> QR · via link
      </span>
    );
  }
  if (m === "qr_damaged") {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded"
        style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}
        title="QR danificado — conclusão registrada com foto (revisar)"
      >
        <ShieldAlert className="size-3" /> QR danificado · foto
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded"
      style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
      title="Conclusão manual (sem QR)"
    >
      <ShieldAlert className="size-3" /> Sem QR · manual
    </span>
  );
}

function CorretivaList({
  items,
  machineById,
  productById,
  unitById,
  onFilterMachine,
}: {
  items: OccurrenceRow[];
  machineById: Record<string, any>;
  productById: Record<string, any>;
  unitById: Record<string, any>;
  onFilterMachine: (machineId: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-sm text-muted-foreground">
        Nenhuma corretiva concluída no período.
      </div>
    );
  }
  return (
    <>
      {items.map((o, idx) => {
        const m = machineById[o.machine_id];
        const p = m ? productById[m.product_id] : undefined;
        const u = m ? unitById[m.unit_id] : undefined;
        const seq = String(m?.seq_number ?? "—").padStart(3, "0");
        const code = u ? `${u.code}-MAQ-${seq}` : seq;
        const photos = o.resolution_photos ?? [];
        return (
          <div key={o.id} className={cn("px-4 py-2.5 text-sm", idx > 0 && "border-t border-border")}>
            <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <Calendar className="size-3" />
              {o.resolved_at ? formatDate(o.resolved_at) : "—"}
            </div>
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onFilterMachine(o.machine_id)}
                className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap hover:brightness-125 transition"
                style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                title="Filtrar por esta máquina"
              >
                {code}
              </button>
              <span className="font-semibold truncate">{p?.name ?? "—"}</span>
              {typeof o.resolution_cost === "number" && o.resolution_cost > 0 && (
                <span className="ml-auto font-mono text-xs font-bold" style={{ color: CARE_TXT }}>
                  {fmtBRLValue(o.resolution_cost)}
                </span>
              )}
            </div>
            <div className="mt-1">
              <SymptomChips symptoms={o.symptoms} />
            </div>
            {o.resolution_notes && (
              <div className="mt-1 text-xs text-muted-foreground truncate">{o.resolution_notes}</div>
            )}
            {photos.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                {photos.map((ph) => (
                  <PhotoThumb key={ph} url={ph} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function PhotoThumb({ url }: { url: string | null | undefined }) {
  if (!url) return null;
  return (
    <button
      type="button"
      onClick={() => openCarePhoto(url)}
      className="inline-block size-8 rounded overflow-hidden border border-border flex-shrink-0"
      title="Abrir foto"
    >
      <CarePhoto src={url} alt="foto" className="w-full h-full object-cover" />
    </button>
  );
}

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  gerente_geral: "Gerente Geral",
  gerente_unidade: "Gerente de Unidade",
  lider: "Líder",
  tecnico: "Técnico",
  professor: "Professor",
  estagiario: "Estagiário",
};

const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberta",
  avaliacao: "Em avaliação",
  orcamento: "Orçamento",
  aprovacao: "Aprovação",
  execucao: "Em execução",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

function statusChipStyle(status: string): { bg: string; fg: string } {
  if (status === "aberta") return { bg: "color-mix(in srgb, var(--destructive) 13%, transparent)", fg: "var(--destructive)" };
  if (status === "concluida") return { bg: "color-mix(in srgb, var(--positive) 13%, transparent)", fg: "var(--positive)" };
  if (status === "cancelada") return { bg: "color-mix(in srgb, var(--muted-foreground) 12%, transparent)", fg: "var(--muted-foreground)" };
  // avaliacao / orcamento / aprovacao / execucao (assumida/andamento)
  return { bg: `color-mix(in srgb, ${CARE} 13%, transparent)`, fg: CARE };
}

export function HistoricoView({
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
  const [sub, setSub] = useState<SubTab>("preventiva");
  const [period, setPeriod] = useState<Period>("month");
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const isoDay = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };
  const [rangeFrom, setRangeFrom] = useState<string>(isoDay(firstOfMonth));
  const [rangeTo, setRangeTo] = useState<string>(isoDay(now));
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [machineFilter, setMachineFilter] = useState<string | null>(null);

  // Reset person selection when switching sub-tab
  const switchSub = (v: SubTab) => {
    setSub(v);
    setSelectedPersonId(null);
    setMachineFilter(null);
  };

  const rulesQ = useQuery({ queryKey: ["care", "maintenance_rules"], queryFn: fetchPreventiveRules });
  const eventsQ = useQuery({
    queryKey: ["care", "maintenance_events"],
    queryFn: fetchPreventiveEvents,
  });

  const occurrencesQ = useQuery({
    queryKey: ["care", "history_occurrences"],
    queryFn: async (): Promise<OccurrenceRow[]> => {
      return paginarCare<OccurrenceRow>(() =>
        (supabase as any)
          .from("care_occurrences")
          .select(
            "id, machine_id, reported_by, symptoms, description, status, station_label, created_at, deleted_at, resolved_by, resolved_at, resolution_notes, resolution_cost, resolution_photos, assumed_by, photo_url",
          )
          .is("deleted_at", null),
      );
    },
  });

  // Compute date bounds
  const bounds = useMemo(() => {
    if (period === "all") return { from: null as Date | null, to: null as Date | null };
    if (period === "month") {
      return {
        from: firstOfMonth,
        to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
      };
    }
    const from = rangeFrom ? new Date(rangeFrom + "T00:00:00") : null;
    const to = rangeTo ? new Date(rangeTo + "T23:59:59") : null;
    return { from, to };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, rangeFrom, rangeTo]);

  const visibleUnitIds = useMemo(() => new Set(units.map((u) => u.id)), [units]);
  const machineById = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m])), [machines]);
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const unitById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);
  const ruleByKey = useMemo(
    () => Object.fromEntries((rulesQ.data ?? []).map((r) => [r.key, r])),
    [rulesQ.data],
  );

  // Filter events by unit visibility, unitFilter, currentUnitId, and period
  const scopedEvents = useMemo<EventRow[]>(() => {
    const evs = (eventsQ.data ?? []) as EventRow[];
    return evs.filter((e) => {
      const m = machineById[e.machine_id];
      if (!m) return false;
      if (!visibleUnitIds.has(m.unit_id)) return false;
      if (currentUnitId && m.unit_id !== currentUnitId) return false;
      if (unitFilter !== "all" && m.unit_id !== unitFilter) return false;
      if (machineFilter && e.machine_id !== machineFilter) return false;
      if (bounds.from && new Date(e.done_at) < bounds.from) return false;
      if (bounds.to && new Date(e.done_at) >= bounds.to) return false;
      return true;
    });
  }, [eventsQ.data, machineById, visibleUnitIds, currentUnitId, unitFilter, machineFilter, bounds]);

  const scopedOccurrences = useMemo<OccurrenceRow[]>(() => {
    const occs = occurrencesQ.data ?? [];
    return occs.filter((o) => {
      const m = machineById[o.machine_id];
      if (!m) return false;
      if (!visibleUnitIds.has(m.unit_id)) return false;
      if (currentUnitId && m.unit_id !== currentUnitId) return false;
      if (unitFilter !== "all" && m.unit_id !== unitFilter) return false;
      if (machineFilter && o.machine_id !== machineFilter) return false;
      if (bounds.from && new Date(o.created_at) < bounds.from) return false;
      if (bounds.to && new Date(o.created_at) >= bounds.to) return false;
      return true;
    });
  }, [occurrencesQ.data, machineById, visibleUnitIds, currentUnitId, unitFilter, machineFilter, bounds]);

  // Corretivas: ocorrências concluídas, com o período aplicado sobre resolved_at.
  const scopedCorretivas = useMemo<OccurrenceRow[]>(() => {
    const occs = occurrencesQ.data ?? [];
    return occs.filter((o) => {
      if (o.status !== "concluida") return false;
      const m = machineById[o.machine_id];
      if (!m) return false;
      if (!visibleUnitIds.has(m.unit_id)) return false;
      if (currentUnitId && m.unit_id !== currentUnitId) return false;
      if (unitFilter !== "all" && m.unit_id !== unitFilter) return false;
      if (machineFilter && o.machine_id !== machineFilter) return false;
      const ref = o.resolved_at ? new Date(o.resolved_at) : null;
      if (bounds.from || bounds.to) {
        if (!ref) return false;
        if (bounds.from && ref < bounds.from) return false;
        if (bounds.to && ref >= bounds.to) return false;
      }
      return true;
    });
  }, [occurrencesQ.data, machineById, visibleUnitIds, currentUnitId, unitFilter, machineFilter, bounds]);

  // People from events and occurrences
  const personIds = useMemo(() => {
    const s = new Set<string>();
    for (const e of scopedEvents) if (e.done_by) s.add(e.done_by);
    for (const o of scopedOccurrences) if (o.reported_by) s.add(o.reported_by);
    for (const o of scopedCorretivas) {
      if (o.resolved_by) s.add(o.resolved_by);
      if (o.assumed_by) s.add(o.assumed_by);
    }
    return Array.from(s);
  }, [scopedEvents, scopedOccurrences, scopedCorretivas]);

  const peopleQ = useQuery({
    queryKey: ["care", "history_people", personIds.sort().join(",")],
    enabled: personIds.length > 0,
    queryFn: async (): Promise<Record<string, PersonInfo>> => {
      if (personIds.length === 0) return {};
      const [{ data: profs, error: pe }, { data: roles, error: re }] = await Promise.all([
        (supabase as any).from("profiles").select("id, display_name, email").in("id", personIds),
        (supabase as any).from("care_user_roles").select("user_id, role").in("user_id", personIds),
      ]);
      if (pe) throw new Error(pe.message);
      if (re) throw new Error(re.message);
      const roleByUser: Record<string, string> = {};
      const rank: Record<string, number> = {
        admin: 100, gerente_geral: 80, gerente_unidade: 60, lider: 40, tecnico: 20, professor: 20, estagiario: 10,
      };
      for (const r of (roles ?? []) as any[]) {
        const cur = roleByUser[r.user_id];
        if (!cur || (rank[r.role] ?? 0) > (rank[cur] ?? 0)) roleByUser[r.user_id] = r.role;
      }
      const map: Record<string, PersonInfo> = {};
      for (const p of (profs ?? []) as any[]) {
        map[p.id] = {
          id: p.id,
          name: p.display_name || p.email || "Usuário",
          role: roleByUser[p.id] ?? null,
        };
      }
      return map;
    },
  });

  const peopleById = peopleQ.data ?? {};

  // ================= TRABALHO ranking + detail =================
  type Rank = { id: string | null; name: string; role: string | null; count: number };
  const rankingTrabalho = useMemo<Rank[]>(() => {
    const map = new Map<string, Rank>();
    for (const e of scopedEvents) {
      const id = e.done_by;
      const key = id ?? "__unknown__";
      const p = id ? peopleById[id] : undefined;
      const name = p?.name ?? (id ? "Usuário" : "—");
      const role = p?.role ?? null;
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { id, name, role, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [scopedEvents, peopleById]);

  const maxCountTrabalho = rankingTrabalho[0]?.count ?? 1;

  const selectedPersonTrabalho = selectedPersonId && sub === "preventiva"
    ? rankingTrabalho.find((r) => r.id === selectedPersonId) ?? null
    : null;

  const personEvents = useMemo(() => {
    if (!selectedPersonTrabalho) return [];
    return scopedEvents
      .filter((e) => (e.done_by ?? "__unknown__") === (selectedPersonTrabalho.id ?? "__unknown__"))
      .sort((a, b) => new Date(b.done_at).getTime() - new Date(a.done_at).getTime());
  }, [scopedEvents, selectedPersonTrabalho]);

  const byRule = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of personEvents) m.set(e.rule_key, (m.get(e.rule_key) ?? 0) + 1);
    return Array.from(m.entries())
      .map(([key, count]) => ({ key, count, rule: ruleByKey[key] }))
      .sort((a, b) => b.count - a.count);
  }, [personEvents, ruleByKey]);

  const topMachines = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of personEvents) m.set(e.machine_id, (m.get(e.machine_id) ?? 0) + 1);
    return Array.from(m.entries())
      .map(([mid, count]) => {
        const machine = machineById[mid];
        const product = machine ? productById[machine.product_id] : undefined;
        const unit = machine ? unitById[machine.unit_id] : undefined;
        return { mid, count, machine, product, unit };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [personEvents, machineById, productById, unitById]);

  // ================= REPORT ranking + detail =================
  const rankingReport = useMemo<Rank[]>(() => {
    const map = new Map<string, Rank>();
    for (const o of scopedOccurrences) {
      const id = o.reported_by;
      const key = id ?? "__unknown__";
      const p = id ? peopleById[id] : undefined;
      const name = p?.name ?? (id ? "Usuário" : "—");
      const role = p?.role ?? null;
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { id, name, role, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [scopedOccurrences, peopleById]);

  const maxCountReport = rankingReport[0]?.count ?? 1;

  const selectedPersonReport = selectedPersonId && sub === "report"
    ? rankingReport.find((r) => r.id === selectedPersonId) ?? null
    : null;

  const personOccurrences = useMemo(() => {
    if (!selectedPersonReport) return [];
    return scopedOccurrences
      .filter((o) => o.reported_by === selectedPersonReport.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [scopedOccurrences, selectedPersonReport]);

  const topMachinesReport = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of personOccurrences) m.set(o.machine_id, (m.get(o.machine_id) ?? 0) + 1);
    return Array.from(m.entries())
      .map(([mid, count]) => {
        const machine = machineById[mid];
        const product = machine ? productById[machine.product_id] : undefined;
        const unit = machine ? unitById[machine.unit_id] : undefined;
        return { mid, count, machine, product, unit };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [personOccurrences, machineById, productById, unitById]);

  // ================= CORRETIVA ranking + detail =================
  const corretivaPersonKey = (o: OccurrenceRow) => o.resolved_by ?? o.assumed_by ?? "__unknown__";

  const corretivaStats = useMemo(() => {
    const count = scopedCorretivas.length;
    let cost = 0;
    let durSum = 0;
    let durN = 0;
    for (const o of scopedCorretivas) {
      if (typeof o.resolution_cost === "number") cost += o.resolution_cost;
      if (o.resolved_at && o.created_at) {
        const ms = new Date(o.resolved_at).getTime() - new Date(o.created_at).getTime();
        if (Number.isFinite(ms) && ms >= 0) { durSum += ms; durN += 1; }
      }
    }
    return {
      count,
      cost,
      avgMs: durN > 0 ? durSum / durN : null,
    };
  }, [scopedCorretivas]);

  const rankingCorretiva = useMemo<Rank[]>(() => {
    const map = new Map<string, Rank>();
    for (const o of scopedCorretivas) {
      const key = corretivaPersonKey(o);
      const id = key === "__unknown__" ? null : key;
      const p = id ? peopleById[id] : undefined;
      const name = p?.name ?? (id ? "Usuário" : "Não identificado");
      const role = p?.role ?? null;
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { id, name, role, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [scopedCorretivas, peopleById]);

  const maxCountCorretiva = rankingCorretiva[0]?.count ?? 1;

  const selectedPersonCorretiva = selectedPersonId && sub === "corretiva"
    ? rankingCorretiva.find((r) => r.id === selectedPersonId) ?? null
    : null;

  const personCorretivas = useMemo(() => {
    if (!selectedPersonCorretiva) return [];
    return scopedCorretivas
      .filter((o) => corretivaPersonKey(o) === (selectedPersonCorretiva.id ?? "__unknown__"))
      .sort((a, b) => new Date(b.resolved_at ?? b.created_at).getTime() - new Date(a.resolved_at ?? a.created_at).getTime());
  }, [scopedCorretivas, selectedPersonCorretiva]);

  const topMachinesCorretiva = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of personCorretivas) m.set(o.machine_id, (m.get(o.machine_id) ?? 0) + 1);
    return Array.from(m.entries())
      .map(([mid, count]) => {
        const machine = machineById[mid];
        const product = machine ? productById[machine.product_id] : undefined;
        const unit = machine ? unitById[machine.unit_id] : undefined;
        return { mid, count, machine, product, unit };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [personCorretivas, machineById, productById, unitById]);

  const corretivasRecentes = useMemo(
    () =>
      [...scopedCorretivas].sort(
        (a, b) =>
          new Date(b.resolved_at ?? b.created_at).getTime() -
          new Date(a.resolved_at ?? a.created_at).getTime(),
      ),
    [scopedCorretivas],
  );

  const corretivaListProps = { machineById, productById, unitById, onFilterMachine: setMachineFilter };


  const loading =
    rulesQ.isLoading || (sub === "preventiva" ? eventsQ.isLoading : occurrencesQ.isLoading);
  const dataCount =
    sub === "preventiva"
      ? scopedEvents.length
      : sub === "corretiva"
        ? scopedCorretivas.length
        : scopedOccurrences.length;

  return (
    <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">Histórico</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Preventivas feitas, corretivas concluídas e reports abertos.
          </p>
        </div>
        <div className="h-1 w-16 rounded-full" style={{ background: CARE }} />
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex rounded-lg border border-border bg-card p-1 mb-5">
        {(["preventiva", "corretiva", "report"] as SubTab[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => switchSub(k)}
            className={cn(
              "text-sm px-4 py-1.5 rounded-md font-semibold transition",
              sub === k ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
            style={sub === k ? { background: CARE } : undefined}
          >
            {k === "preventiva" ? "Preventiva" : k === "corretiva" ? "Corretiva" : "Report"}
          </button>
        ))}
      </div>

      {/* Filters (shared) */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="month">Este mês</SelectItem>
            <SelectItem value="all">Tudo</SelectItem>
            <SelectItem value="range">Período</SelectItem>
          </SelectContent>
        </Select>
        {period === "range" && (
          <>
            <Input
              type="date"
              value={rangeFrom}
              onChange={(e) => setRangeFrom(e.target.value)}
              className="w-[160px]"
            />
            <Input
              type="date"
              value={rangeTo}
              onChange={(e) => setRangeTo(e.target.value)}
              className="w-[160px]"
            />
          </>
        )}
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
          {dataCount} registro(s)
        </div>
      </div>

      {machineFilter && (() => {
        const m = machineById[machineFilter];
        const u = m ? unitById[m.unit_id] : undefined;
        const p = m ? productById[m.product_id] : undefined;
        const seq = String(m?.seq_number ?? "—").padStart(3, "0");
        const code = u ? `${u.code}-MAQ-${seq}` : seq;
        return (
          <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
            <span className="text-muted-foreground">Filtrando máquina:</span>
            <span className="font-mono font-semibold px-1.5 py-0.5 rounded" style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}>{code}</span>
            {p?.name && <span className="text-muted-foreground truncate max-w-[240px]">{p.name}</span>}
            <button
              type="button"
              onClick={() => setMachineFilter(null)}
              className="ml-1 inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              title="Limpar filtro"
            >
              <XIcon className="size-3" /> limpar
            </button>
          </div>
        );
      })()}


      {loading ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Carregando…
        </div>
      ) : sub === "preventiva" ? (
        scopedEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <div className="font-semibold">Sem registros no período.</div>
            <div className="text-xs text-muted-foreground mt-2">
              Conclusões de manutenção aparecerão aqui.
            </div>
          </div>
        ) : selectedPersonTrabalho ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedPersonId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Voltar
            </button>

            <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
              <div
                className="size-12 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {initialsOf(selectedPersonTrabalho.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-lg truncate">{selectedPersonTrabalho.name}</div>
                {selectedPersonTrabalho.role && (
                  <div className="text-xs text-muted-foreground">{ROLE_LABEL[selectedPersonTrabalho.role] ?? selectedPersonTrabalho.role}</div>
                )}
              </div>
              <div className="text-right">
                <div className="text-3xl font-extrabold" style={{ color: CARE_TXT }}>{personEvents.length}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">manutenções</div>
              </div>
            </div>

            {byRule.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Por rotina</div>
                <div className="space-y-2">
                  {byRule.map((r) => {
                    const pct = Math.round((r.count / (byRule[0]?.count ?? 1)) * 100);
                    return (
                      <div key={r.key}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold truncate">
                            {r.rule?.nome ?? r.key}
                            {r.rule?.material && (
                              <span className="text-muted-foreground font-normal"> · {r.rule.material}</span>
                            )}
                          </span>
                          <span className="text-muted-foreground text-xs ml-2">{r.count}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CARE }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {topMachines.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Máquinas mais atendidas</div>
                <div className="space-y-1.5">
                  {topMachines.map((t) => {
                    const seq = String(t.machine?.seq_number ?? "—").padStart(3, "0");
                    const code = t.unit ? `${t.unit.code}-MAQ-${seq}` : seq;
                    return (
                      <div key={t.mid} className="flex items-center gap-2 text-sm">
                        <span
                          className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap"
                          style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                        >
                          {code}
                        </span>
                        <span className="flex-1 truncate">{t.product?.name ?? "—"}</span>
                        <span className="text-muted-foreground text-xs">{t.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Registros</div>
              {personEvents.map((e, idx) => {
                const m = machineById[e.machine_id];
                const p = m ? productById[m.product_id] : undefined;
                const u = m ? unitById[m.unit_id] : undefined;
                const rule = ruleByKey[e.rule_key];
                const seq = String(m?.seq_number ?? "—").padStart(3, "0");
                const code = u ? `${u.code}-MAQ-${seq}` : seq;
                return (
                  <div key={e.id} className={cn("flex items-center gap-3 px-4 py-2 text-sm flex-wrap", idx > 0 && "border-t border-border")}>
                    <Wrench className="size-3.5 text-muted-foreground" />
                    <button
                      type="button"
                      onClick={() => setMachineFilter(e.machine_id)}
                      className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap hover:brightness-125 transition"
                      style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                      title="Filtrar por esta máquina"
                    >
                      {code}
                    </button>
                    <div className="flex-1 min-w-0 truncate">
                      <span className="font-semibold">{rule?.nome ?? e.rule_key}</span>
                      {rule?.material && <span className="text-muted-foreground"> · {rule.material}</span>}
                      <span className="text-muted-foreground"> · {p?.name ?? "—"}</span>
                    </div>
                    <QrSeal method={e.completion_method} verified={e.verified_by_qr} />
                    {e.antecipada === true && <AntecipadaBadge />}
                    <PhotoThumb url={e.photo_url} />
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <Building2 className="size-3" /> {u?.name ?? "—"}
                    </span>
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <Calendar className="size-3" /> {formatDateSec(e.done_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Ranking por pessoa</div>
              <div className="space-y-2">
                {rankingTrabalho.map((r) => {
                  const pct = Math.round((r.count / maxCountTrabalho) * 100);
                  return (
                    <button
                      key={r.id ?? "__unknown__"}
                      type="button"
                      disabled={!r.id}
                      onClick={() => r.id && setSelectedPersonId(r.id)}
                      className={cn(
                        "w-full text-left rounded-lg border border-border p-2.5 transition",
                        r.id ? "hover:bg-muted/40" : "opacity-70 cursor-default",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="size-9 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90 text-xs flex-shrink-0"
                        >
                          {initialsOf(r.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-semibold text-sm truncate">{r.name}</div>
                            <div className="text-sm font-bold" style={{ color: CARE_TXT }}>{r.count}</div>
                          </div>
                          {r.role && (
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {ROLE_LABEL[r.role] ?? r.role}
                            </div>
                          )}
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CARE }} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Registros recentes</div>
              <div className="max-h-[600px] overflow-auto">
                {[...scopedEvents]
                  .sort((a, b) => new Date(b.done_at).getTime() - new Date(a.done_at).getTime())
                  .map((e, idx) => {
                    const m = machineById[e.machine_id];
                    const p = m ? productById[m.product_id] : undefined;
                    const u = m ? unitById[m.unit_id] : undefined;
                    const rule = ruleByKey[e.rule_key];
                    const seq = String(m?.seq_number ?? "—").padStart(3, "0");
                    const code = u ? `${u.code}-MAQ-${seq}` : seq;
                    const person = e.done_by ? peopleById[e.done_by]?.name ?? "Usuário" : "—";
                    return (
                      <div
                        key={e.id}
                        className={cn(
                          "px-3 py-2 text-xs",
                          idx > 0 && "border-t border-border",
                        )}
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <UserIcon className="size-3 text-muted-foreground" />
                          <span className="font-semibold text-sm">{person}</span>
                          <QrSeal method={e.completion_method} verified={e.verified_by_qr} />
                          {e.antecipada === true && <AntecipadaBadge />}
                          <PhotoThumb url={e.photo_url} />
                          <button
                            type="button"
                            onClick={() => setMachineFilter(e.machine_id)}
                            className="ml-auto font-mono text-[10px] px-1.5 py-0.5 rounded hover:brightness-125 transition"
                            style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                            title="Filtrar por esta máquina"
                          >
                            {code}
                          </button>
                        </div>
                        <div className="mt-1 text-muted-foreground">
                          {rule?.nome ?? e.rule_key}
                          {rule?.material && <span> · {rule.material}</span>}
                          <span> · {p?.name ?? "—"}</span>
                        </div>
                        <div className="mt-0.5 text-muted-foreground inline-flex items-center gap-2">
                          <Building2 className="size-3" /> {u?.name ?? "—"}
                          <span className="opacity-40">·</span>
                          <Clock className="size-3" /> {formatDateSec(e.done_at)}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )
      ) : sub === "corretiva" ? (
        /* ============= CORRETIVA ============= */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Concluídas</div>
              <div className="text-2xl font-extrabold mt-0.5">{corretivaStats.count}</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Custo total</div>
              <div className="text-2xl font-extrabold mt-0.5" style={{ color: CARE_TXT }}>
                {corretivaStats.cost > 0 ? fmtBRLValue(corretivaStats.cost) : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Tempo médio</div>
              <div className="text-2xl font-extrabold mt-0.5">
                {corretivaStats.avgMs != null ? humanDuration(corretivaStats.avgMs) : "—"}
              </div>
            </div>
          </div>

          {scopedCorretivas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <div className="font-semibold">Nenhuma corretiva concluída no período.</div>
            </div>
          ) : selectedPersonCorretiva ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelectedPersonId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" /> Voltar
              </button>

              <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
                <div
                  className="size-12 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {initialsOf(selectedPersonCorretiva.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-lg truncate">{selectedPersonCorretiva.name}</div>
                  {selectedPersonCorretiva.role && (
                    <div className="text-xs text-muted-foreground">
                      {ROLE_LABEL[selectedPersonCorretiva.role] ?? selectedPersonCorretiva.role}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-3xl font-extrabold" style={{ color: CARE_TXT }}>{personCorretivas.length}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">consertos</div>
                </div>
              </div>

              {topMachinesCorretiva.length > 0 && (
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Máquinas mais atendidas</div>
                  <div className="space-y-1.5">
                    {topMachinesCorretiva.map((t) => {
                      const seq = String(t.machine?.seq_number ?? "—").padStart(3, "0");
                      const code = t.unit ? `${t.unit.code}-MAQ-${seq}` : seq;
                      return (
                        <div key={t.mid} className="flex items-center gap-2 text-sm">
                          <span
                            className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap"
                            style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                          >
                            {code}
                          </span>
                          <span className="flex-1 truncate">{t.product?.name ?? "—"}</span>
                          <span className="text-muted-foreground text-xs">{t.count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Corretivas</div>
                <CorretivaList items={personCorretivas} {...corretivaListProps} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Ranking por pessoa</div>
                <div className="space-y-2">
                  {rankingCorretiva.map((r) => {
                    const pct = Math.round((r.count / maxCountCorretiva) * 100);
                    return (
                      <button
                        key={r.id ?? "__unknown__"}
                        type="button"
                        disabled={!r.id}
                        onClick={() => r.id && setSelectedPersonId(r.id)}
                        className={cn(
                          "w-full text-left rounded-lg border border-border p-2.5 transition",
                          r.id ? "hover:bg-muted/40" : "opacity-70 cursor-default",
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="size-9 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90 text-xs flex-shrink-0"
                          >
                            {initialsOf(r.name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-semibold text-sm truncate">{r.name}</div>
                              <div className="text-sm font-bold" style={{ color: CARE_TXT }}>{r.count}</div>
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {r.role ? `${ROLE_LABEL[r.role] ?? r.role} · ` : ""}
                              {r.count} conserto{r.count === 1 ? "" : "s"}
                            </div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1">
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CARE }} />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Corretivas recentes</div>
                <div className="max-h-[600px] overflow-auto">
                  <CorretivaList items={corretivasRecentes} {...corretivaListProps} />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : /* ============= REPORT ============= */ (
        scopedOccurrences.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <div className="font-semibold">Nenhum report no período.</div>
            <div className="text-xs text-muted-foreground mt-2">
              Ocorrências abertas aparecerão aqui.
            </div>
          </div>
        ) : selectedPersonReport ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedPersonId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Voltar
            </button>

            <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
              <div
                className="size-12 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {initialsOf(selectedPersonReport.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-lg truncate">{selectedPersonReport.name}</div>
                {selectedPersonReport.role && (
                  <div className="text-xs text-muted-foreground">{ROLE_LABEL[selectedPersonReport.role] ?? selectedPersonReport.role}</div>
                )}
              </div>
              <div className="text-right">
                <div className="text-3xl font-extrabold" style={{ color: CARE_TXT }}>{personOccurrences.length}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">reports</div>
              </div>
            </div>

            {topMachinesReport.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Máquinas mais reportadas</div>
                <div className="space-y-1.5">
                  {topMachinesReport.map((t) => {
                    const seq = String(t.machine?.seq_number ?? "—").padStart(3, "0");
                    const code = t.unit ? `${t.unit.code}-MAQ-${seq}` : seq;
                    return (
                      <div key={t.mid} className="flex items-center gap-2 text-sm">
                        <span
                          className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap"
                          style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                        >
                          {code}
                        </span>
                        <span className="flex-1 truncate">{t.product?.name ?? "—"}</span>
                        <span className="text-muted-foreground text-xs">{t.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Reports</div>
              {personOccurrences.map((o, idx) => {
                const m = machineById[o.machine_id];
                const p = m ? productById[m.product_id] : undefined;
                const u = m ? unitById[m.unit_id] : undefined;
                const seq = String(m?.seq_number ?? "—").padStart(3, "0");
                const code = u ? `${u.code}-MAQ-${seq}` : seq;
                const stChip = statusChipStyle(o.status);
                const symText = (o.symptoms ?? []).map(symptomLabel).join(", ");
                return (
                  <div key={o.id} className={cn("px-4 py-2 text-sm", idx > 0 && "border-t border-border")}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <AlertCircle className="size-3.5 text-muted-foreground" />
                      <span className="font-mono font-semibold text-xs px-2 py-0.5 rounded whitespace-nowrap" style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}>{code}</span>
                      <span className="font-semibold truncate max-w-full">{p?.name ?? "—"}</span>
                      <span
                        className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded"
                        style={{ background: stChip.bg, color: stChip.fg }}
                      >
                        {STATUS_LABEL[o.status] ?? o.status}
                      </span>
                      {o.station_label && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground">
                          Estação: {o.station_label}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-muted-foreground text-xs">
                      {symText || "—"}
                      {o.description && <span> · {o.description}</span>}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground inline-flex items-center gap-2">
                      <Building2 className="size-3" /> {u?.name ?? "—"}
                      <span className="opacity-40">·</span>
                      <Calendar className="size-3" /> {formatDate(o.created_at)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Ranking por reporter</div>
              <div className="space-y-2">
                {rankingReport.map((r) => {
                  const pct = Math.round((r.count / maxCountReport) * 100);
                  return (
                    <button
                      key={r.id ?? "__unknown__"}
                      type="button"
                      disabled={!r.id}
                      onClick={() => r.id && setSelectedPersonId(r.id)}
                      className={cn(
                        "w-full text-left rounded-lg border border-border p-2.5 transition",
                        r.id ? "hover:bg-muted/40" : "opacity-70 cursor-default",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="size-9 rounded-full flex items-center justify-center font-bold bg-primary text-primary-foreground hover:bg-primary/90 text-xs flex-shrink-0"
                        >
                          {initialsOf(r.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-semibold text-sm truncate">{r.name}</div>
                            <div className="text-sm font-bold" style={{ color: CARE_TXT }}>{r.count}</div>
                          </div>
                          {r.role && (
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {ROLE_LABEL[r.role] ?? r.role}
                            </div>
                          )}
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CARE }} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground border-b border-border">Reports recentes</div>
              <div className="max-h-[600px] overflow-auto">
                {[...scopedOccurrences]
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map((o, idx) => {
                    const m = machineById[o.machine_id];
                    const p = m ? productById[m.product_id] : undefined;
                    const u = m ? unitById[m.unit_id] : undefined;
                    const seq = String(m?.seq_number ?? "—").padStart(3, "0");
                    const code = u ? `${u.code}-MAQ-${seq}` : seq;
                    const person = o.reported_by ? peopleById[o.reported_by]?.name ?? "Usuário" : "—";
                    const stChip = statusChipStyle(o.status);
                    const symText = (o.symptoms ?? []).map(symptomLabel).join(", ");
                    return (
                      <div
                        key={o.id}
                        className={cn(
                          "px-3 py-2 text-xs",
                          idx > 0 && "border-t border-border",
                        )}
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <UserIcon className="size-3 text-muted-foreground" />
                          <span className="font-semibold text-sm">{person}</span>
                          <span
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                            style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                          >
                            {code}
                          </span>
                          <span
                            className="ml-auto text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded"
                            style={{ background: stChip.bg, color: stChip.fg }}
                          >
                            {STATUS_LABEL[o.status] ?? o.status}
                          </span>
                        </div>
                        <div className="mt-1 text-muted-foreground">
                          <span className="font-semibold text-foreground">{symText || "—"}</span>
                          <span> · {p?.name ?? "—"}</span>
                          {o.station_label && (
                            <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded border border-border">
                              Estação: {o.station_label}
                            </span>
                          )}
                        </div>
                        {o.description && (
                          <div className="mt-0.5 text-muted-foreground italic truncate">
                            {o.description}
                          </div>
                        )}
                        <div className="mt-0.5 text-muted-foreground inline-flex items-center gap-2">
                          <Building2 className="size-3" /> {u?.name ?? "—"}
                          <span className="opacity-40">·</span>
                          <Clock className="size-3" /> {formatDate(o.created_at)}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )
      )}
    </main>
  );
}
