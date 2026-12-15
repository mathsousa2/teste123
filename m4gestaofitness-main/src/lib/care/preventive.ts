// Shared logic for Care Preventive Maintenance derivation + status calc.
// Used by both PreventivaView (full tab) and CareHome (summary card).

export type PreventiveStatusKey =
  | "refazer"
  | "em_dia"
  | "a_vencer"
  | "vencida"
  | "a_fazer"
  | "carencia";

// Cores em tokens do tema (rebranding interno, 08/12/2026): valem no claro e no
// escuro. Só para tela — o valor é CSS (var/color-mix), não serve a PDF/canvas.
// «Refazer» é o roxo da paleta misturado ao texto, para ler nos dois modos.
export const PREVENTIVE_STATUS_META: Record<
  PreventiveStatusKey,
  { label: string; color: string; order: number }
> = {
  refazer: { label: "Refazer", color: "color-mix(in srgb, var(--chart-5) 75%, var(--foreground))", order: 0 },
  vencida: { label: "Vencidas", color: "var(--destructive)", order: 1 },
  a_vencer: { label: "A vencer", color: "var(--warning)", order: 2 },
  a_fazer: { label: "A fazer", color: "var(--muted-foreground)", order: 3 },
  em_dia: { label: "Em dia", color: "var(--positive)", order: 4 },
  carencia: { label: "Em carência", color: "color-mix(in srgb, var(--chart-3) 55%, var(--foreground))", order: 5 },
};


export type PreventiveProduct = {
  id: string;
  name?: string;
  sector: string;
  load_type: string | null;
  tem_guias: boolean | null;
  tem_engraxamento: boolean | null;
  cardio_tipo: string | null;
};

export type PreventiveMachine = {
  id: string;
  product_id: string;
  unit_id: string;
  seq_number: number | null;
  status: string;
  tem_engraxamento?: boolean | null;
};

export type PreventiveUnit = { id: string; name: string; code: string; training_until?: string | null };

export type PreventiveRule = {
  id: string;
  key: string;
  nome: string;
  material: string | null;
  ideal_days: number;
  limite_days: number;
  aviso_days: number;
};

export type PreventiveCompletionMethod = "qr" | "qr_damaged" | "manual" | "link";

export type PreventiveEvent = {
  id: string;
  machine_id: string;
  rule_key: string;
  done_at: string;
  verified_by_qr?: boolean | null;
  photo_url?: string | null;
  completion_method?: PreventiveCompletionMethod | null;
  antecipada?: boolean | null;
  done_by?: string | null;
  notes?: string | null;
  station_label?: string | null;
};

/** Devolução ativa (care_maintenance_returns sem canceled_at). */
export type PreventiveReturnLite = {
  id: string;
  event_id: string;
  machine_id: string;
  rule_key: string;
  reason: string;
  photo_url?: string | null;
  created_by: string;
  created_at: string;
};

export type PreventiveRow = {
  machine: PreventiveMachine;
  unit: PreventiveUnit | undefined;
  product: PreventiveProduct | undefined;
  ruleKey: string;
  rule: PreventiveRule | undefined;
  status: PreventiveStatusKey;
  days: number | null;
  daysToPrazo: number | null;
  aviso: boolean;
  lastDoneAt: string | null;
  lastEventId: string | null;
  retorno: PreventiveReturnLite | null;
};


/** Derives the list of preventive rule keys applicable to a product. */
export function rulesForProduct(
  p: PreventiveProduct | undefined,
  m?: { tem_engraxamento?: boolean | null },
): string[] {
  if (!p) return [];
  const keys: string[] = [];
  if (p.sector === "musculacao") {
    if (p.load_type === "bateria" || p.load_type === "bateria_anilheiro") {
      keys.push("guias");
    } else if (p.load_type === "anilheiro" && p.tem_guias) {
      keys.push("guias");
    }
    // engraxamento é informação da MÁQUINA; null = não informado
    if (m?.tem_engraxamento === true) keys.push("engraxamento");
  }
  if (p.sector === "cardio" && p.cardio_tipo === "esteira") {
    keys.push("esteira_preventiva");
    keys.push("esteira_profunda");
  }
  return keys;
}


/** Diferença em DIAS DE CALENDÁRIO LOCAL — zera hora nas duas pontas. */
const daysBetween = (from: Date, to: Date) => {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
};

/** Parseia "YYYY-MM-DD" como DATA LOCAL (não UTC); ISO com hora vai pro Date normal. */
function parseMaybeDateOnly(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(s);
}

/** Latest done_at per (machine_id, rule_key). Events do not need to be pre-sorted. */
export function buildLastDoneMap(events: PreventiveEvent[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of events) {
    const k = `${e.machine_id}::${e.rule_key}`;
    const cur = map.get(k);
    if (!cur || new Date(e.done_at).getTime() > new Date(cur).getTime()) {
      map.set(k, e.done_at);
    }
  }
  return map;
}

/** Latest event per (machine_id, rule_key). */
export function buildLastEventMap(events: PreventiveEvent[]): Map<string, PreventiveEvent> {
  const map = new Map<string, PreventiveEvent>();
  for (const e of events) {
    const k = `${e.machine_id}::${e.rule_key}`;
    const cur = map.get(k);
    if (!cur || new Date(e.done_at).getTime() > new Date(cur.done_at).getTime()) {
      map.set(k, e);
    }
  }
  return map;
}

/**
 * Build all preventive rows for the given machines, restricted to the units passed in.
 * The caller is responsible for scoping `units` and `machines` to what the user may see.
 */
