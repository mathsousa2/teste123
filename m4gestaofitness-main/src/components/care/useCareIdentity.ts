import { getLocalUser } from "@/lib/care/localUser";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/components/app/useMyProfile";
import { useCareViewAsState } from "@/components/care/viewAsStore";

export type CareRole = "gerente_geral" | "gerente_unidade" | "lider" | "tecnico" | "professor" | "estagiario";

export const CARE_ROLE_LABEL: Record<CareRole, string> = {
  gerente_geral: "Gerente geral",
  gerente_unidade: "Gerente de unidade",
  lider: "Líder",
  tecnico: "Técnico",
  professor: "Professor",
  estagiario: "Estagiário",
};

export const CARE_ROLE_SUMMARY: Record<CareRole, string> = {
  gerente_geral:
    "Acesso completo às unidades: máquinas, mapas, ocorrências, histórico e autorização de convites de líderes.",
  gerente_unidade:
    "Gerencia as máquinas e ocorrências das unidades vinculadas: posiciona no mapa, aprova interdições, conclui ocorrências.",
  lider:
    "Coordena o dia a dia da(s) unidade(s): posiciona máquinas no mapa, aprova interdições e resolve ocorrências. Convites que criar ficam aguardando autorização.",
  tecnico:
    "Opera manutenções nas unidades vinculadas: reporta e acompanha ocorrências das máquinas.",
  professor:
    "Consulta o mapa e reporta problemas nas máquinas da(s) unidade(s) vinculadas.",
  estagiario:
    "Consulta o mapa e reporta problemas nas máquinas da(s) unidade(s) vinculadas.",
};

export type CareRoleRow = { id: string; role: CareRole; unit_id: string | null };

export function useCareIdentity() {
  const profile = useMyProfile();
  const realIsAppAdmin = profile.data?.role === "admin";

  const rolesQ = useQuery<CareRoleRow[]>({
    queryKey: ["care", "my_roles"],
    queryFn: async () => {
      const { data: user } = await getLocalUser();
      const uid = user.user?.id;
      if (!uid) return [];
      const { data, error } = await (supabase as any)
        .from("care_user_roles")
        .select("id, role, unit_id")
        .eq("user_id", uid);
      if (error) throw new Error(error.message);
      return data as CareRoleRow[];
    },
    staleTime: 60_000,
  });

  const unitsQ = useQuery<{ id: string }[]>({
    queryKey: ["care", "units-ids-for-viewas"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_units").select("id");
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string }[];
    },
    staleTime: 60_000,
    enabled: realIsAppAdmin,
  });

  const viewAs = useCareViewAsState();
  const viewAsActive = !!viewAs.role && realIsAppAdmin;

  // ============= REAL identity =============
  const realRoles = rolesQ.data ?? [];

  // ============= EFFECTIVE identity (após override "Ver como") =============
  let roles: CareRoleRow[] = realRoles;
  let isAppAdmin = realIsAppAdmin;
  if (viewAsActive && viewAs.role) {
    isAppAdmin = false;
    if (viewAs.role === "gerente_geral") {
      // GG cobre todas as unidades (sem escopo)
      roles = [{ id: "viewas-gg", role: "gerente_geral", unit_id: null }];
    } else if (viewAs.unitId) {
      roles = [{ id: "viewas-" + viewAs.role, role: viewAs.role, unit_id: viewAs.unitId }];
    } else {
      // sem unidade escolhida: aplica em todas as unidades conhecidas
      const uids = (unitsQ.data ?? []).map((u) => u.id);
      roles = uids.length > 0
        ? uids.map((uid) => ({ id: "viewas-" + viewAs.role + "-" + uid, role: viewAs.role!, unit_id: uid }))
        : [{ id: "viewas-" + viewAs.role, role: viewAs.role, unit_id: null }];
    }
  }

  const has = (r: CareRole) => roles.some((x) => x.role === r);
  const hasInUnit = (r: CareRole, unitId: string) =>
    roles.some((x) => x.role === r && x.unit_id === unitId);
  const unitsWith = (r: CareRole) =>
    roles.filter((x) => x.role === r && x.unit_id).map((x) => x.unit_id as string);

  const isGerenteGeral = has("gerente_geral");
  const isAdminOrGG = isAppAdmin || isGerenteGeral;

  const canSeeCatalog = isAppAdmin;
  const canEditCatalog = isAppAdmin;
  const canAddMachines = isAdminOrGG || has("gerente_unidade") || has("lider");

  const canAccessUnit = (unitId: string) =>
    isAdminOrGG || roles.some((x) => x.unit_id === unitId);
  const canManageUnit = (unitId: string) =>
    isAdminOrGG ||
    hasInUnit("gerente_unidade", unitId) ||
    hasInUnit("lider", unitId);
  const isGestaoUnit = (unitId: string) =>
    isAdminOrGG || hasInUnit("gerente_unidade", unitId);
  const isLiderOnly = (unitId: string) =>
    !isGestaoUnit(unitId) && hasInUnit("lider", unitId);
  const canSeeHistory = canManageUnit;
  const canManageOccurrence = (unitId: string) =>
    canManageUnit(unitId) || hasInUnit("tecnico", unitId);
  const canReport = canAccessUnit;

  const homeRole: "admin_gg" | "manager_unit" | "tecnico" | "professor" | "none" =
    isAdminOrGG
      ? "admin_gg"
      : has("gerente_unidade") || has("lider")
      ? "manager_unit"
      : has("tecnico")
      ? "tecnico"
      : has("professor") || has("estagiario")
      ? "professor"
      : "none";

  const myUnitIds = Array.from(new Set(roles.map((r) => r.unit_id).filter(Boolean) as string[]));

  const canCreateInvites =
    isAdminOrGG ||
    has("gerente_unidade") ||
    has("lider");

  const allowedTargetRoles: CareRole[] = isAppAdmin
    ? ["gerente_geral", "gerente_unidade", "lider", "tecnico", "professor", "estagiario"]
    : isGerenteGeral
    ? ["gerente_unidade", "lider", "tecnico", "professor", "estagiario"]
    : has("gerente_unidade")
    ? ["lider", "tecnico", "professor", "estagiario"]
    : has("lider")
    ? ["tecnico", "professor", "estagiario"]
    : [];

  const invitableUnits = isAdminOrGG
    ? "all"
    : Array.from(new Set([...unitsWith("gerente_unidade"), ...unitsWith("lider")]));

  return {
    loading: rolesQ.isLoading || profile.isLoading,
    isAppAdmin,
    isGerenteGeral,
    isAdminOrGG,
    roles,
    myUnitIds,
    homeRole,
    canSeeCatalog,
    canEditCatalog,
    canAddMachines,
    canAccessUnit,
    canManageUnit,
    isGestaoUnit,
    isLiderOnly,
    canSeeHistory,
    canManageOccurrence,
    canReport,
    canCreateInvites,
    allowedTargetRoles,
    invitableUnits, // "all" | string[]
    liderNeedsAuth: !isAdminOrGG && !has("gerente_unidade") && has("lider"),
    // ============= Ver como (somente-leitura visual) =============
    viewAsActive,
    viewAsRole: viewAsActive ? (viewAs.role as CareRole) : null,
    viewAsUnitId: viewAsActive ? viewAs.unitId : null,
    realIsAppAdmin,
    readOnly: viewAsActive,
  };
}
