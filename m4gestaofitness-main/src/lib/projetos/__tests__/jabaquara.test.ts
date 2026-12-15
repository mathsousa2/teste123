import { describe, it, expect } from "vitest";
import { contarVagas, type Elemento } from "@/lib/projetos/vilaprudente";
import { plantaDxf } from "@/lib/projetos/dxf";
import {
  AREA_ANDAR,
  AREA_TERRENO,
  DIVISA_CORREGO,
  ELEMENTOS,
  FRENTE,
  FUNDOS,
  LOTE,
  OFERTADA,
  PROJECAO,
  RECUOS,
  area,
  dentro,
  medidas,
  numeros,
} from "@/lib/projetos/jabaquara";
import * as jab from "@/lib/projetos/jabaquara";

const so = (k: string) => ELEMENTOS.find((x) => x.kind === k)!;
const cruza = (a: Elemento, b: Elemento) =>
  a.x < b.x + b.w - 1e-6 &&
  b.x < a.x + a.w - 1e-6 &&
  a.y < b.y + b.h - 1e-6 &&
  b.y < a.y + a.h - 1e-6;
const cantos = (e: Elemento): [number, number][] => [
  [e.x, e.y],
  [e.x + e.w, e.y],
  [e.x + e.w, e.y + e.h],
  [e.x, e.y + e.h],
];

describe("Jabaquara — terreno do levantamento", () => {
  it("a remanescente com a margem do córrego bate com o quadro do levantamento (1.414,53 m²)", () => {
    expect(AREA_TERRENO).toBeCloseTo(area(LOTE), 6);
    expect(Math.abs(AREA_TERRENO - 1414.53)).toBeLessThan(1);
  });

  it("as divisas batem com as medidas reais (R=) escritas no levantamento, a 5 cm", () => {
    const lado = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const v = (x: number, y: number) => LOTE.find((p) => p[0] === x && p[1] === y)!;
    expect(Math.abs(lado(v(0, 0), v(33.81, 0)) - 33.82)).toBeLessThan(0.05); // testada
    expect(Math.abs(lado(v(33.81, 0), v(45.93, 29.05)) - 31.47)).toBeLessThan(0.05); // ofertada
    expect(Math.abs(lado(v(45.93, 29.05), v(33.72, 34.27)) - (6.53 + 6.76))).toBeLessThan(0.05);
    expect(Math.abs(lado(v(26.43, 36.57), v(17.92, 37.96)) - 8.61)).toBeLessThan(0.05);
    let corrego = 0;
    for (let i = 0; i < DIVISA_CORREGO.length - 1; i++)
      corrego += lado(DIVISA_CORREGO[i], DIVISA_CORREGO[i + 1]);
    expect(Math.abs(corrego - 49.26)).toBeLessThan(0.1); // margem do córrego (a polilinha)
  });

  it("a ofertada do desenho bate com o quadro do levantamento (687,26 m²) a menos de 1 m²", () => {
    expect(Math.abs(area(OFERTADA) - 687.26)).toBeLessThan(1);
  });
});

describe("Jabaquara — programa", () => {
  it("andar de 760 m² (16/10; eram 800), com a fachada 1,50 m depois das vagas da rua", () => {
    expect(Math.round(AREA_ANDAR)).toBe(760);
    expect(FRENTE).toBe(6.5);
    expect(Math.max(...PROJECAO.map(([, y]) => y))).toBe(FUNDOS);
  });

  it("a laje fica dentro do contorno dos recuos", () => {
    // dentro, ou sobre a linha dos recuos (a laje encosta nela nas laterais), a menos de 5 cm
    const naBorda = ([px, py]: [number, number]) =>
      RECUOS.some(([ax, ay], i) => {
        const [bx, by] = RECUOS[(i + 1) % RECUOS.length];
        const dx = bx - ax,
          dy = by - ay;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(px - ax - t * dx, py - ay - t * dy) < 0.05;
      });
    for (const p of PROJECAO) expect(dentro(p, RECUOS) || naBorda(p)).toBe(true);
    expect(area(RECUOS)).toBeGreaterThan(AREA_ANDAR);
  });

  it("recepção quadrada de 80 m² na fachada; sem farmácia", () => {
    const rec = so("recepcao");
    expect(rec.w).toBeCloseTo(rec.h, 6);
    expect(rec.w * rec.h).toBeCloseTo(80, 6);
    expect(rec.y).toBe(FRENTE);
    expect(ELEMENTOS.some((x) => x.kind.startsWith("farmacia"))).toBe(false);
  });
});

