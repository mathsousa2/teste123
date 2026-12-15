// Trava de mês fechado: nenhum lançamento pode entrar num mês já fechado.
// Reabrir o mês em Resumo é o único caminho — não existe parâmetro de força.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const MES_FECHADO_MSG =
  "Este mês está fechado. Reabra o mês em Resumo antes de editar.";

export async function assertMonthOpen(
  supabase: SupabaseClient<Database>,
  unitId: string,
  year: number,
  month: number,
): Promise<void> {
  const { data, error } = await supabase
    .from("resultado_congelado")
    .select("fechado")
    .eq("unit_id", unitId)
    .eq("ano", year)
    .eq("mes", month)
    .is("user_id", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.fechado) throw new Error(MES_FECHADO_MSG);
}
