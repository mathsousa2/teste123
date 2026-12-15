import { describe, expect, it } from "vitest";
import { linhaDeUso } from "../uso";
import { retratoDosModelos } from "../modelos";

describe("gasto da IA", () => {
  it("soma entrada, cache e saída pela tabela do modelo", () => {
    const l = linhaDeUso("claude-sonnet-5-5", {
      input_tokens: 2000,
      cache_creation_input_tokens: 10_000,
      cache_read_input_tokens: 0,
      output_tokens: 300,
    });
    // 2000×2 + 10000×2,5 + 300×10 = 32.000 / 1e6
    expect(l.custoUsd).toBeCloseTo(0.032, 6);
    expect(linhaDeUso("claude-sonnet-5-5", { cache_read_input_tokens: 10_000 }).custoUsd).toBeCloseTo(0.001, 6);
  });

  it("modelo fora da tabela guarda os tokens sem inventar valor", () => {
    const l = linhaDeUso("modelo-novo", { input_tokens: 10, output_tokens: 5 });
    expect(l).toMatchObject({ entrada: 10, saida: 5, custoUsd: null });
    expect(linhaDeUso("claude-sonnet-5-5", null).custoUsd).toBe(0);
  });
});

describe("retrato dos modelos", () => {
  it("a assinatura muda com estado ou categoria, e não com a ordem", () => {
    const a = [
      { nome: "b", status: "APPROVED", categoria: "UTILITY" },
      { nome: "a", status: "PENDING", categoria: "MARKETING" },
    ];
    const r = retratoDosModelos(a);
    expect(retratoDosModelos([...a].reverse()).assinatura).toBe(r.assinatura);
    expect(retratoDosModelos([a[0], { ...a[1], categoria: "UTILITY" }]).assinatura).not.toBe(r.assinatura);
    expect(retratoDosModelos([a[0], { ...a[1], status: "APPROVED" }]).assinatura).not.toBe(r.assinatura);
    expect(r.texto).toContain("a (em análise)");
    expect(r.texto).toContain("Aprovados como Utilidade: 1 de 2");
  });
});
