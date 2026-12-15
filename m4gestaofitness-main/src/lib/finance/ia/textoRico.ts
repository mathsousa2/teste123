/**
 * O balão do chat é texto puro: qualquer marcação que sobre aparece crua na
 * tela (o famoso `**Quitar mais rápido**`). Aqui o texto é quebrado em partes
 * com/sem negrito e TODO resto de marcação é removido — vale para texto fixo,
 * leitura, ressalvas e para o que o modelo escrever.
 */
export interface ParteDeTexto {
  texto: string;
  negrito: boolean;
}

/** Tira marcação solta que não vira negrito (itálico, título, crase, citação). */
export function semMarcacao(texto: string): string {
  return texto
    .replace(/`+/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/\*+/g, "")
    .replace(/(^|\s)_(?=\S)|(?<=\S)_(?=\s|$)/g, "$1")
    .replace(/[ \t]{2,}/g, " ");
}

export function partesDeTexto(texto: string): ParteDeTexto[] {
  const partes: ParteDeTexto[] = [];
  for (const bruto of texto.split(/(\*\*[^*]+\*\*)/g)) {
    if (!bruto) continue;
    const negrito = bruto.startsWith("**") && bruto.endsWith("**") && bruto.length > 4;
    const limpo = semMarcacao(negrito ? bruto.slice(2, -2) : bruto);
    if (limpo) partes.push({ texto: limpo, negrito });
  }
  return partes;
}
