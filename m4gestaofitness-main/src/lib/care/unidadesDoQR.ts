import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BASE_QR } from "@/lib/care/machineCode";

/** A unidade oficial vista pelo QR: endereço (/marca/unidade; marca_id da 0262, senão o cliente), sigla, ficha do Zelo e o código curto da etiqueta. */
export type UnidadeDoQR = { id: string; empresa_id: string; marca_id: string | null; slug: string | null; sigla: string | null; care_unit_id: string | null; codigo_qr: string | null };

/** Chave «care/m»: guardada no aparelho (offline), como o resto da página do QR. */
export const CHAVE_UNIDADES_DO_QR = ["care", "m", "m4-unidades"] as const;

/** Unidades que a pessoa enxerga (RLS: só as do próprio cliente). */
export async function lerUnidadesDoQR(): Promise<UnidadeDoQR[]> {
  const { data, error } = await (supabase as any).from("m4_unidades").select("id, empresa_id, marca_id, slug, sigla, care_unit_id, codigo_qr");
  if (error) throw new Error(error.message);
  return (data ?? []) as UnidadeDoQR[];
}

export function useUnidadesDoQR(online = true) {
  return useQuery({ queryKey: CHAVE_UNIDADES_DO_QR, queryFn: lerUnidadesDoQR, staleTime: 5 * 60_000, retry: online ? 1 : false });
}

/**
 * O que vai no QR da etiqueta (decisão de 13/12/2026, opção B): `https://m4gestaofitness.com.br/i/8F977E/30`.
 * 43 letras = os mesmos 33 módulos da etiqueta oficial; a página /i/ leva ao endereço da peça no inventário.
 */
export function urlQrCurto(codigoQr: string, numero: number): string {
  return `${BASE_QR}/i/${codigoQr}/${numero}`;
}
