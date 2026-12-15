/**
 * Contagem de páginas lidas por documento. Lê a view `legal_paginas_contagem`
 * (uma linha por documento) — consulta comum, sem depender da agregação do
 * PostgREST e sem risco do teto de 1000 linhas.
 */
export async function contarPaginasPorDocumento(
  supabase: unknown,
  documentoIds: string[],
): Promise<Record<string, number>> {
  if (!documentoIds.length) return {};
  const client = supabase as {
    from: (table: "legal_paginas_contagem") => {
      select: (columns: string) => {
        in: (column: string, values: string[]) => PromiseLike<{
          data: Array<{ documento_id: string; paginas: number | string | null }> | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
  const { data, error } = await client
    .from("legal_paginas_contagem")
    .select("documento_id,paginas")
    .in("documento_id", documentoIds);
  if (error) throw new Error(error.message);

  return (data ?? []).reduce<Record<string, number>>((acc, row) => {
    const n = typeof row.paginas === "string" ? Number(row.paginas) : row.paginas;
    acc[row.documento_id] = Number.isFinite(n) ? Number(n) : 0;
    return acc;
  }, {});
}

export function somarPaginasPorContrato(
  docs: Array<{ id: string; contrato_id: string }>,
  paginasPorDocumento: Record<string, number>,
): Record<string, number> {
  return docs.reduce<Record<string, number>>((acc, doc) => {
    acc[doc.contrato_id] = (acc[doc.contrato_id] ?? 0) + (paginasPorDocumento[doc.id] ?? 0);
    return acc;
  }, {});
}

/**
 * Total de páginas declarado pelo leitor: `null` enquanto algum documento da
 * cadeia ainda não sabe quantas páginas tem.
 */
export function totalPaginasDoContrato(
  docs: Array<{ paginas: number | null }>,
): number | null {
  if (!docs.length) return null;
  if (docs.some((d) => d.paginas == null)) return null;
  return docs.reduce((a, d) => a + (d.paginas ?? 0), 0);
}
