import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { paginarCare } from "@/lib/care/paginar";

export type CareUnitCount = { total: number; parada: number };
export type CareUnitCountsMap = Record<string, CareUnitCount>;

async function fetchCounts(unitIds: string[]): Promise<CareUnitCountsMap> {
  const obj: CareUnitCountsMap = {};
  for (const id of unitIds) obj[id] = { total: 0, parada: 0 };
  if (unitIds.length === 0) return obj;
  const data = await paginarCare<{ unit_id: string; status: string | null; approved_at: string | null }>(() =>
    (supabase as any)
      .from("care_machines")
      .select("unit_id, status, approved_at")
      .in("unit_id", unitIds),
  );
  for (const row of data) {
    if (row.approved_at == null) continue;
    const c = obj[row.unit_id];
    if (!c) continue;
    c.total += 1;
    if (row.status === "parado") c.parada += 1;
  }
  return obj;
}

export function useCareUnitCounts(unitIds: string[]) {
  const key = [...unitIds].sort().join(",");
  return useQuery({
    queryKey: ["care", "unit_counts", key],
    queryFn: () => fetchCounts(unitIds),
    staleTime: 60_000,
  });
}
