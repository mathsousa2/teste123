// Leitura da trava de fechamento (`resultado_congelado`) para uso em CÁLCULO,
// não só em bloqueio de edição. Um mês só conta como fechado quando existe a
// linha da UNIDADE (user_id null) com `fechado = true`.
// No consolidado ("todas as unidades"), o mês só é fechado quando TODAS as
// unidades com linha estão fechadas — basta uma aberta para o mês não valer.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { chaveMes } from "./baseFechada";

export async function fetchMesesFechados(
  supabase: SupabaseClient<Database>,
  unitId: string | null,
  anos: number[],
): Promise<string[]> {
  if (!anos.length) return [];
  let q = supabase
    .from("resultado_congelado")
    .select("unit_id, ano, mes, fechado")
    .in("ano", anos)
    .is("user_id", null);
  if (unitId) q = q.eq("unit_id", unitId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = data ?? [];

  if (unitId) {
    return rows.filter((r) => r.fechado).map((r) => chaveMes(r.ano, r.mes));
  }

  // Consolidado: agrupa por mês e exige que nenhuma unidade esteja aberta.
  const porMes = new Map<string, { total: number; fechados: number }>();
  for (const r of rows) {
    const k = chaveMes(r.ano, r.mes);
    const acc = porMes.get(k) ?? { total: 0, fechados: 0 };
    acc.total += 1;
    if (r.fechado) acc.fechados += 1;
    porMes.set(k, acc);
  }
  return [...porMes.entries()]
    .filter(([, v]) => v.total > 0 && v.total === v.fechados)
    .map(([k]) => k);
}
