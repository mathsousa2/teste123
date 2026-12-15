/**
 * Altura do compositor do Orion.
 *
 * O campo era de uma linha só: texto longo rolava NA HORIZONTAL, e quem
 * desfocava e voltava caía no começo do texto, tendo que arrastar até o fim
 * para continuar escrevendo. A cura não é mexer em rolagem — é o campo crescer
 * e o texto quebrar em linhas. Aqui fica só a conta, pura e testável.
 */

/** Altura de uma linha (px) — casa com text-base 16px + padding vertical. */
export const ALTURA_UMA_LINHA = 40;

/** Teto: ~5 linhas. Daí em diante quem rola é o textarea, na VERTICAL. */
export const ALTURA_MAXIMA = 120;

/**
 * Devolve a altura que o textarea deve ter.
 * - abaixo do teto: a altura do conteúdo (`scrollHeight`);
 * - acima do teto: o teto;
 * - valor inválido (0, negativo, NaN, ausente): uma linha.
 */
export function alturaDoCompositor(scrollHeight: number, maxPx: number = ALTURA_MAXIMA): number {
  if (!Number.isFinite(scrollHeight) || scrollHeight <= 0) return ALTURA_UMA_LINHA;
  const teto = Number.isFinite(maxPx) && maxPx > 0 ? maxPx : ALTURA_MAXIMA;
  return Math.min(Math.max(scrollHeight, ALTURA_UMA_LINHA), teto);
}

/**
 * Enter envia? Só em aparelho com mouse. No celular Enter QUEBRA LINHA — se
 * enviasse, ninguém escreveria duas linhas e todo mundo mandaria a mensagem
 * pela metade sem querer. Detecção por ponteiro, nunca por largura de tela.
 */
export function enterEnvia(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}
