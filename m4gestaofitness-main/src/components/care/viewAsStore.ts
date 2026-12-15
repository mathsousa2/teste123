import { useSyncExternalStore } from "react";
import type { CareRole } from "@/components/care/useCareIdentity";

export type CareViewAsState = { role: CareRole | null; unitId: string | null };

let _state: CareViewAsState = { role: null, unitId: null };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function setCareViewAs(next: CareViewAsState) {
  _state = next;
  emit();
}

export function clearCareViewAs() {
  _state = { role: null, unitId: null };
  emit();
}

export function getCareViewAs(): CareViewAsState {
  return _state;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
function getSnapshot() {
  return _state;
}
function getServerSnapshot() {
  return _state;
}

export function useCareViewAsState(): CareViewAsState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
