import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";

export type UnitId = string | "ALL";

const UNIT_KEY = "m4:selected_unit";

interface PeriodState {
  unit: UnitId;
  setUnit: (u: UnitId) => void;
  year: number;
  setYear: (y: number) => void;
  month: number;
  setMonth: (m: number) => void;
}

const Ctx = createContext<PeriodState | null>(null);

function readStoredUnit(): UnitId {
  if (typeof window === "undefined") return "ALL";
  try {
    const v = window.sessionStorage.getItem(UNIT_KEY);
    if (v) return v as UnitId;
  } catch {
    // ignore
  }
  return "ALL";
}

export function PeriodProvider({ children }: { children: ReactNode }) {
  const now = new Date();
  const [unit, setUnitState] = useState<UnitId>(() => readStoredUnit());
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth());

  const setUnit = (u: UnitId) => {
    setUnitState(u);
    if (typeof window !== "undefined") {
      try { window.sessionStorage.setItem(UNIT_KEY, String(u)); } catch { /* ignore */ }
    }
  };

  // Um link pode pedir um período específico: `?unit=…&year=…&month=…` (month
  // é 0-indexado). É por aqui que "Ver em Lançamentos (Junho/2026)" do Orion e
  // o "Abrir Lançamentos" do EVO abrem exatamente o mês de que falam, em vez de
  // cair no último período que a pessoa tinha selecionado.
  const searchStr = useRouterState({ select: (s) => s.location.searchStr ?? "" });
  useEffect(() => {
    if (!searchStr) return;
    const p = new URLSearchParams(searchStr);
    const u = p.get("unit");
    if (u) setUnit(u as UnitId);
    const yRaw = p.get("year");
    if (yRaw !== null) {
      const y = Number(yRaw);
      if (Number.isInteger(y) && y > 1900) setYear(y);
    }
    const mRaw = p.get("month");
    if (mRaw !== null) {
      const m = Number(mRaw);
      if (Number.isInteger(m) && m >= 0 && m <= 11) setMonth(m);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchStr]);


  return (
    <Ctx.Provider value={{ unit, setUnit, year, setYear, month, setMonth }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePeriod(): PeriodState {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePeriod must be used within PeriodProvider");
  return v;
}

export const SELECTED_UNIT_STORAGE_KEY = UNIT_KEY;
export const VIEWER_UNIT_PICKED_KEY = "m4:unit_selected";
