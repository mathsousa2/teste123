/**
 * Guarda o documento que originou a importação no bucket privado `financiamentos`.
 *
 * Duas regras que não mudam:
 *  - o caminho começa pela UNIDADE: é o que as regras do bucket usam para
 *    decidir quem pode enviar e quem pode abrir (admin, ou gestor daquela unidade);
 *  - guardar é desejável, não obrigatório: falha vira aviso e a importação segue.
 */
export function caminhoPdfContrato(
  unitId: string,
  nroContrato: string | null,
  dataEmissao: string | null,
): string {
  const contrato = (nroContrato ?? "contrato").replace(/\W/g, "") || "contrato";
  const emissao = (dataEmissao ?? new Date().toISOString()).slice(0, 10);
  return `${unitId}/${contrato}/${emissao}.pdf`;
}

interface StorageLike {
  storage: {
    from(bucket: string): {
      upload(
        path: string,
        file: unknown,
        opts?: Record<string, unknown>,
      ): Promise<{ error: { message: string } | null }>;
    };
  };
}

export interface ResultadoGuardaPdf {
  pdfUrl: string | null;
  aviso: string | null;
}

export async function guardarPdfContrato(
  sb: StorageLike,
  file: unknown,
  unitId: string,
  nroContrato: string | null,
  dataEmissao: string | null,
): Promise<ResultadoGuardaPdf> {
  const path = caminhoPdfContrato(unitId, nroContrato, dataEmissao);
  try {
    const { error } = await sb.storage
      .from("financiamentos")
      .upload(path, file, { contentType: "application/pdf", upsert: true });
    if (error) return { pdfUrl: null, aviso: `Importação concluída, mas o PDF não foi guardado: ${error.message}` };
    return { pdfUrl: path, aviso: null };
  } catch (e) {
    return {
      pdfUrl: null,
      aviso: `Importação concluída, mas o PDF não foi guardado: ${(e as Error).message}`,
    };
  }
}
