import { describe, it, expect } from "vitest";
import { contarVagas, type Elemento } from "@/lib/projetos/vilaprudente";
import { plantaDxf } from "@/lib/projetos/dxf";
import {
  AREA_CONSTRUIDA,
  AREA_TERRENO,
  ELEMENTOS,
  FRENTE,
  FUNDOS,
  LOTE,
  MATRICULAS,
  PROJECAO,
  PROJECAO_TOTAL,
  area,
  areaConstruidaDe,
  elementosDe,
  fundoEm,
  geometriaDe,
  projecaoTotalDe,
  medidas,
  numeros,
} from "@/lib/projetos/merces";

const so = (k: string) => ELEMENTOS.find((x) => x.kind === k)!;
const cruza = (a: Elemento, b: Elemento) =>
  a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

describe("Mercês — terreno das matrículas", () => {
  it("cada matrícula fecha a própria área (trapézio) e o lote soma 1.554 m²", () => {
    for (const m of MATRICULAS) expect((m.frente * (m.esq + m.dir)) / 2).toBeCloseTo(m.area, 6);
    expect(area(LOTE)).toBeCloseTo(1554, 6);
    expect(AREA_TERRENO).toBeCloseTo(1554, 6);
  });

  it("o fundo inclinado: 53,00 na esquerda, 51,20 na divisa comum (lado do 847), 50,00 na direita", () => {
    expect(fundoEm(0)).toBeCloseTo(53, 6);
    expect(fundoEm(20)).toBeCloseTo(51.2, 6);
    expect(fundoEm(30)).toBeCloseTo(50, 6);
  });
});

describe("Mercês — programa", () => {
  it("andar de 760 m², 24 m de largura, dentro dos recuos (5 na frente, 3 nas laterais e no fundo)", () => {
    expect(area(PROJECAO)).toBeCloseTo(760, 6);
    expect(FRENTE).toBeGreaterThanOrEqual(5);
    expect(Math.min(...PROJECAO.map(([x]) => x))).toBe(3);
    expect(Math.max(...PROJECAO.map(([x]) => x))).toBe(27);
    expect(FUNDOS).toBeLessThanOrEqual(fundoEm(27) - 3);
  });

  it("recepção de 80 m² alinhada à fachada; farmácia de 200 m² à direita e à frente dela", () => {
    const rec = so("recepcao"),
      far = so("farmacia");
    expect(rec.w * rec.h).toBeCloseTo(80, 6);
    expect(far.w * far.h).toBeCloseTo(200, 6);
    expect(rec.y).toBeCloseTo(FRENTE, 6);
    expect(far.x).toBeCloseTo(rec.x + rec.w, 6);
    expect(far.y).toBeLessThan(FRENTE);
    expect(far.x + far.w).toBeCloseTo(25, 6); // encostada na pista
  });

  it("taxa de ocupação ≤ 0,70 e CA entre o básico e o máximo (outorga onerosa)", () => {
    expect(PROJECAO_TOTAL / AREA_TERRENO).toBeLessThanOrEqual(0.7);
    expect(AREA_CONSTRUIDA).toBeCloseTo(80 + 200 + 2 * 760, 6);
    expect(AREA_CONSTRUIDA / AREA_TERRENO).toBeGreaterThan(1);
    expect(AREA_CONSTRUIDA / AREA_TERRENO).toBeLessThanOrEqual(2);
  });
});

describe("Mercês — estacionamento", () => {
  const n = contarVagas(ELEMENTOS);

  it("10 vagas da farmácia na frente e 52 no total, nenhuma travada", () => {
    expect(n.farmacia).toBe(10);
    expect(n.rua).toBe(10);
    expect(n.total).toBe(52);
    expect(n.travadas).toBe(0);
  });

  it("nada se sobrepõe: vagas, lojas, circulação, faixas e pilares", () => {
    const solidos = ELEMENTOS.filter((x) => x.type !== "pilar");
    for (let i = 0; i < solidos.length; i++)
      for (let j = i + 1; j < solidos.length; j++)
        expect(cruza(solidos[i], solidos[j]), `${JSON.stringify(solidos[i])} × ${JSON.stringify(solidos[j])}`).toBe(false);
  });

  it("pilar não cai em vaga, corredor, pista ou faixa — só nas lojas ou no vão entre vagas", () => {
    const pilares = ELEMENTOS.filter((x) => x.type === "pilar");
    expect(pilares).toHaveLength(21);
    for (const p of pilares)
      for (const x of ELEMENTOS.filter((x) => x.type !== "pilar" && x.type !== "ambiente"))
        expect(cruza(p, x), `${JSON.stringify(p)} × ${JSON.stringify(x)}`).toBe(false);
  });

  it("tudo dentro do lote: nenhuma vaga passa da divisa dos fundos", () => {
    for (const x of ELEMENTOS) {
      expect(x.x).toBeGreaterThanOrEqual(0);
      expect(x.x + x.w).toBeLessThanOrEqual(30 + 1e-6);
      expect(x.y + x.h).toBeLessThanOrEqual(Math.min(fundoEm(x.x), fundoEm(x.x + x.w)) + 1e-6);
    }
  });
});

