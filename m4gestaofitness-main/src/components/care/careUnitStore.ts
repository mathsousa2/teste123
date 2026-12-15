import { useSyncExternalStore } from "react";

const STORAGE_KEY = "m4care.unidade.atual";

type Persisted = {
  unitId: string | null;
  lastConcrete: string | null;
  chosenAt: string | null; // local "YYYY-MM-DD"
};

function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function load(): Persisted {
  if (typeof window === "undefined") return { unitId: null, lastConcrete: null, chosenAt: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unitId: null, lastConcrete: null, chosenAt: null };
    const p = JSON.parse(raw);
    return {
      unitId: (p && typeof p.unitId === "string") ? p.unitId : null,
      lastConcrete: (p && typeof p.lastConcrete === "string")
        ? p.lastConcrete
        : (p && typeof p.unitId === "string" ? p.unitId : null),
      chosenAt: (p && typeof p.chosenAt === "string") ? p.chosenAt : null,
    };
  } catch {
    return { unitId: null, lastConcrete: null, chosenAt: null };
  }
}

let _state: Persisted = load();
const listeners = new Set<() => void>();
function emit() { for (const l of listeners) l(); }
function save() {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(_state)); } catch { /* ignore */ }
}

// Legacy setter — updates unit but does NOT mark as an active daily choice.
export function setCareUnit(unitId: string | null) {
  _state = {
    unitId,
    lastConcrete: unitId ?? _state.lastConcrete,
    chosenAt: _state.chosenAt,
  };
  save();
  emit();
}

// Active choice from the gate: unit (or null = Rede todas). Marks today as chosen.
export function pickCareUnit(unitId: string | null) {
  _state = {
    unitId,
    lastConcrete: unitId ?? _state.lastConcrete,
    chosenAt: todayStr(),
  };
  save();
  emit();
}

// Force the gate to reappear (keeps lastConcrete).
export function reopenCareUnitSelector() {
  _state = { ...(_state), chosenAt: null };
  save();
  emit();
}

export function getCareUnitState(): Persisted {
  return _state;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useCareUnitState(): Persisted {
  return useSyncExternalStore(subscribe, () => _state, () => _state);
}

// Derived global-unit hook used across Care tabs.
export type CareUnitIdentityLite = {
  isAdminOrGG: boolean;
  myUnitIds: string[];
  viewAsUnitId: string | null;
};
export type CareUnitLite = { id: string; name: string; code: string };

export function useCareGlobalUnit(identity: CareUnitIdentityLite, units: CareUnitLite[], loading = false) {
  const state = useCareUnitState();
  const safeUnits = Array.isArray(units) ? units.filter((u) => u && typeof u.id === "string") : [];
  const allowed = identity.isAdminOrGG
    ? safeUnits
    : safeUnits.filter((u) => identity.myUnitIds.includes(u.id));
  const forced = identity.viewAsUnitId;
  const isMulti = identity.isAdminOrGG;
  const canPickAll = isMulti && !forced;

  const savedIsValid = state.unitId != null && allowed.some((u) => u.id === state.unitId);
  // Só considera "salvo é inválido" quando a identidade Care terminou de carregar —
  // caso contrário unitsQ hidratado do cache chega antes de rolesQ e myUnitIds=[] apagaria a escolha.
  const savedIsStale = !loading && state.unitId != null && safeUnits.length > 0 && !savedIsValid;
  const today = todayStr();
  const chosenToday = state.chosenAt === today;

  let currentUnitId: string | null;
  if (forced) currentUnitId = forced;
  else if (isMulti) currentUnitId = savedIsValid ? state.unitId : null;
  else if (allowed.length === 1) currentUnitId = allowed[0].id;
  else if (allowed.length > 1) {
    currentUnitId = savedIsValid ? state.unitId : allowed[0].id;
  } else currentUnitId = null;

  if (savedIsStale && !forced) {
    if (typeof queueMicrotask === "function") queueMicrotask(() => {
      const cur = getCareUnitState();
      if (cur.unitId != null && !allowed.some((u) => u.id === cur.unitId)) setCareUnit(null);
    });
  }

  const lastConcreteValid = state.lastConcrete && allowed.some((u) => u.id === state.lastConcrete)
    ? state.lastConcrete
    : null;
  const concreteUnitId =
    currentUnitId
    ?? lastConcreteValid
    ?? allowed[0]?.id
    ?? "";

  const setUnit = (id: string | null) => {
    if (forced) return;
    if (id != null && !allowed.some((u) => u.id === id)) return;
    setCareUnit(id);
  };
  const pickUnit = (id: string | null) => {
    if (forced) return;
    if (id != null && !allowed.some((u) => u.id === id)) return;
    pickCareUnit(id);
  };
  const reopen = () => {
    if (forced) return;
    reopenCareUnitSelector();
  };
  const locked = !!forced || (!isMulti && allowed.length <= 1);

  // Needs selection? Enquanto identidade carrega, NUNCA pede — evita reabrir o gate no meio do dia.
  let needsSelection = false;
  if (loading) needsSelection = false;
  else if (forced) needsSelection = false;
  else if (isMulti) needsSelection = !chosenToday;
  else if (allowed.length >= 2) needsSelection = !chosenToday || !savedIsValid;
  else needsSelection = false;

  return {
    currentUnitId,
    concreteUnitId,
    allowed,
    canPickAll,
    setUnit,
    pickUnit,
    reopen,
    locked,
    forced: !!forced,
    needsSelection,
  };
}