export function buildPreventiveRows(args: {
  units: PreventiveUnit[];
  machines: PreventiveMachine[];
  products: PreventiveProduct[];
  rules: PreventiveRule[];
  events: PreventiveEvent[];
  returns?: PreventiveReturnLite[];
  currentUnitId?: string | null;
  now?: Date;
}): PreventiveRow[] {
  const now = args.now ?? new Date();
  const productById = Object.fromEntries(args.products.map((p) => [p.id, p]));
  const unitById = Object.fromEntries(args.units.map((u) => [u.id, u]));
  const ruleByKey = Object.fromEntries(args.rules.map((r) => [r.key, r]));
  const lastEvent = buildLastEventMap(args.events);
  const returnByEventId = new Map<string, PreventiveReturnLite>();
  for (const r of args.returns ?? []) returnByEventId.set(r.event_id, r);
  const visibleUnitIds = new Set(args.units.map((u) => u.id));

  const rows: PreventiveRow[] = [];
  for (const m of args.machines) {
    if (!visibleUnitIds.has(m.unit_id)) continue;
    if (args.currentUnitId && m.unit_id !== args.currentUnitId) continue;
    const p = productById[m.product_id];
    const keys = rulesForProduct(p, m);
    for (const key of keys) {
      const rule = ruleByKey[key];
      const ev = lastEvent.get(`${m.id}::${key}`) ?? null;
      const lastAt = ev?.done_at ?? null;
      let status: PreventiveStatusKey;
      let days: number | null = null;
      let daysToPrazo: number | null = null;
      let aviso = false;
      if (!lastAt) {
        status = "a_fazer";
      } else {
        days = Math.max(0, daysBetween(new Date(lastAt), now));
        const ideal = rule?.ideal_days ?? 30;
        const limite = rule?.limite_days ?? ideal;
        const avisoDays = rule?.aviso_days ?? 0;
        daysToPrazo = ideal - days;
        if (days <= ideal) status = "em_dia";
        else if (days <= limite) status = "a_vencer";
        else status = "vencida";
        aviso = status === "em_dia" && days >= ideal - avisoDays;
      }
      // Unidade em carência de implantação: "vencida" é neutralizada.
      const u = unitById[m.unit_id];
      const trainingUntil = u?.training_until ? parseMaybeDateOnly(u.training_until) : null;
      const inCarencia = trainingUntil != null && trainingUntil.getTime() > now.getTime();
      if (inCarencia && status === "vencida") {
        status = "carencia";
      }
      // Devolução ativa na última conclusão: sobrepõe qualquer status.
      const retorno = ev ? (returnByEventId.get(ev.id) ?? null) : null;
      if (retorno) status = "refazer";
      rows.push({
        machine: m,
        unit: unitById[m.unit_id],
        product: p,
        ruleKey: key,
        rule,
        status,
        days,
        daysToPrazo,
        aviso,
        lastDoneAt: lastAt,
        lastEventId: ev?.id ?? null,
        retorno,
      });
    }
  }
  return rows;
}

export function countByStatus(rows: PreventiveRow[]): Record<PreventiveStatusKey, number> {
  const c: Record<PreventiveStatusKey, number> = {
    refazer: 0, em_dia: 0, a_vencer: 0, vencida: 0, a_fazer: 0, carencia: 0,
  };
  for (const r of rows) c[r.status] += 1;
  return c;
}


export function sortRowsForDisplay(rows: PreventiveRow[]): PreventiveRow[] {
  return [...rows].sort((a, b) => {
    const oa = PREVENTIVE_STATUS_META[a.status].order;
    const ob = PREVENTIVE_STATUS_META[b.status].order;
    if (oa !== ob) return oa - ob;
    if (a.status === "em_dia" && b.status === "em_dia") {
      const pa = a.daysToPrazo ?? Number.POSITIVE_INFINITY;
      const pb = b.daysToPrazo ?? Number.POSITIVE_INFINITY;
      if (pa !== pb) return pa - pb;
    }
    const da = a.days ?? -1;
    const db = b.days ?? -1;
    return db - da;
  });
}

/* -------- Rótulos + progresso reutilizáveis -------- */

/** "há X dias" / "nunca feita". */
export function preventiveDaysLabel(row: Pick<PreventiveRow, "days">): string {
  if (row.days == null) return "nunca feita";
  return `há ${row.days} dia${row.days === 1 ? "" : "s"}`;
}

/** "(X/limite)" — usa row.rule.limite_days; fallback '—' quando faltar. */
export function preventiveCycleLabel(
  row: Pick<PreventiveRow, "days" | "rule">,
): string {
  const d = row.days == null ? "—" : String(row.days);
  const lim = row.rule?.limite_days != null ? String(row.rule.limite_days) : "—";
  return `(${d}/${lim})`;
}

/** Rótulo pronto: "há X dias (X/limite)" ou "nunca feita (—/limite)". */
export function preventiveFullLabel(
  row: Pick<PreventiveRow, "days" | "rule">,
): string {
  return `${preventiveDaysLabel(row)} ${preventiveCycleLabel(row)}`;
}

/**
 * Percentual da barra: dias/limite * 100, cap em 100.
 * Quando `days == null` (a_fazer / nunca feita), retorna 100 para exibir barra cheia
 * (visualmente "estourado"); o caller pode usar `preventiveProgressIsUnknown` para
 * aplicar padrão tracejado.
 */
export function preventiveProgressPct(
  row: Pick<PreventiveRow, "days" | "rule">,
): number {
  if (row.days == null) return 100;
  const lim = row.rule?.limite_days;
  if (!lim || lim <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((row.days / lim) * 100)));
}

export function preventiveProgressIsUnknown(
  row: Pick<PreventiveRow, "days">,
): boolean {
  return row.days == null;
}