describe("Jabaquara — estacionamento", () => {
  const vagas = ELEMENTOS.filter((x) => x.type === "vaga");

  it("48 vagas, 11 na rua, nenhuma travada", () => {
    const n = contarVagas(ELEMENTOS);
    expect(n.total).toBe(48);
    expect(n.rua).toBe(11);
    expect(n.travadas).toBe(0);
  });

  it("toda vaga cabe inteira no lote e nenhuma cruza outra vaga, corredor, pista, recepção ou pilar", () => {
    for (const v of vagas) for (const c of cantos(v)) expect(dentro(c)).toBe(true);
    const outros = ELEMENTOS.filter((x) => x.type !== "vaga" && x.type !== "pedestre");
    for (const v of vagas) {
      for (const o of outros) expect(cruza(v, o)).toBe(false);
      for (const w of vagas) if (w !== v) expect(cruza(v, w)).toBe(false);
    }
  });

  it("pilar nunca cai em corredor nem na pista", () => {
    const circ = ELEMENTOS.filter((x) => x.type === "corredor" || x.type === "acesso");
    for (const p of ELEMENTOS.filter((x) => x.type === "pilar"))
      for (const c of circ) expect(cruza(p, c)).toBe(false);
  });
});

describe("Jabaquara — números e medidas", () => {
  it("os números e as medidas saem com as áreas do programa", () => {
    const n = Object.fromEntries(numeros());
    expect(n["Academia (2 andares)"]).toBe("1.520 m²");
    // o total pedido em 16/10: 1.600 m² de academia contando a recepção
    expect(n["Academia + recepção"]).toBe("1.600 m²");
    expect(n["Recepção"]).toBe("80 m²");
    expect(n["Vagas totais"]).toBe("48");
    expect(Object.keys(medidas())).toEqual([
      "terreno",
      "recuos",
      "alturas",
      "ct",
      "c1",
      "c2",
      "est",
    ]);
  });

  it("o DXF sai com o lote e a laje do Jabaquara", () => {
    const dxf = plantaDxf({
      titulo: "Jabaquara",
      elementos: ELEMENTOS,
      lote: LOTE,
      projecao: PROJECAO,
      fundos: FUNDOS,
    });
    expect(dxf).toContain("PROJECAO_ANDARES");
    expect(dxf).toContain("45.93");
  });
});

describe("Jabaquara 2 — laje de 5 lados", () => {
  const P = jab.projecaoDe("5lados");
  const dist = ([px, py]: number[], [ax, ay]: number[], [bx, by]: number[]) => {
    const dx = bx - ax,
      dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };

  it("5 vértices, 760 m², a mesma fachada e a parede esquerda em esquadro com ela", () => {
    expect(P).toHaveLength(5);
    expect(Math.round(jab.areaAndarDe("5lados"))).toBe(760);
    expect(P[0]).toEqual(jab.PROJECAO[0]);
    expect(P[1]).toEqual(jab.PROJECAO[1]);
    expect(P[4][0]).toBe(P[0][0]); // esquerda vertical
  });

  it("toda a laje fica a 3 m ou mais das divisas laterais e de fundo", () => {
    let menor = Infinity;
    for (let i = 0; i < P.length; i++)
      for (let k = 0; k <= 40; k++) {
        const a = P[i],
          b = P[(i + 1) % P.length];
        const p = [a[0] + ((b[0] - a[0]) * k) / 40, a[1] + ((b[1] - a[1]) * k) / 40];
        for (let j = 1; j < jab.LOTE.length; j++)
          menor = Math.min(menor, dist(p, jab.LOTE[j], jab.LOTE[(j + 1) % jab.LOTE.length]));
      }
    expect(menor).toBeGreaterThanOrEqual(2.995);
  });

  it("as mesmas 48 vagas, e pilar nunca em corredor nem na pista", () => {
    const els = jab.elementosDe("5lados");
    expect(contarVagas(els).total).toBe(48);
    const circ = els.filter((x) => x.type === "corredor" || x.type === "acesso");
    for (const p of els.filter((x) => x.type === "pilar"))
      for (const c of circ) expect(cruza(p, c)).toBe(false);
  });

  it("a versão de 7 lados não mudou: mesmos elementos de antes da de 5 lados", () => {
    expect(jab.elementosDe("7lados")).toEqual(jab.ELEMENTOS);
    expect(jab.fundosDe("7lados")).toBe(jab.FUNDOS);
  });
});
