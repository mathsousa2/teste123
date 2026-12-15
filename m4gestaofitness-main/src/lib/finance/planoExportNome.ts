/** Nome de arquivo dos exports do plano — igual no Excel e no PDF. */
export function nomeArquivoPlano(unidade: string, ext: "xlsx" | "pdf"): string {
  const slug = unidade
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "Unidade";
  const d = new Date();
  const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `M4_Plano_Amortizacao_${slug}_${data}.${ext}`;
}
