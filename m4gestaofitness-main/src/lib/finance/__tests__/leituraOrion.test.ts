import { describe, it, expect } from "vitest";
import { higienizarLeitura } from "../ia/leitura";
import { proximosDaSimulacao } from "../ia/proximosSim";

const RESSALVA =
  "Assumi que as parcelas liberadas voltam para a amortização e usei o critério que quita no menor prazo.";

describe("higienizarLeitura", () => {
  it("descarta frase que começa com Assumi", () => {
    const r = higienizarLeitura(
      `${RESSALVA} O esforço concentra quase tudo no primeiro semestre.`,
      { valor: "R$ 279.500,00" },
      [RESSALVA],
    );
    expect(r).toBe("O esforço concentra quase tudo no primeiro semestre.");
    expect(r).not.toMatch(/Assumi/);
  });

  it("descarta frase que repete o valor do destaque", () => {
    const r = higienizarLeitura(
      "Para quitar em 12 meses você precisa amortizar R$ 279.500,00 por mês. É quase o dobro do ritmo atual.",
      { valor: "R$ 279.500,00" },
      [],
    );
    expect(r).toBe("É quase o dobro do ritmo atual.");
  });

  it("descarta frase que repete uma ressalva em substância", () => {
    const r = higienizarLeitura(
      "As parcelas liberadas voltam para a amortização e o critério é o de menor prazo. A dívida some antes do fim de 2027.",
      null,
      [RESSALVA],
    );
    expect(r).toBe("A dívida some antes do fim de 2027.");
  });

  it("se tudo for descartado, preserva a frase mais longa", () => {
    const longa = `${RESSALVA}`;
    const r = higienizarLeitura(`Considerei o cenário. ${longa}`, null, [RESSALVA]);
    expect(r).toBe(longa);
    expect(r.length).toBeGreaterThan("Considerei o cenário.".length);
  });
});

describe("sugestões da simulação", () => {
  it("no caso inverso, nenhuma sugestão propõe valor acima do calculado", () => {
    const valorMensal = 279_500;
    const p = proximosDaSimulacao({ inverso: true, valorMensal, prazoAlvoMeses: 12 });
    expect(p).toHaveLength(2);
    expect(p[0]!.q).toContain("18 meses");
    for (const s of p) {
      for (const m of s.q.matchAll(/(\d+)\s*mil/g)) {
        expect(Number(m[1]) * 1000).toBeLessThan(valorMensal);
      }
    }
  });

  it("no caso direto pode propor aporte maior", () => {
    const p = proximosDaSimulacao({ inverso: false, valorMensal: 80_000 });
    expect(p[1]!.q).toContain("120 mil");
  });
});
