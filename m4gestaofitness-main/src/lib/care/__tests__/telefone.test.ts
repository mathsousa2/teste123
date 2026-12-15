import { describe, it, expect } from "vitest";
import { normalizePhoneBR, formatPhoneBR } from "@/lib/care/phone";

describe("normalizePhoneBR — entradas do dia a dia", () => {
  it("celular com máscara", () => {
    expect(normalizePhoneBR("(11) 99999-8888")).toBe("+5511999998888");
  });
  it("celular só com dígitos", () => {
    expect(normalizePhoneBR("11999998888")).toBe("+5511999998888");
  });
  it("fixo de 10 dígitos", () => {
    expect(normalizePhoneBR("1133334444")).toBe("+551133334444");
  });
  it("já com DDI, com e sem +", () => {
    expect(normalizePhoneBR("+55 11 99999-8888")).toBe("+5511999998888");
    expect(normalizePhoneBR("5511999998888")).toBe("+5511999998888");
  });
  it("espaços, pontos e traços são ignorados", () => {
    expect(normalizePhoneBR(" 11 . 9 9999-8888 ")).toBe("+5511999998888");
  });
});

describe("normalizePhoneBR — DDD 55 não é confundido com o DDI 55", () => {
  it("celular do DDD 55 (RS) com 11 dígitos", () => {
    expect(normalizePhoneBR("55999998888")).toBe("+5555999998888");
  });
  it("fixo do DDD 55 com 10 dígitos", () => {
    expect(normalizePhoneBR("5533334444")).toBe("+555533334444");
  });
  it("DDD 55 já com DDI", () => {
    expect(normalizePhoneBR("5555999998888")).toBe("+5555999998888");
  });
});

describe("normalizePhoneBR — recusas", () => {
  it("vazio, nulo, indefinido", () => {
    expect(normalizePhoneBR("")).toBeNull();
    expect(normalizePhoneBR(null)).toBeNull();
    expect(normalizePhoneBR(undefined)).toBeNull();
    expect(normalizePhoneBR("sem número")).toBeNull();
  });
  it("curto demais", () => {
    expect(normalizePhoneBR("1199998")).toBeNull();
    expect(normalizePhoneBR("999998888")).toBeNull();
  });
  it("longo demais", () => {
    expect(normalizePhoneBR("119999988889999")).toBeNull();
  });
  it("DDD inválido (menor que 11)", () => {
    expect(normalizePhoneBR("1099998888")).toBeNull();
    expect(normalizePhoneBR("0011999998888")).toBeNull();
  });
});

describe("formatPhoneBR — exibição", () => {
  it("celular", () => {
    expect(formatPhoneBR("+5511999998888")).toBe("(11) 99999-8888");
  });
  it("fixo", () => {
    expect(formatPhoneBR("+551133334444")).toBe("(11) 3333-4444");
  });
  it("vazio devolve string vazia", () => {
    expect(formatPhoneBR(null)).toBe("");
    expect(formatPhoneBR("")).toBe("");
  });
  it("ida e volta com o normalizador", () => {
    const e164 = normalizePhoneBR("(11) 99999-8888")!;
    expect(formatPhoneBR(e164)).toBe("(11) 99999-8888");
  });
});
