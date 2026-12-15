import { describe, it, expect } from "vitest";
import { proximosDaSimulacao, multiploDeDezMilAbaixo } from "../ia/proximosSim";

/** Extrai todo valor "N mil" citado nas sugestões, em reais. */
function valoresCitados(qs: string[]): number[] {
  return qs.flatMap((q) => [...q.matchAll(/(\d+(?:[.,]\d+)?)\s*mil/gi)].map((m) => Number(m[1]!.replace(",", ".")) * 1000));
}

describe("sugestões da conta inversa nunca sobem o esforço", () => {
  // Um valor redondo e um quebrado: o quebrado pega erro de arredondamento
  // no múltiplo de R$ 10 mil (280 mil arredondaria PARA CIMA de 279.500).
  const CENARIOS: { nome: string; valorMensal: number; prazoAlvoMeses: number }[] = [
    { nome: "redondo — R$ 280.000", valorMensal: 280_000, prazoAlvoMeses: 12 },
    { nome: "quebrado — R$ 279.500", valorMensal: 279_500, prazoAlvoMeses: 12 },
    { nome: "quebrado pequeno — R$ 40.100", valorMensal: 40_100, prazoAlvoMeses: 24 },
    { nome: "exatamente no múltiplo — R$ 50.000", valorMensal: 50_000, prazoAlvoMeses: 18 },
  ];

  for (const c of CENARIOS) {
    it(`${c.nome}: nenhuma das duas sugestões cita valor >= o aporte calculado`, () => {
      const p = proximosDaSimulacao({ inverso: true, valorMensal: c.valorMensal, prazoAlvoMeses: c.prazoAlvoMeses });
      expect(p).toHaveLength(2);
      const valores = valoresCitados(p.map((s) => s.q));
      expect(valores.length).toBeGreaterThan(0);
      for (const v of valores) expect(v).toBeLessThan(c.valorMensal);
    });

    it(`${c.nome}: a sugestão de prazo só afrouxa (mais meses, nunca menos)`, () => {
      const p = proximosDaSimulacao({ inverso: true, valorMensal: c.valorMensal, prazoAlvoMeses: c.prazoAlvoMeses });
      const meses = [...p[0]!.q.matchAll(/(\d+)\s*meses/g)].map((m) => Number(m[1]));
      expect(meses[0]).toBeGreaterThan(c.prazoAlvoMeses);
    });
  }

  it("o múltiplo de R$ 10 mil é sempre ESTRITAMENTE abaixo", () => {
    expect(multiploDeDezMilAbaixo(280_000)).toBe(270);
    expect(multiploDeDezMilAbaixo(279_500)).toBe(270);
    expect(multiploDeDezMilAbaixo(50_000)).toBe(40);
    expect(multiploDeDezMilAbaixo(40_100)).toBe(40);
    expect(multiploDeDezMilAbaixo(5_000)).toBe(10); // piso, nunca zero ou negativo
  });

  it("no caso direto a sugestão pode subir o esforço", () => {
    const p = proximosDaSimulacao({ inverso: false, valorMensal: 80_000 });
    expect(valoresCitados([p[1]!.q])[0]).toBeGreaterThan(80_000);
  });
});
