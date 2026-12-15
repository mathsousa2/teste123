/**
 * Anexo OPCIONAL dos documentos e foto da pessoa (D-73, D-76, migration 0295). O obrigatório é o dado;
 * o arquivo é um extra. Regras puras aqui; o envio está em `anexos.functions.ts`.
 */
export type TipoAnexo = "foto" | "rg_cpf" | "pis" | "ctps" | "aso_admissional" | "cref" | "comprovante_residencia";
export const TIPOS_ANEXO: TipoAnexo[] = ["foto", "rg_cpf", "pis", "ctps", "aso_admissional", "cref", "comprovante_residencia"];
export const LIMITE_ANEXO = 5 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Extensão aceita para o tipo de arquivo, ou null. */
export function extensaoDoArquivo(mime: string): string | null {
  return EXT[mime] ?? null;
}

/** O que está errado com o arquivo, ou null. A foto da pessoa só pode ser imagem. */
export function erroDoAnexo(tipo: TipoAnexo, arq: { type: string; size: number }): string | null {
  if (!extensaoDoArquivo(arq.type)) return "Envie uma foto (JPG, PNG, WEBP) ou um PDF.";
  if (tipo === "foto" && arq.type === "application/pdf") return "A foto da pessoa precisa ser uma imagem.";
  if (arq.size > LIMITE_ANEXO) return "O arquivo passa de 5 MB.";
  return null;
}
