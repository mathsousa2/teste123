// Regra única de gravação da coluna `meta` dos cadastros (extras).
//
// O cadastro guarda em `meta` coisas que nenhum formulário edita — a ficha
// inteira de um financiamento (banco, nro_contrato, taxa_am, saldo_devedor…),
// o rastro de uma reclassificação, a carência de um FGI. Gravar a coluna por
// cima apagava 176 campos de 10 cadastros num clique em salvar.
//
// Por isso cada formulário declara de quais chaves ele é dono: só essas podem
// ser substituídas ou removidas; todo o resto passa intacto.

export const META_CADASTRO = [
  "paid_by_unit_id",
  "refYear",
  "refMonth",
  "steps",
  // 🔴 Tem de estar aqui, senão DESMARCAR «parcelas com valores diferentes»
  // não apaga nada: a chave sobrevive no banco e `effectiveMonthlyValue`
  // continua honrando uma faixa que a tela já não mostra.
  "faixas",
  "reajuste",
  "vencimento",
] as const;

export const META_IPTU = ["modo", "ano", "identificacao", "dueDay", "dueDate", "nl", "totalValue"] as const;

export const META_AVULSA = ["dueDay", "mode", "totalValue", "startInstallment"] as const;

function objetoSimples(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Mescla o `meta` que já está no banco com o que o formulário mandou.
 *
 * - `atual` que não seja objeto simples vira `{}` (nunca lança).
 * - copia `atual` menos as chaves do formulário;
 * - escreve `enviado` por cima.
 *
 * `chavesDoFormulario` ausente ou vazio não apaga nada: quem não declarou de
 * que é dono só pode acrescentar.
 */
export function mesclarMeta(
  atual: unknown,
  enviado: Record<string, unknown> | undefined,
  chavesDoFormulario: readonly string[] | undefined,
): Record<string, unknown> {
  const base = objetoSimples(atual) ? atual : {};
  const donas = new Set(chavesDoFormulario ?? []);
  const saida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(base)) {
    if (donas.has(k)) continue;
    saida[k] = v;
  }
  if (objetoSimples(enviado)) {
    for (const [k, v] of Object.entries(enviado)) saida[k] = v;
  }
  return saida;
}