describe("Mercês — números e DXF", () => {
  it("os números da página batem com a planta", () => {
    const m = Object.fromEntries(numeros());
    expect(m["Terreno"]).toBe("1.554 m²");
    expect(m["Farmácia"]).toBe("200 m²");
    expect(m["Recepção"]).toBe("80 m²");
    expect(m["Academia (2 andares)"]).toBe("1.520 m²");
    expect(m["Vagas totais"]).toBe("52");
    expect(Object.keys(medidas())).toEqual(["terreno", "recuos", "alturas", "ct", "c1", "c2", "est"]);
  });

  it("o DXF sai com o lote e a laje do Mercês, não os da Vila Prudente", () => {
    const dxf = plantaDxf({ elementos: ELEMENTOS, lote: LOTE, projecao: PROJECAO, fundos: FUNDOS, titulo: "Mercês" });
    // vértice do fundo esquerdo (0; 53) e da laje (27; 40,35)
    expect(dxf).toContain("10\n0\n20\n53\n");
    expect(dxf).toContain("10\n27\n20\n40.35\n");
    expect(dxf).not.toContain("20\n48.35\n");
  });
});

describe("Mercês 2 — só academia", () => {
  const els = elementosDe("academia");
  const n = contarVagas(els);
  const rec = els.find((x) => x.kind === "recepcao")!;
  const g = geometriaDe("academia");

  it("sem farmácia; recepção quadrada de 80 m² na fachada, 1,50 m depois das vagas da rua", () => {
    expect(els.some((x) => x.kind === "farmacia")).toBe(false);
    expect(rec.w * rec.h).toBeCloseTo(80, 6);
    expect(rec.w).toBeCloseTo(rec.h, 6);
    expect(rec.y).toBeCloseTo(6.5, 6);
    expect(g.frente).toBeCloseTo(6.5, 6);
    const rua = els.filter((x) => x.type === "vaga" && x.y === 0);
    expect(Math.max(...rua.map((x) => x.y + x.h)) + 1.5).toBeCloseTo(g.frente, 6);
  });

  it("andar de 760 m², dentro dos recuos; CA e TO só com recepção e andares", () => {
    expect(area(g.projecao)).toBeCloseTo(760, 6);
    expect(g.fundos).toBeLessThanOrEqual(fundoEm(27) - 3);
    expect(areaConstruidaDe("academia")).toBeCloseTo(80 + 2 * 760, 6);
    expect(projecaoTotalDe("academia")).toBeCloseTo(760, 6);
  });

  it("62 vagas, 10 da rua, nenhuma travada", () => {
    expect(n.total).toBe(62);
    expect(n.rua).toBe(10);
    expect(n.farmacia).toBe(0);
    expect(n.travadas).toBe(0);
  });

  it("a faixa da rua e a passagem dos fundos chegam na recepção", () => {
    const faixa = els.find((x) => x.type === "pedestre" && x.y === 0)!;
    expect(faixa.x).toBeGreaterThan(rec.x);
    expect(faixa.x + faixa.w).toBeLessThan(rec.x + rec.w);
    const fundos = els.find((x) => x.type === "pedestre" && Math.abs(x.y - (rec.y + rec.h)) < 1e-6)!;
    expect(fundos.x).toBeGreaterThan(rec.x);
    expect(fundos.x + fundos.w).toBeLessThan(rec.x + rec.w);
  });

  it("nada se sobrepõe, pilar não cai em vaga nem circulação, tudo dentro do lote", () => {
    const solidos = els.filter((x) => x.type !== "pilar");
    for (let i = 0; i < solidos.length; i++)
      for (let j = i + 1; j < solidos.length; j++)
        expect(cruza(solidos[i], solidos[j]), `${JSON.stringify(solidos[i])} × ${JSON.stringify(solidos[j])}`).toBe(false);
    const pilares = els.filter((x) => x.type === "pilar");
    expect(pilares).toHaveLength(24);
    for (const p of pilares) {
      for (const x of els.filter((x) => x.type !== "pilar" && x.type !== "ambiente"))
        expect(cruza(p, x), `${JSON.stringify(p)} × ${JSON.stringify(x)}`).toBe(false);
      // debaixo da laje
      expect(p.y).toBeGreaterThanOrEqual(g.frente);
      expect(p.y + p.h).toBeLessThanOrEqual(g.fundos + 1e-6);
    }
    for (const x of els) {
      expect(x.x).toBeGreaterThanOrEqual(0);
      expect(x.x + x.w).toBeLessThanOrEqual(30 + 1e-6);
      expect(x.y + x.h).toBeLessThanOrEqual(Math.min(fundoEm(x.x), fundoEm(x.x + x.w)) + 1e-6);
    }
  });

  it("números sem farmácia", () => {
    const m = Object.fromEntries(numeros("academia"));
    expect(m["Farmácia"]).toBeUndefined();
    expect(m["Recepção"]).toBe("80 m²");
    expect(m["Vagas totais"]).toBe("62");
    expect(medidas("academia").ct[1].map(([a]) => a)).toEqual(["Recepção da academia"]);
  });
});

describe("Mercês — térreo 1,00 m mais alto (06/10)", () => {
  it("nas duas versões: térreo livre 5,00, andares iguais, altura total 15,60", () => {
    for (const v of ["farmacia", "academia"] as const) {
      const alt = Object.fromEntries(medidas(v).alturas[1].map(([a, val, d]) => [a, [val, d]]));
      expect(alt["Térreo"][0]).toBe("5,50 m");
      expect(alt["Térreo"][1]).toContain("livre 5,00");
      expect(alt["1º andar"][1]).toContain("+5,50");
      expect(alt["1º andar"][1]).toContain("livre 4,00");
      expect(alt["2º andar"][1]).toContain("+10,00");
      expect(alt["2º andar"][1]).toContain("livre 4,50");
      expect(alt["Altura total"][0]).toBe("15,60 m");
      expect(Object.fromEntries(numeros(v))["Cobertura / platibanda"]).toBe("+14,50 / +15,60");
    }
  });
});
