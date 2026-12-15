import { describe, expect, it } from "vitest";
import {
  ENTRADA_INICIAL,
  calcularBts,
  calcularPrimario,
  calcularSecundario,
  linhasCenariosFat,
  linhasVariavel,
  type BtsEntrada,
} from "../bts";
import { normalizeEntrada } from "../btsProjeto";

// Régua da Ibitirama (26/11): R$ 9,04 mi, 60 mil + 4% a R$ 530 mil = 81,2 mil = 0,898% a.m.
const base = (patch: Partial<BtsEntrada["players"][number]>): BtsEntrada => ({
  ...ENTRADA_INICIAL,
  areaTerreno: 1375,
  valorTerreno: 4_000_000,
  custoObraShell: 3000,
  players: [{ ...ENTRADA_INICIAL.players[0]!, construcao: 1680, terrenoOcupado: 1000, ...patch }],
});

describe("aluguel fixo + % do bruto", () => {
  it("parte fixa gravada + 4% de 530 mil", () => {
    const r = calcularBts(
      base({ aluguel: 60_000, pctBruto: 4, faturamentoRef: 530_000, faturamentoMin: 480_000, faturamentoMax: 580_000 }),
    );
    const p = r.players[0]!;
    expect(p.parteFixa).toBe(60_000);
    expect(p.variavel).toBeCloseTo(21_200);
    expect(p.aluguel).toBeCloseTo(81_200);
    expect(r.aluTotal).toBeCloseTo(81_200);
    expect(p.taxa).toBeCloseTo((81_200 / 9_040_000) * 100);
    expect(p.cenariosFat.map((c) => Math.round(c.aluguel))).toEqual([79_200, 81_200, 83_200]);
    expect(p.cenariosFat[1]!.referencia).toBe(true);
    expect(r.contrato).toBeCloseTo(81_200 * 120);
    expect(linhasVariavel(r)[0]).toContain("R$ 60.000 fixos + 4% do faturamento bruto");
    expect(linhasCenariosFat(r, true)[0]).toContain("R$ 480 mil → R$ 79.200 (0,88% a.m.)");
  });

  it("sem aluguel gravado, a taxa dá o total e a parte fixa é o que sobra", () => {
    const r = calcularBts(base({ aluguel: null, taxa: 0.9, pctBruto: 4, faturamentoRef: 530_000 }));
    const p = r.players[0]!;
    expect(p.aluguel).toBeCloseTo(81_360);
    expect(p.parteFixa).toBeCloseTo(81_360 - 21_200);
  });

  it("sem % ou sem faturamento, nada muda", () => {
    const a = calcularBts(base({ aluguel: 60_000 }));
    const b = calcularBts(base({ aluguel: 60_000, pctBruto: 4, faturamentoRef: null }));
    expect(a.aluTotal).toBe(60_000);
    expect(b.aluTotal).toBe(60_000);
    expect(b.players[0]!.cenariosFat).toEqual([]);
  });

  it("vale nos dois cenários e sobrevive ao normalizador", () => {
    const e = normalizeEntrada(
      base({ entrega: "ambas", custoObraTurnKey: 1000, aluguel: 50_800, aluguelTurnKey: 68_800, pctBruto: 4, faturamentoRef: 530_000 }),
    );
    expect(e.players[0]!.pctBruto).toBe(4);
    expect(calcularPrimario(e).aluTotal).toBeCloseTo(72_000);
    expect(calcularSecundario(e)!.aluTotal).toBeCloseTo(90_000);
  });
});
