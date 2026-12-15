import { describe, it, expect } from "vitest";
import { CALCADA, FAIXA, FAIXAS, PISTA, RUA } from "@/lib/projetos/rua";

describe("padrão de rua dos projetos", () => {
  it("quatro faixas de 3,30 m (duas por mão) e calçada de 3 m de cada lado", () => {
    expect(FAIXA).toBe(3.3);
    expect(FAIXAS).toBe(4);
    expect(PISTA).toBeCloseTo(13.2, 9);
    expect(RUA.pista[1] - RUA.pista[0]).toBeCloseTo(13.2, 9);
    expect(RUA.calcadaLote).toEqual([-CALCADA, 0]);
    expect(RUA.fim).toBeCloseTo(-19.2, 9);
  });

  it("as faixas se encostam sem buraco nem sobreposição, do lote até o outro lado", () => {
    expect(RUA.calcadaLote[0]).toBe(RUA.pista[1]);
    expect(RUA.pista[0]).toBe(RUA.calcadaOposta[1]);
    expect(RUA.calcadaOposta[0]).toBe(RUA.fim);
  });

  it("a linha dupla amarela fica no eixo e os tracejados no meio de cada mão", () => {
    const [a, b] = RUA.amarelas;
    expect((a[1] + b[0]) / 2).toBeCloseTo(RUA.meio, 9);
    expect(RUA.meio).toBeCloseTo((RUA.pista[0] + RUA.pista[1]) / 2, 9);
    expect(RUA.tracejados[0]).toBeCloseTo(RUA.pista[1] - FAIXA, 9);
    expect(RUA.tracejados[1]).toBeCloseTo(RUA.pista[0] + FAIXA, 9);
  });
});
