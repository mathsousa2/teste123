import { describe, it, expect } from "vitest";
import { calcularOutorga, linhasMedidas, type RegraOutorga } from "@/lib/projetos/outorga";
import * as jabaquara from "@/lib/projetos/jabaquara";
import * as merces from "@/lib/projetos/merces";

const cepac = (f1: number, preco = 1000): RegraOutorga => ({
  tipo: "cepac",
  operacao: "OUC",
  setor: "S",
  f1,
  preco,
  precoFonte: "",
});
const oodc = (v: number, fp: number, fs = 1): RegraOutorga => ({
  tipo: "oodc",
  v,
  vFonte: "",
  fs,
  fp,
  fpFonte: "",
});

describe("outorga — as fórmulas", () => {
  it("CEPAC: o exemplo do Anexo I do Decreto 53.364/2012 sem incentivos (8.000 m², CA 4, CB 1, F1 1)", () => {
    const r = calcularOutorga(8000, 32000, 1, cepac(1));
    expect(r.excedente).toBe(24000);
    expect(r.cepacs).toBe(24000);
  });

  it("CEPAC: fração de título arredonda para cima", () => {
    expect(calcularOutorga(1000, 1100, 1, cepac(3)).cepacs).toBe(34); // 100 ÷ 3 = 33,33
  });

  it("PDE: C = (At/Ac) × V × Fs × Fp por m² do que passa do básico", () => {
    const r = calcularOutorga(1000, 2000, 1, oodc(1000, 0.5));
    expect(r.unitario).toBeCloseTo(250, 6); // 0,5 × 1000 × 1 × 0,5
    expect(r.total).toBeCloseTo(250_000, 6); // × 1.000 m²
  });

  it("dentro do básico não há contrapartida, e a tela diz «não precisa»", () => {
    const r = calcularOutorga(1500, 1400, 1, oodc(1000, 1.3));
    expect(r.excedente).toBe(0);
    expect(r.total).toBe(0);
    expect(linhasMedidas(1500, 1400, 1, oodc(1000, 1.3))[0][1]).toBe("não precisa");
  });

  it("Fp zero (setores com isenção para uso não residencial) zera a outorga", () => {
    expect(calcularOutorga(1000, 2000, 1, oodc(1000, 0)).total).toBe(0);
  });
});

describe("outorga — os projetos", () => {
  it("Jabaquara: dentro da OUC Água Espraiada, setor Jabaquara → CEPAC a 3 m² cada", () => {
    expect(jabaquara.OUTORGA.tipo).toBe("cepac");
    const r = jabaquara.CONTRAPARTIDA;
    const esperado = Math.ceil(
      (jabaquara.AREA_CONSTRUIDA - jabaquara.AREA_TERRENO * jabaquara.ZONA.caBasico) / 3,
    );
    expect(r.cepacs).toBe(esperado);
    // andares de 760 m² desde 16/10 (eram 800 → 89 CEPACs)
    expect(r.cepacs).toBe(62);
    expect(r.total).toBeCloseTo(62 * 3214.09, 2);
  });

  it("Mercês: outorga do PDE com V 1.573,15 e Fp 0,5 (MQU) nas duas versões", () => {
    for (const v of ["academia", "farmacia"] as const) {
      const ac = merces.areaConstruidaDe(v);
      const at = merces.AREA_TERRENO;
      const r = merces.contrapartidaDe(v);
      expect(r.excedente).toBeCloseTo(ac - at, 6);
      expect(r.unitario).toBeCloseTo((at / ac) * 1573.15 * 1 * 0.5, 6);
    }
    expect(Math.round(merces.contrapartidaDe("academia").total)).toBe(35142);
    expect(Math.round(merces.contrapartidaDe("farmacia").total)).toBe(167053);
  });
});
