import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Lock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/lib/care/localUser";
import { useCareIdentity } from "@/components/care/useCareIdentity";
import { cn } from "@/lib/utils";

const CARE = "var(--primary)";
const TZ = "America/Sao_Paulo";

type Periodo = "livre" | "dia" | "madrugada" | "manha" | "tarde" | "noite" | "horario";

// Cores por período em tokens do tema (rebranding 08/12): manhã/horário na cor
// do módulo (eram o âmbar do Care), o resto em tons da paleta M4.
const PERIODO_META: Record<Periodo, { label: string; short: string; color: string; fg: string }> = {
  livre:     { label: "Livre",     short: "Livre",     color: "var(--muted)",     fg: "var(--foreground)" },
  dia:       { label: "Dia todo",  short: "Dia todo",  color: "var(--positive)",  fg: "var(--positive-foreground)" },
  madrugada: { label: "Madrugada", short: "Madrugada", color: "var(--chart-3)",   fg: "var(--marinho)" },
  manha:     { label: "Manhã",     short: "Manhã",     color: "var(--primary)",   fg: "var(--primary-foreground)" },
  tarde:     { label: "Tarde",     short: "Tarde",     color: "var(--warning)",   fg: "var(--warning-foreground)" },
  noite:     { label: "Noite",     short: "Noite",     color: "var(--chart-5)",   fg: "var(--creme)" },
  horario:   { label: "Horário",   short: "Horário",   color: "var(--primary)",   fg: "var(--primary-foreground)" },
};

const PERIODO_ORDER: Periodo[] = ["livre", "dia", "madrugada", "manha", "tarde", "noite", "horario"];

const MESES_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

type DayRow = {
  id: string;
  user_id: string;
  unit_id: string;
  data: string; // YYYY-MM-DD
  periodo: Periodo;
  hora_inicio: string | null;
  hora_fim: string | null;
};

// ============= date helpers (all in local Sao Paulo semantics via ISO date strings) =============

function todayInTZ(): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

function pad(n: number) { return String(n).padStart(2, "0"); }
function ymd(y: number, m: number, d: number) { return `${y}-${pad(m)}-${pad(d)}`; }
function daysInMonth(y: number, m: number) { return new Date(y, m, 0).getDate(); }
// weekday Mon=0..Sun=6
function weekdayMondayFirst(y: number, m: number, d: number): number {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun
  return (dow + 6) % 7;
}
function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const t = (y * 12 + (m - 1)) + delta;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
}
function monthLabel(y: number, m: number) { return `${MESES_PT[m - 1]} ${y}`; }

// ============= AgendaView =============

