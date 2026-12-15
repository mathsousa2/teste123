export type CadeiaVivaContrato = { id: string };

type QueryComCadeiaViva = {
  neq: (column: string, value: string) => QueryComCadeiaViva;
  order: (column: string, options: { ascending: boolean }) => QueryComCadeiaViva;
};

export function ordenarCadeiasVivas<T extends QueryComCadeiaViva>(query: T): T {
  return query
    .neq("status", "arquivado")
    .order("created_at", { ascending: true }) as T;
}

export async function buscarCadeiaVivaPorExtra(
  supabase: unknown,
  extraId: string,
): Promise<CadeiaVivaContrato | null> {
  const client = supabase as {
    from: (table: "legal_contratos") => {
      select: (columns: string) => QueryComCadeiaViva & {
        eq: (column: string, value: string) => QueryComCadeiaViva & {
          limit: (count: number) => {
            maybeSingle: () => PromiseLike<{ data: CadeiaVivaContrato | null; error: { message: string } | null }>;
          };
        };
      };
    };
  };
  const { data, error } = await ordenarCadeiasVivas(
    client
      .from("legal_contratos")
      .select("id")
      .eq("extra_id", extraId),
  )
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export type CadeiaDoExtra = { id: string; extra_id: string | null; status: string };

/**
 * Uma cadeia por cadastro para exibição: a viva mais antiga; se o cadastro não
 * tem nenhuma viva, a arquivada mais recente. Envio continua indo só para viva.
 */
export function escolherCadeiaPorExtra<T extends CadeiaDoExtra>(
  vivas: T[],
  arquivadas: T[],
): T[] {
  const escolhidas = new Map<string, T>();
  for (const c of [...vivas, ...arquivadas]) {
    const extra = c.extra_id;
    if (!extra || escolhidas.has(extra)) continue;
    escolhidas.set(extra, c);
  }
  return [...escolhidas.values()];
}
