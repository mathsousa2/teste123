import { supabase } from "@/integrations/supabase/client";

/**
 * Lê uma tabela em blocos de 1.000 linhas via `.range()`, repetindo enquanto a
 * página vier cheia. O PostgREST corta a resposta em 1.000 linhas sem erro.
 * A ordenação, colunas e formato da consulta original são preservados.
 */
export async function paginarCare<T>(
  construir: () => ReturnType<typeof supabase.from>,
): Promise<T[]> {
  const out: T[] = [];
  const PAGE = 1000;
  let de = 0;
  for (;;) {
    const { data, error } = await (construir() as any).range(de, de + PAGE - 1);
    if (error) throw new Error(error.message);
    const linhas = (data ?? []) as T[];
    out.push(...linhas);
    if (linhas.length < PAGE) break;
    de += PAGE;
  }
  return out;
}
