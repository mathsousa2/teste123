import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { useMyProfile } from "@/components/app/useMyProfile";
import {
  useCareViewAsState,
  setCareViewAs,
  clearCareViewAs,
} from "@/components/care/viewAsStore";
import { CARE_ROLE_LABEL, type CareRole } from "@/components/care/useCareIdentity";

type Unit = { id: string; name: string; code: string };

const UNIT_SCOPED: CareRole[] = ["gerente_unidade", "lider", "tecnico", "professor", "estagiario"];

export function CareViewAsSelector() {
  const profile = useMyProfile();
  const isAdmin = profile.data?.role === "admin";
  const viewAs = useCareViewAsState();

  const unitsQ = useQuery<Unit[]>({
    queryKey: ["care", "units-lite-viewas"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_units").select("id, name, code").order("name");
      if (error) throw new Error(error.message);
      return (data ?? []) as Unit[];
    },
    staleTime: 60_000,
  });

  if (!isAdmin) return null;

  const currentRole: string = viewAs.role ?? "self";
  const needsUnit = viewAs.role != null && UNIT_SCOPED.includes(viewAs.role);
  const units = unitsQ.data ?? [];

  return (
    <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-foreground">
      <Eye className="size-3.5 text-warning" />
      <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground hidden sm:inline">
        Ver como
      </span>
      <select
        value={currentRole}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "self") {
            clearCareViewAs();
          } else {
            const role = v as CareRole;
            const nextUnit = UNIT_SCOPED.includes(role)
              ? (viewAs.unitId ?? (units[0]?.id ?? null))
              : null;
            setCareViewAs({ role, unitId: nextUnit });
          }
        }}
        className="h-7 rounded-md bg-transparent text-foreground text-xs px-1.5 outline-none focus:ring-1 focus:ring-ring/60"
        title="Simular a UI como se você fosse este papel (somente leitura)"
      >
        <option value="self" className="bg-popover text-popover-foreground">Eu (Admin)</option>
        <option value="gerente_geral" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.gerente_geral}</option>
        <option value="gerente_unidade" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.gerente_unidade}</option>
        <option value="lider" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.lider}</option>
        <option value="tecnico" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.tecnico}</option>
        <option value="professor" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.professor}</option>
        <option value="estagiario" className="bg-popover text-popover-foreground">{CARE_ROLE_LABEL.estagiario}</option>
      </select>
      {needsUnit && (
        <select
          value={viewAs.unitId ?? ""}
          onChange={(e) => {
            const uid = e.target.value || null;
            if (viewAs.role) setCareViewAs({ role: viewAs.role, unitId: uid });
          }}
          className="h-7 rounded-md bg-transparent text-foreground text-xs px-1.5 outline-none focus:ring-1 focus:ring-ring/60 max-w-[140px]"
          title="Unidade simulada"
        >
          <option value="" className="bg-popover text-popover-foreground">— unidade —</option>
          {units.map((u) => (
            <option key={u.id} value={u.id} className="bg-popover text-popover-foreground">
              {u.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

// Inline variant for embedding inside a light-theme dropdown menu.
export function CareViewAsInline() {
  const profile = useMyProfile();
  const isAdmin = profile.data?.role === "admin";
  const viewAs = useCareViewAsState();

  const unitsQ = useQuery<Unit[]>({
    queryKey: ["care", "units-lite-viewas"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_units").select("id, name, code").order("name");
      if (error) throw new Error(error.message);
      return (data ?? []) as Unit[];
    },
    staleTime: 60_000,
  });

  if (!isAdmin) return null;
  const currentRole: string = viewAs.role ?? "self";
  const needsUnit = viewAs.role != null && UNIT_SCOPED.includes(viewAs.role);
  const units = unitsQ.data ?? [];

  const roles: Array<{ v: string; label: string }> = [
    { v: "self", label: "Eu (Admin)" },
    { v: "gerente_geral", label: CARE_ROLE_LABEL.gerente_geral },
    { v: "gerente_unidade", label: CARE_ROLE_LABEL.gerente_unidade },
    { v: "lider", label: CARE_ROLE_LABEL.lider },
    { v: "tecnico", label: CARE_ROLE_LABEL.tecnico },
    { v: "professor", label: CARE_ROLE_LABEL.professor },
    { v: "estagiario", label: CARE_ROLE_LABEL.estagiario },
  ];

  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="relative flex w-full cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
      >
        <Eye className="size-4 mr-2 text-muted-foreground" />
        <span className="flex-1 text-left">Ver como</span>
        <Chevron className="size-4 text-muted-foreground" />
      </button>
      {open && (
        <div className="px-2 py-1.5 space-y-2">
          <div className="flex flex-wrap gap-1">
            {roles.map((r) => {
              const active = currentRole === r.v;
              return (
                <button
                  key={r.v}
                  type="button"
                  onClick={() => {
                    if (r.v === "self") { clearCareViewAs(); return; }
                    const role = r.v as CareRole;
                    const nextUnit = UNIT_SCOPED.includes(role)
                      ? (viewAs.unitId ?? (units[0]?.id ?? null))
                      : null;
                    setCareViewAs({ role, unitId: nextUnit });
                  }}
                  className={
                    "text-[11px] rounded-full px-2 py-0.5 border transition " +
                    (active
                      ? "bg-warning/15 border-warning/60 text-warning font-semibold"
                      : "bg-muted/40 border-border hover:bg-muted")
                  }
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          {needsUnit && (
            <div>
              <select
                value={viewAs.unitId ?? ""}
                onChange={(e) => {
                  const uid = e.target.value || null;
                  if (viewAs.role) setCareViewAs({ role: viewAs.role, unitId: uid });
                }}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">— unidade —</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function CareViewAsBanner({ units }: { units: Unit[] }) {
  const viewAs = useCareViewAsState();
  const profile = useMyProfile();
  const isAdmin = profile.data?.role === "admin";
  if (!isAdmin || !viewAs.role) return null;
  const unit = viewAs.unitId ? units.find((u) => u.id === viewAs.unitId) : null;
  return (
    <div className="w-full bg-warning/15 border-b border-warning/50 text-foreground">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="size-4 text-warning shrink-0" />
          <div className="text-xs sm:text-sm min-w-0 truncate">
            <span className="font-semibold">Vendo como {CARE_ROLE_LABEL[viewAs.role]}</span>
            {unit && <span className="text-warning/80"> · {unit.name}</span>}
            <span className="text-warning/70"> — somente leitura</span>
          </div>
        </div>
        <button
          onClick={() => clearCareViewAs()}
          className="inline-flex items-center gap-1.5 rounded-md border border-warning/50 bg-warning/20 hover:bg-warning/30 px-2.5 py-1 text-xs text-foreground font-medium"
          title="Voltar ao modo Admin"
        >
          <EyeOff className="size-3.5" />
          Sair do modo Ver como
        </button>
      </div>
    </div>
  );
}
