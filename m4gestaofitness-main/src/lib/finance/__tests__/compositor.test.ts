import { describe, it, expect } from "vitest";
import { alturaDoCompositor, ALTURA_UMA_LINHA, ALTURA_MAXIMA } from "../compositor";

describe("alturaDoCompositor", () => {
  it("abaixo do teto devolve o scrollHeight", () => {
    expect(alturaDoCompositor(72, ALTURA_MAXIMA)).toBe(72);
  });

  it("acima do teto devolve o teto (5 linhas) — daí quem rola é o textarea, na vertical", () => {
    expect(alturaDoCompositor(900, ALTURA_MAXIMA)).toBe(ALTURA_MAXIMA);
    expect(alturaDoCompositor(ALTURA_MAXIMA + 1)).toBe(ALTURA_MAXIMA);
  });

  it("exatamente no teto fica no teto", () => {
    expect(alturaDoCompositor(ALTURA_MAXIMA)).toBe(ALTURA_MAXIMA);
  });

  it("valor inválido devolve a altura de uma linha", () => {
    expect(alturaDoCompositor(0)).toBe(ALTURA_UMA_LINHA);
    expect(alturaDoCompositor(-40)).toBe(ALTURA_UMA_LINHA);
    expect(alturaDoCompositor(Number.NaN)).toBe(ALTURA_UMA_LINHA);
    expect(alturaDoCompositor(undefined as unknown as number)).toBe(ALTURA_UMA_LINHA);
  });

  it("nunca devolve menos que uma linha", () => {
    expect(alturaDoCompositor(5)).toBe(ALTURA_UMA_LINHA);
  });

  it("teto inválido cai no teto padrão", () => {
    expect(alturaDoCompositor(900, 0)).toBe(ALTURA_MAXIMA);
  });
});
