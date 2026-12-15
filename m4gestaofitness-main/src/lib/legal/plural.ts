// A concordância de número, em um lugar só. Sem NENHUM import: este arquivo é
// folha do grafo de propósito, porque `comparacao.ts` precisa dele e quase todo
// o resto do M4 Legal importa `comparacao.ts` — um import aqui fecharia ciclo.

/**
 * A palavra que concorda com `n`. Em português só o UM é singular: zero é
 * plural («0 documentos»), e é por isso que a regra não é `n > 1`.
 *
 * ⚠️ É exatamente a mesma regra dos ~40 ternários `=== 1 ? … : …` que já
 * existem no repositório. Não é uma convenção nova — é a que já está lá,
 * agora com um nome e um teste.
 */
export function plural(n: number, um: string, muitos: string): string {
  return n === 1 ? um : muitos;
}

/**
 * `1 documento` · `2 documentos` · `0 documentos` — o número junto da palavra.
 *
 * Existe separado de `plural` porque em dois lugares o número está dentro de um
 * `<span className="font-mono">` e a palavra fica fora dele: lá só a palavra
 * pode vir daqui.
 */
export function contar(n: number, um: string, muitos: string): string {
  return `${n} ${plural(n, um, muitos)}`;
}