export function AgendaView({ unitId }: { unitId: string | null }) {
  const identity = useCareIdentity();
  const qc = useQueryClient();
  const t = todayInTZ();
  const [ym, setYm] = useState<{ y: number; m: number }>({ y: t.y, m: t.m });

  const isReadOnlyPast = (ym.y * 12 + (ym.m - 1)) < (t.y * 12 + (t.m - 1));
  const isCurrent = ym.y === t.y && ym.m === t.m;
  const isFuture = !isCurrent && !isReadOnlyPast;

  // ============= who am I =============
  const selfQ = useQuery({
    queryKey: ["care", "self-uid"],
    queryFn: async () => (await getLocalUser()).data.user?.id ?? null,
    staleTime: 300_000,
  });
  const selfUid = selfQ.data ?? null;

  const canManage = !!unitId && !identity.loading && identity.canManageUnit(unitId);

  // ============= tecnicos da unidade =============
  const tecnicosQ = useQuery({
    queryKey: ["care", "agenda-dia", "tecnicos", unitId, selfUid, canManage],
    queryFn: async (): Promise<{ id: string; display_name: string | null }[]> => {
      if (canManage && unitId) {
        const { data: roles } = await (supabase as any)
          .from("care_user_roles")
          .select("user_id")
          .eq("role", "tecnico")
          .eq("unit_id", unitId);
        const ids: string[] = Array.from(new Set((roles ?? []).map((r: any) => r.user_id as string)));
        if (ids.length === 0) return [];
        const { data: profs } = await (supabase as any)
          .from("profiles").select("id, display_name").in("id", ids);
        const byId = new Map<string, string | null>();
        (profs ?? []).forEach((p: any) => byId.set(p.id, p.display_name ?? null));
        return ids
          .map((id: string) => ({ id, display_name: byId.get(id) ?? null }))
          .sort((a, b) => (a.display_name ?? "").localeCompare(b.display_name ?? "", "pt-BR"));
      }
      // técnico simples: apenas ele mesmo
      if (!selfUid) return [];
      const { data: prof } = await (supabase as any)
        .from("profiles").select("id, display_name").eq("id", selfUid).maybeSingle();
      return [{ id: selfUid, display_name: (prof as any)?.display_name ?? null }];
    },
    enabled: !identity.loading,
    staleTime: 60_000,
  });
  const tecnicos = tecnicosQ.data ?? [];
  const [selectedTec, setSelectedTec] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedTec && tecnicos.length > 0) setSelectedTec(tecnicos[0].id);
    if (selectedTec && !tecnicos.some((x) => x.id === selectedTec) && tecnicos.length > 0) {
      setSelectedTec(tecnicos[0].id);
    }
  }, [tecnicos, selectedTec]);

  // ============= rows do mês (atual + anterior, para replicação) =============
  const rowsQ = useQuery({
    queryKey: ["care", "agenda-dia", "rows", selectedTec, ym.y, ym.m],
    queryFn: async (): Promise<DayRow[]> => {
      if (!selectedTec) return [];
      const prev = shiftMonth(ym.y, ym.m, -1);
      const start = ymd(prev.y, prev.m, 1);
      const endDay = daysInMonth(ym.y, ym.m);
      const end = ymd(ym.y, ym.m, endDay);
      const { data, error } = await (supabase as any)
        .from("care_tecnico_agenda_dia")
        .select("id, user_id, unit_id, data, periodo, hora_inicio, hora_fim")
        .eq("user_id", selectedTec)
        .gte("data", start)
        .lte("data", end);
      if (error) throw new Error(error.message);
      return (data ?? []) as DayRow[];
    },
    enabled: !!selectedTec,
    staleTime: 10_000,
  });

  const rowsByDate = useMemo(() => {
    const map = new Map<string, DayRow>();
    for (const r of rowsQ.data ?? []) map.set(r.data, r);
    return map;
  }, [rowsQ.data]);

  // ============= replicação automática =============
  const [autoReplicateMsg, setAutoReplicateMsg] = useState<string | null>(null);

  const replicateMut = useMutation({
    mutationFn: async (opts: { auto: boolean }): Promise<number> => {
      if (!selectedTec || !unitId) throw new Error("Falta contexto");
      if (isReadOnlyPast) throw new Error("Mês encerrado");
      const prev = shiftMonth(ym.y, ym.m, -1);
      const prevStart = ymd(prev.y, prev.m, 1);
      const prevEnd = ymd(prev.y, prev.m, daysInMonth(prev.y, prev.m));
      const { data: prevRows, error } = await (supabase as any)
        .from("care_tecnico_agenda_dia")
        .select("data, periodo, hora_inicio, hora_fim")
        .eq("user_id", selectedTec)
        .gte("data", prevStart)
        .lte("data", prevEnd);
      if (error) throw new Error(error.message);
      const prevArr = (prevRows ?? []) as DayRow[];
      if (prevArr.length === 0) return 0;

      // agrupa por weekday (Mon=0..Sun=6) na ordem
      const prevByWd = new Map<number, DayRow[]>();
      for (const r of prevArr) {
        const [py, pm, pd] = r.data.split("-").map(Number);
        const wd = weekdayMondayFirst(py, pm, pd);
        const list = prevByWd.get(wd) ?? [];
        list.push(r);
        prevByWd.set(wd, list);
      }
      for (const list of prevByWd.values()) list.sort((a, b) => a.data.localeCompare(b.data));

      // dias do mês novo por weekday
      const total = daysInMonth(ym.y, ym.m);
      const newByWd = new Map<number, number[]>();
      for (let d = 1; d <= total; d++) {
        const wd = weekdayMondayFirst(ym.y, ym.m, d);
        const list = newByWd.get(wd) ?? [];
        list.push(d);
        newByWd.set(wd, list);
      }

      // mapeamento com "última -> última"
      type Insert = { user_id: string; unit_id: string; data: string; periodo: Periodo; hora_inicio: string | null; hora_fim: string | null };
      const inserts: Insert[] = [];
      const existingDates = new Set(Array.from(rowsByDate.keys()).filter((k) => k.startsWith(`${ym.y}-${pad(ym.m)}-`)));
      for (const [wd, newDays] of newByWd) {
        const prevList = prevByWd.get(wd) ?? [];
        if (prevList.length === 0 || newDays.length === 0) continue;
        for (let i = 0; i < newDays.length; i++) {
          let src: DayRow;
          if (i === newDays.length - 1) {
            src = prevList[prevList.length - 1];
          } else if (i < prevList.length) {
            src = prevList[i];
          } else {
            src = prevList[prevList.length - 1];
          }
          const dataStr = ymd(ym.y, ym.m, newDays[i]);
          if (existingDates.has(dataStr)) continue;
          inserts.push({
            user_id: selectedTec,
            unit_id: unitId,
            data: dataStr,
            periodo: src.periodo,
            hora_inicio: src.periodo === "horario" ? src.hora_inicio : null,
            hora_fim: src.periodo === "horario" ? src.hora_fim : null,
          });
        }
      }
      if (inserts.length === 0) return 0;
      const { error: insErr } = await (supabase as any)
        .from("care_tecnico_agenda_dia")
        .insert(inserts);
      if (insErr) throw new Error(insErr.message);
      return inserts.length;
    },
    onSuccess: (count, vars) => {
      if (count > 0) {
        qc.invalidateQueries({ queryKey: ["care", "agenda-dia", "rows", selectedTec] });
      }
      if (vars.auto) {
        if (count > 0) {
          const prev = shiftMonth(ym.y, ym.m, -1);
          setAutoReplicateMsg(`${MESES_PT[ym.m - 1]} estava sem agenda — replicamos de ${MESES_PT[prev.m - 1]}, ajuste o que mudar.`);
        }
      } else {
        toast.success(count > 0 ? `${count} dia(s) adicionados` : "Nada para replicar");
      }
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao replicar"),
  });

  // limpa aviso apenas quando técnico/mês muda de fato
  useEffect(() => {
    setAutoReplicateMsg(null);
  }, [selectedTec, ym.y, ym.m]);

  // auto-replicate quando abre mês editável vazio — no máximo 1x por (técnico|mês)
  const autoTriedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!canManage) return;
    if (isReadOnlyPast) return;
    if (!selectedTec || !unitId) return;
    if (rowsQ.isLoading || rowsQ.isFetching) return;
    const key = `${selectedTec}|${ym.y}-${ym.m}`;
    if (autoTriedRef.current.has(key)) return;
    const monthRows = (rowsQ.data ?? []).filter((r) => r.data.startsWith(`${ym.y}-${pad(ym.m)}-`));
    if (monthRows.length > 0) return;
    autoTriedRef.current.add(key);
    replicateMut.mutate({ auto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTec, unitId, ym.y, ym.m, rowsQ.isFetching, rowsQ.isLoading, canManage, isReadOnlyPast]);

  // ============= mutations por dia =============
  const upsertMut = useMutation({
    mutationFn: async (payload: { data: string; periodo: Periodo; hora_inicio?: string | null; hora_fim?: string | null }) => {
      if (!selectedTec || !unitId) throw new Error("Falta contexto");
      const existing = rowsByDate.get(payload.data);
      const row = {
        user_id: selectedTec,
        unit_id: unitId,
        data: payload.data,
        periodo: payload.periodo,
        hora_inicio: payload.periodo === "horario" ? (payload.hora_inicio ?? existing?.hora_inicio ?? "08:00") : null,
        hora_fim: payload.periodo === "horario" ? (payload.hora_fim ?? existing?.hora_fim ?? "12:00") : null,
      };
      const { error } = await (supabase as any)
        .from("care_tecnico_agenda_dia")
        .upsert(row, { onConflict: "user_id,data" });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["care", "agenda-dia", "rows", selectedTec] }),
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });


  const deleteMut = useMutation({
    mutationFn: async (dataStr: string) => {
      const existing = rowsByDate.get(dataStr);
      if (!existing) return;
      const { error } = await (supabase as any)
        .from("care_tecnico_agenda_dia").delete().eq("id", existing.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setSelectedDate(null);
      qc.invalidateQueries({ queryKey: ["care", "agenda-dia", "rows", selectedTec] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao remover"),
  });

  // ============= UI state =============
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  useEffect(() => { setSelectedDate(null); }, [selectedTec, ym.y, ym.m]);
  const [view, setView] = useState<"tec" | "consol">("tec");
  useEffect(() => { if (!canManage) setView("tec"); }, [canManage]);


  // ============= grid do mês =============
  const monthGrid = useMemo(() => {
    const total = daysInMonth(ym.y, ym.m);
    const startOffset = weekdayMondayFirst(ym.y, ym.m, 1); // 0..6 (Mon..Sun)
    const cells: ({ day: number; dateStr: string } | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push({ day: d, dateStr: ymd(ym.y, ym.m, d) });
    while (cells.length % 7 !== 0) cells.push(null);
    // agrupa em semanas
    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }, [ym.y, ym.m]);

  const canEditMonth = canManage && !isReadOnlyPast;

  if (identity.loading || selfQ.isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-10 text-muted-foreground flex items-center gap-2">
        <Loader2 className="size-4 animate-spin" /> Carregando…
      </div>
    );
  }
  if (!unitId) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-10 text-muted-foreground">
        Selecione uma unidade no topo para ver a agenda dos técnicos.
      </div>
    );
  }
  if (tecnicos.length === 0) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-10">
        <h2 className="text-lg font-semibold text-foreground mb-2">Agenda do técnico</h2>
        <div className="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground text-sm">
          {canManage ? "Nenhum técnico cadastrado nesta unidade." : "Você não tem agenda visível."}
        </div>
      </div>
    );
  }

  const selectedTecObj = tecnicos.find((x) => x.id === selectedTec) ?? tecnicos[0];
  const selectedTecName = selectedTecObj?.display_name ?? "(sem nome)";

  const prev = shiftMonth(ym.y, ym.m, -1);
  const badge = isReadOnlyPast
    ? { label: "encerrado · leitura", icon: <Lock className="size-3" />, bg: "var(--muted)", fg: "var(--muted-foreground)" }
    : isCurrent
    ? { label: "mês atual", icon: null, bg: CARE, fg: "var(--primary-foreground)" }
    : { label: "planejamento", icon: null, bg: "color-mix(in srgb, var(--primary) 14%, transparent)", fg: "var(--primary-tinta)" };

  return (
    <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {view === "consol" ? "Agenda consolidada da unidade" : "Agenda do técnico"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {view === "consol"
              ? "Visão de todos os técnicos da unidade. Para editar, use a visão Por técnico."
              : canManage
                ? "Configure em quais dias o técnico atende esta unidade."
                : "Você só visualiza sua agenda; quem edita é a gestão."}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canManage && (
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              {(["tec", "consol"] as const).map((v) => {
                const active = view === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    className={cn(
                      "px-3 py-1.5 text-xs rounded-md transition",
                      active ? "font-semibold" : "text-foreground hover:bg-muted",
                    )}
                    style={active ? { background: CARE, color: "var(--primary-foreground)" } : undefined}
                  >
                    {v === "tec" ? "Por técnico" : "Consolidada"}
                  </button>
                );
              })}
            </div>
          )}
          {view === "tec" && (canManage && tecnicos.length > 1 ? (
            <>
              <span className="text-xs text-muted-foreground">Técnico:</span>
              <Select value={selectedTec ?? ""} onValueChange={(v) => setSelectedTec(v)}>
                <SelectTrigger className="w-[240px] bg-card border-border text-foreground">
                  <SelectValue placeholder="Escolher técnico" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border text-foreground">
                  {tecnicos.map((tec) => (
                    <SelectItem key={tec.id} value={tec.id}>{tec.display_name ?? "(sem nome)"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          ) : (
            <span
              className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
            >
              <span className="text-muted-foreground">Técnico:</span>
              <span className="font-semibold text-primary">{selectedTecName}</span>
            </span>
          ))}
        </div>
      </div>

      {view === "consol" ? (
        <ConsolidatedView
          unitId={unitId}
          tecnicos={tecnicos}
          ym={ym}
          setYm={setYm}
          today={t}
          monthGrid={monthGrid}
        />
      ) : (
      <>


      {/* MONTH NAV */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-lg border border-border bg-card">
          <button
            type="button"
            className="px-2 py-1.5 text-foreground hover:bg-muted rounded-l-lg"
            onClick={() => setYm(shiftMonth(ym.y, ym.m, -1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div className="px-3 text-sm font-semibold text-foreground min-w-[140px] text-center">
            {monthLabel(ym.y, ym.m)}
          </div>
          <button
            type="button"
            className="px-2 py-1.5 text-foreground hover:bg-muted rounded-r-lg"
            onClick={() => setYm(shiftMonth(ym.y, ym.m, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        <span
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
          style={{ background: badge.bg, color: badge.fg }}
        >
          {badge.icon}{badge.label}
        </span>

        {!isCurrent && !isReadOnlyPast && (
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            onClick={() => setYm({ y: t.y, m: t.m })}
          >
            Ir ao mês atual
          </button>
        )}

        {canEditMonth && (
          <Button
            size="sm"
            variant="outline"
            className="border-border bg-card text-foreground hover:bg-muted"
            disabled={replicateMut.isPending}
            onClick={() => replicateMut.mutate({ auto: false })}
          >
            {replicateMut.isPending && <Loader2 className="size-3 mr-1.5 animate-spin" />}
            Replicar {MESES_PT[prev.m - 1]}
          </Button>
        )}
      </div>

      {autoReplicateMsg && (
        <div className="rounded-md border border-border bg-card px-3 py-2 text-xs text-foreground">
          {autoReplicateMsg}
        </div>
      )}

      {/* CALENDAR */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid text-[11px] uppercase tracking-wider text-muted-foreground"
             style={{ gridTemplateColumns: "72px repeat(7, minmax(0, 1fr))" }}>
          <div className="bg-background border-b border-r border-border px-2 py-2" />
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => (
            <div key={w} className="bg-background border-b border-r border-border px-2 py-2 text-center">{w}</div>
          ))}

          {monthGrid.map((week, wi) => (
            <div key={wi} className="contents">
              <div className="border-b border-r border-border px-2 py-3 text-[11px] text-muted-foreground flex items-center">
                Sem {wi + 1}
              </div>
              {week.map((cell, ci) => {
                if (!cell) {
                  return <div key={ci} className="border-b border-r border-border bg-background/50 min-h-[74px]" />;
                }
                const row = rowsByDate.get(cell.dateStr);
                const isToday = ym.y === t.y && ym.m === t.m && cell.day === t.d;
                const isSelected = selectedDate === cell.dateStr;
                const editable = canEditMonth;
                return (
                  <button
                    key={ci}
                    type="button"
                    disabled={!editable && !row}
                    onClick={() => {
                      if (isReadOnlyPast) return;
                      if (editable) setSelectedDate(cell.dateStr);
                    }}
                    className={cn(
                      "relative text-left border-b border-r border-border px-2 py-2 min-h-[74px] transition",
                      editable ? "hover:bg-muted cursor-pointer" : "cursor-default",
                      isReadOnlyPast && "opacity-60",
                      isSelected && "ring-2 ring-inset",
                    )}
                    style={{ ...(isSelected ? ({ "--tw-ring-color": CARE } as React.CSSProperties) : null) }}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs font-semibold", isToday ? "text-primary" : "text-foreground")}>
                        {cell.day}
                      </span>
                      {isReadOnlyPast && <Lock className="size-3 text-muted-foreground" />}
                    </div>
                    {row && (
                      <div className="mt-1 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold"
                           style={{ background: PERIODO_META[row.periodo].color, color: PERIODO_META[row.periodo].fg }}>
                        {row.periodo === "horario" && row.hora_inicio && row.hora_fim
                          ? `${row.hora_inicio.slice(0,5).replace(":00","")}–${row.hora_fim.slice(0,5).replace(":00","")}h`
                          : PERIODO_META[row.periodo].short}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* LEGENDA */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {PERIODO_ORDER.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: PERIODO_META[p].color }} />
            {PERIODO_META[p].label}
          </span>
        ))}
      </div>

      {/* DETALHE DO DIA */}
      {selectedDate && (
        <DayDetail
          key={selectedDate}
          dateStr={selectedDate}
          row={rowsByDate.get(selectedDate) ?? null}
          editable={canEditMonth}
          onPeriodo={(periodo) => upsertMut.mutate({ data: selectedDate, periodo })}
          onHorario={(hi, hf) => upsertMut.mutate({ data: selectedDate, periodo: "horario", hora_inicio: hi, hora_fim: hf })}
          onRemove={() => deleteMut.mutate(selectedDate)}
          onClose={() => setSelectedDate(null)}
        />
      )}
      </>
      )}
    </div>
  );
}


// ============= DayDetail =============

function DayDetail({
  dateStr, row, editable, onPeriodo, onHorario, onRemove, onClose,
}: {
  dateStr: string;
  row: DayRow | null;
  editable: boolean;
  onPeriodo: (p: Periodo) => void;
  onHorario: (hi: string, hf: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [hi, setHi] = useState<string>((row?.hora_inicio ?? "08:00").slice(0, 5));
  const [hf, setHf] = useState<string>((row?.hora_fim ?? "12:00").slice(0, 5));

  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wdName = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][dt.getUTCDay()];
  const label = `${wdName}, ${d} de ${MESES_PT[m - 1]}`;

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-sm text-foreground font-semibold">{label}</div>
        <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={onClose}>
          Fechar
        </button>
      </div>

      {!editable && (
        <div className="text-xs text-muted-foreground">
          Somente leitura. {row ? `Período: ${PERIODO_META[row.periodo].label}${row.periodo === "horario" && row.hora_inicio && row.hora_fim ? ` (${row.hora_inicio.slice(0,5)}–${row.hora_fim.slice(0,5)})` : ""}.` : "Sem atendimento marcado."}
        </div>
      )}

      {editable && (
        <>
          <div className="flex flex-wrap gap-2">
            {PERIODO_ORDER.map((p) => {
              const active = row ? row.periodo === p : p === "livre";
              const pending = !row && p === "livre";
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPeriodo(p)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm border transition",
                    active ? "border-transparent font-semibold" : "border-border bg-background text-foreground hover:bg-muted",
                    pending && "ring-2 ring-offset-0",
                  )}
                  style={active ? { background: PERIODO_META[p].color, color: PERIODO_META[p].fg, ...(pending ? ({ "--tw-ring-color": PERIODO_META[p].color } as React.CSSProperties) : {}) } : undefined}
                  title={pending ? "Toque para confirmar" : undefined}
                >
                  {PERIODO_META[p].label}
                </button>
              );
            })}
          </div>
          {!row && (
            <div className="text-[11px] text-muted-foreground">
              Toque em um período para gravar este dia. Nada foi salvo ainda.
            </div>
          )}

          {row?.periodo === "horario" && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-muted-foreground flex flex-col gap-1">
                de
                <input
                  type="time" step={900} value={hi}
                  onChange={(e) => setHi(e.target.value)}
                  onBlur={() => onHorario(hi, hf)}
                  className="rounded-md bg-background border border-border text-foreground px-2 py-1 text-sm"
                />
              </label>
              <label className="text-xs text-muted-foreground flex flex-col gap-1">
                até
                <input
                  type="time" step={900} value={hf}
                  onChange={(e) => setHf(e.target.value)}
                  onBlur={() => onHorario(hi, hf)}
                  className="rounded-md bg-background border border-border text-foreground px-2 py-1 text-sm"
                />
              </label>
              <Button
                size="sm"
                onClick={() => onHorario(hi, hf)}
                style={{ background: CARE, color: "var(--primary-foreground)" }}
                className="hover:opacity-90"
              >
                Aplicar horário
              </Button>
            </div>
          )}

          {row && (
            <div>
              <Button
                variant="outline"
                size="sm"
                className="border-border bg-background text-foreground hover:bg-muted"
                onClick={onRemove}
              >
                <Trash2 className="size-3.5 mr-1.5" /> Remover este dia
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============= ConsolidatedView =============

type Tec = { id: string; display_name: string | null };

function ConsolidatedView({
  unitId,
  tecnicos,
  ym,
  setYm,
  today,
  monthGrid,
}: {
  unitId: string;
  tecnicos: Tec[];
  ym: { y: number; m: number };
  setYm: (v: { y: number; m: number }) => void;
  today: { y: number; m: number; d: number };
  monthGrid: ({ day: number; dateStr: string } | null)[][];
}) {
  const isReadOnlyPast = (ym.y * 12 + (ym.m - 1)) < (today.y * 12 + (today.m - 1));
  const isCurrent = ym.y === today.y && ym.m === today.m;
  const tecIds = tecnicos.map((x) => x.id);
  const tecNameById = useMemo(() => {
    const m = new Map<string, string>();
    tecnicos.forEach((x) => m.set(x.id, x.display_name ?? "(sem nome)"));
    return m;
  }, [tecnicos]);

  const rowsQ = useQuery({
    queryKey: ["care", "agenda-dia", "consol", unitId, ym.y, ym.m, tecIds.sort().join(",")],
    queryFn: async (): Promise<DayRow[]> => {
      if (tecIds.length === 0) return [];
      const start = ymd(ym.y, ym.m, 1);
      const end = ymd(ym.y, ym.m, daysInMonth(ym.y, ym.m));
      const { data, error } = await (supabase as any)
        .from("care_tecnico_agenda_dia")
        .select("id, user_id, unit_id, data, periodo, hora_inicio, hora_fim")
        .eq("unit_id", unitId)
        .in("user_id", tecIds)
        .gte("data", start)
        .lte("data", end);
      if (error) throw new Error(error.message);
      return (data ?? []) as DayRow[];
    },
    enabled: tecIds.length > 0,
    staleTime: 10_000,
  });

  const rowsByDate = useMemo(() => {
    const m = new Map<string, DayRow[]>();
    for (const r of rowsQ.data ?? []) {
      const arr = m.get(r.data) ?? [];
      arr.push(r);
      m.set(r.data, arr);
    }
    return m;
  }, [rowsQ.data]);

  const stats = useMemo(() => {
    const diasComAtd = rowsByDate.size;
    const activeTecs = new Set<string>();
    (rowsQ.data ?? []).forEach((r) => activeTecs.add(r.user_id));
    return { diasComAtd, activeTecs: activeTecs.size };
  }, [rowsByDate, rowsQ.data]);

  const badge = isReadOnlyPast
    ? { label: "encerrado · leitura", icon: <Lock className="size-3" />, bg: "var(--muted)", fg: "var(--muted-foreground)" }
    : isCurrent
    ? { label: "mês atual", icon: null, bg: CARE, fg: "var(--primary-foreground)" }
    : { label: "planejamento", icon: null, bg: "color-mix(in srgb, var(--primary) 14%, transparent)", fg: "var(--primary-tinta)" };

  return (
    <>
      {/* MONTH NAV */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-lg border border-border bg-card">
          <button
            type="button"
            className="px-2 py-1.5 text-foreground hover:bg-muted rounded-l-lg"
            onClick={() => setYm(shiftMonth(ym.y, ym.m, -1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div className="px-3 text-sm font-semibold text-foreground min-w-[140px] text-center">
            {monthLabel(ym.y, ym.m)}
          </div>
          <button
            type="button"
            className="px-2 py-1.5 text-foreground hover:bg-muted rounded-r-lg"
            onClick={() => setYm(shiftMonth(ym.y, ym.m, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
          style={{ background: badge.bg, color: badge.fg }}
        >
          {badge.icon}{badge.label}
        </span>
        {!isCurrent && (
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            onClick={() => setYm({ y: today.y, m: today.m })}
          >
            Ir ao mês atual
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          <span className="font-semibold text-foreground">{stats.diasComAtd}</span> dia(s) com atendimento · {" "}
          <span className="font-semibold text-foreground">{stats.activeTecs}</span> técnico(s) ativo(s)
        </span>
      </div>

      {/* CALENDAR */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid text-[11px] uppercase tracking-wider text-muted-foreground"
             style={{ gridTemplateColumns: "72px repeat(7, minmax(0, 1fr))" }}>
          <div className="bg-background border-b border-r border-border px-2 py-2" />
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => (
            <div key={w} className="bg-background border-b border-r border-border px-2 py-2 text-center">{w}</div>
          ))}

          {monthGrid.map((week, wi) => (
            <div key={wi} className="contents">
              <div className="border-b border-r border-border px-2 py-3 text-[11px] text-muted-foreground flex items-center">
                Sem {wi + 1}
              </div>
              {week.map((cell, ci) => {
                if (!cell) {
                  return <div key={ci} className="border-b border-r border-border bg-background/50 min-h-[92px]" />;
                }
                const list = rowsByDate.get(cell.dateStr) ?? [];
                const isToday = ym.y === today.y && ym.m === today.m && cell.day === today.d;
                const empty = list.length === 0;
                return (
                  <div
                    key={ci}
                    className={cn(
                      "border-b border-r border-border px-2 py-2 min-h-[92px]",
                      empty && "bg-background/40",
                      isReadOnlyPast && "opacity-70",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs font-semibold", isToday ? "text-primary" : empty ? "text-muted-foreground" : "text-foreground")}>
                        {cell.day}
                      </span>
                      {isReadOnlyPast && <Lock className="size-3 text-muted-foreground" />}
                    </div>
                    {!empty && (
                      <div className="mt-1 flex flex-col gap-1">
                        {list
                          .slice()
                          .sort((a, b) => (tecNameById.get(a.user_id) ?? "").localeCompare(tecNameById.get(b.user_id) ?? "", "pt-BR"))
                          .map((r) => {
                            const meta = PERIODO_META[r.periodo];
                            const periodoTxt = r.periodo === "horario" && r.hora_inicio && r.hora_fim
                              ? `${r.hora_inicio.slice(0,5).replace(":00","")}–${r.hora_fim.slice(0,5).replace(":00","")}h`
                              : meta.short;
                            return (
                              <div key={r.id} className="flex items-center gap-1.5 text-[10px] leading-tight" title={`${tecNameById.get(r.user_id) ?? ""} · ${meta.label}`}>
                                <span className="inline-block size-2 rounded-sm shrink-0" style={{ background: meta.color }} />
                                <span className="truncate text-foreground font-medium">
                                  {tecNameById.get(r.user_id) ?? "?"}
                                </span>
                                <span className="text-muted-foreground shrink-0">· {periodoTxt}</span>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* LEGENDA */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {PERIODO_ORDER.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: PERIODO_META[p].color }} />
            {PERIODO_META[p].label}
          </span>
        ))}
        <span className="ml-auto text-muted-foreground">Somente leitura — para editar, use a visão Por técnico.</span>
      </div>
    </>
  );
}

