import { describe, it, expect } from "vitest";
import {
  COM_MEZANINO,
  LOTE,
  area,
  perimetro,
  lados,
  medidas,
  mezanino,
  numeros,
  pisoMezanino,
} from "@/lib/projetos/petropolis";
import { ENTORNO_SEGMENTOS } from "@/lib/projetos/petropolisEntorno";

describe("Petrópolis — terreno do DXF", () => {
  it("área de 1.633 m², a do rótulo «Área da Academia 1630m²»", () => {
    expect(area(LOTE)).toBeCloseTo(1633.09, 1);
  });

  it("perímetro de 211,70 m em 8 lados", () => {
    expect(lados()).toHaveLength(8);
    expect(perimetro(LOTE)).toBeCloseTo(211.7, 1);
  });

  it("entorno com segmentos inteiros (4 números cada)", () => {
    expect(ENTORNO_SEGMENTOS.length % 4).toBe(0);
    expect(ENTORNO_SEGMENTOS.length / 4).toBe(1355);
  });
});

describe("Petrópolis — academia", () => {
  it("mezanino de 200 e de 250 m² na largura da faixa de cima depois do degrau (24,65 m)", () => {
    for (const a of [150, 200, 250]) {
      const m = mezanino(a, "fundo");
      expect(m.w).toBeCloseTo(24.65, 2);
      expect(m.w * m.h).toBeCloseTo(a, 6);
      expect(m.y1).toBe(59.2);
      // cabe dentro da faixa de cima (y 39,80–59,20)
      expect(m.y0).toBeGreaterThan(39.8);
    }
  });

  it("na ponta sul, 150, 200 e 250 m² cabem na faixa de 14,40 × 19,41 m", () => {
    for (const a of [150, 200, 250]) {
      const m = mezanino(a, "sul");
      expect(m.w).toBeCloseTo(14.4, 2);
      expect(m.w * m.h).toBeCloseTo(a, 6);
      expect(m.y1).toBeLessThan(19.41);
    }
  });

  it("piso do mezanino na metade do pé-direito e 30 cm de laje embaixo", () => {
    expect(pisoMezanino(9)).toBe(4.5);
    if (!COM_MEZANINO) return; // fora por enquanto: o caso de baixo cobre a tela sem ele
    const mez = medidas(9, 250, "sul").find((g) => g.titulo === "Mezanino")!.linhas;
    expect(mez.find(([a]) => a === "Livre embaixo")![1]).toBe("4,20 m");
    expect(mez.find(([a]) => a === "Livre em cima")![1]).toBe("4,50 m");
  });
});

describe("Petrópolis — sem mezanino por enquanto (05/10)", () => {
  it("a caixa de medidas e os números não falam de mezanino", () => {
    expect(COM_MEZANINO).toBe(false);
    expect(medidas(9, 250, "sul").some((g) => g.titulo === "Mezanino")).toBe(false);
    expect(numeros(9, 250, "sul").some(([a]) => a === "Mezanino" || a === "Área construída")).toBe(false);
  });
});
