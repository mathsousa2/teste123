import { describe, it, expect } from "vitest";
import { filialSugerida, type EvoFilialContagem } from "../evo.functions";

const f = (id: number | null, n: number): EvoFilialContagem => ({ id, n });

describe("filialSugerida — botão 'Descobrir' da tela de integração", () => {
  it("sugere quando exatamente UMA filial tem volume", () => {
    expect(filialSugerida([f(14, 312), f(null, 4)])).toBe(14);
  });

  it("sugere a única filial mesmo sem registros 'sem filial'", () => {
    expect(filialSugerida([f(54, 1871)])).toBe(54);
  });

  it("NÃO sugere quando mais de uma filial aparece — decisão humana", () => {
    expect(filialSugerida([f(14, 300), f(27, 12), f(null, 4)])).toBe(null);
  });

  it("NÃO sugere quando só há registros sem filial", () => {
    expect(filialSugerida([f(null, 40)])).toBe(null);
  });

  it("NÃO sugere com lista vazia", () => {
    expect(filialSugerida([])).toBe(null);
  });

  it("filial com volume zero não conta como candidata", () => {
    expect(filialSugerida([f(9, 0), f(14, 312)])).toBe(14);
    expect(filialSugerida([f(9, 0), f(27, 0)])).toBe(null);
  });
});
