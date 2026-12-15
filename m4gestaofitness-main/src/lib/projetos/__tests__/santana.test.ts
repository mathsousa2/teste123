import { describe, it, expect } from "vitest";
import type { Elemento } from "@/lib/projetos/vilaprudente";
import { plantaDxf } from "@/lib/projetos/dxf";
import {
  ALTURA_TOTAL,
  AREA_CONSTRUIDA,
  AREA_JARDIM,
  AREA_MEZANINO,
  AREA_TERREO,
  ENTRADA_SUBSOLO as ENTRADA,
  INCLINACAO_MOREIRA,
  KWP,
  MEZANINO,
  PLACA,
  PLACAS,
  RAMPA_PRACA,
  VAGAS_MOREIRA,
  VAGAS_RAMAL,
  elementosDe,
  permeavelDe,
  RECUOS_ACIMA_10M,
  TRANSITO,
  Y_MEZANINO,
  ZONA,
  Z_TELHADO,
  cotaMoreira,
  areaRecepcao,
  AREA_SUBSOLO,
  AREA_TERRENO,
  CHANFRO,
  COLUNAS_SUBSOLO,
  ELEMENTOS,
  ELEMENTOS_SUBSOLO,
  ENTRADA_SUBSOLO,
  FRENTE,
  FUNDOS,
  LOTE,
  PROJECAO,
  RECUOS,
  SUBSOLO,
  VIS_INICIAL,
  X_RAMAL,
  Z_SUBSOLO,
  alternar,
  aplicarVista,
  contarVagas,
  dentro,
  divisaEsquerda,
  medidas,
  medidasTerreno,
  numeros,
  numerosTerreno,
  terreno,
} from "@/lib/projetos/santana";

const so = (k: string) => ELEMENTOS.find((x) => x.kind === k)!;
const r2 = (n: number) => Math.round(n * 100) / 100;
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
const naBorda = (p: [number, number], poly: [number, number][]) =>
  poly.some(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length];
    const dx = bx - ax,
      dy = by - ay;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy) < 0.05;
  });

describe("Santana — terreno da matrícula 128.112", () => {
  it("40 de frente, 50 da frente aos fundos dos dois lados, 26 nos fundos: 1.650 m², como o IPTU", () => {
    expect(AREA_TERRENO).toBe(1650);
    expect(LOTE[1][0] - LOTE[0][0]).toBe(40);
    expect(LOTE[2][0] - LOTE[3][0]).toBe(26);
    expect(LOTE[2][1]).toBe(50);
    expect(divisaEsquerda(50)).toBeCloseTo(14, 9);
  });

  it("o relevo passa nas curvas do GeoSampa (27/11): 743 em x 2,5 … 748 em x 35,9; ~15% na testada", () => {
    for (const [x, z] of [
      [2.5, 743],
      [11.4, 744],
      [18.1, 745],
      [25.1, 746],
      [30.4, 747],
      [35.9, 748],
    ])
      expect(terreno(x, 0) + 749.3).toBeCloseTo(z, 6);
    expect(cotaMoreira(40)).toBeCloseTo(748.75, 6);
    expect(INCLINACAO_MOREIRA).toBeGreaterThan(14.5);
    expect(INCLINACAO_MOREIRA).toBeLessThan(15.5);
    // a Ramal junto da porta fica no nível do térreo, a menos de 60 cm
    for (const y of [0, 7, 14, 21]) expect(Math.abs(terreno(40, y))).toBeLessThan(0.6);
  });

  it("o trânsito: a pista da Moreira do lado do lote sobe para a esquina; a Ramal é mão dupla", () => {
    expect(TRANSITO.moreiraLadoDoLote).toMatch(/subindo/);
    expect(TRANSITO.ramal).toBe("mão dupla");
  });
});

describe("Santana — programa (27/11: 1.155 + 525 m², 10 m)", () => {
  it("térreo de 1.155 m² = a TO de 0,70, a 5 m das duas ruas, encostado no vizinho", () => {
    expect(Math.abs(AREA_TERREO - 1155)).toBeLessThan(0.5);
    expect(AREA_TERREO).toBeLessThanOrEqual(ZONA.to * AREA_TERRENO + 0.5);
    expect(Math.min(...PROJECAO.map(([, y]) => y))).toBe(5);
    expect(Math.max(...PROJECAO.map(([x]) => x))).toBe(35);
    expect(PROJECAO[0][0]).toBeCloseTo(divisaEsquerda(5), 2);
    expect(Math.max(...PROJECAO.map(([, y]) => y))).toBe(FUNDOS);
    for (const p of PROJECAO) expect(dentro(p, RECUOS) || naBorda(p, RECUOS)).toBe(true);
    // a quina cortada da porta
    expect(PROJECAO[1]).toEqual([X_RAMAL - CHANFRO, FRENTE]);
    expect(PROJECAO[2]).toEqual([X_RAMAL, FRENTE + CHANFRO]);
  });

  it("mezanino de 525 m² nos fundos, dentro do térreo", () => {
    expect(Math.abs(AREA_MEZANINO - 525)).toBeLessThan(0.5);
    expect(Math.max(...MEZANINO.map(([, y]) => y))).toBe(FUNDOS);
    expect(Math.min(...MEZANINO.map(([, y]) => y))).toBe(Y_MEZANINO);
    for (const p of MEZANINO) expect(dentro(p, PROJECAO) || naBorda(p, PROJECAO)).toBe(true);
    expect(Math.round(AREA_CONSTRUIDA)).toBe(1680);
  });

  it("10 m de altura: por isso não há recuo do vizinho e dos fundos", () => {
    expect(ALTURA_TOTAL).toBeLessThanOrEqual(ZONA.alturaSemRecuo);
    expect(Z_TELHADO).toBeLessThan(ALTURA_TOTAL);
    // acima de 10 m o contorno seria outro (3 m do vizinho e dos fundos) — é o da página da arquiteta
    expect(Math.max(...RECUOS_ACIMA_10M.map(([, y]) => y))).toBe(47);
  });

  it("recepção de 80 m² na quina, com o núcleo logo atrás", () => {
    const rec = so("recepcao"),
      nuc = so("nucleo");
    expect(Math.abs(areaRecepcao() - 80)).toBeLessThan(0.1);
    expect(rec.x + rec.w).toBe(X_RAMAL);
    expect(rec.y).toBe(FRENTE);
    expect(nuc.y).toBeGreaterThanOrEqual(rec.y + rec.h);
    expect(nuc.y - (rec.y + rec.h)).toBeLessThan(0.5);
    for (const c of cantos(nuc)) expect(dentro(c, PROJECAO) || naBorda(c, PROJECAO)).toBe(true);
    // nenhum pilar fora do prédio
    for (const p of ELEMENTOS.filter((x) => x.type === "pilar"))
      expect(dentro([p.x + p.w / 2, p.y + p.h / 2], PROJECAO)).toBe(true);
  });

  it("a rampa da praça, da esquina até a porta, fica dentro da NBR 9050 (≤ 8,33%)", () => {
    expect(RAMPA_PRACA.pct).toBeLessThanOrEqual(8.33);
    expect(RAMPA_PRACA.pct).toBeGreaterThan(0);
  });

  it("permeável: os recuos em jardim fecham os 20%", () => {
    expect(AREA_JARDIM).toBeGreaterThanOrEqual(ZONA.permeabilidade * AREA_TERRENO);
  });

  it("placas solares: todas dentro do telhado, longe da platibanda, sem se cruzar", () => {
    expect(PLACAS.length).toBeGreaterThan(200);
    expect(KWP).toBeCloseTo((PLACAS.length * 600) / 1000, 6);
    for (const [x, y] of PLACAS)
      for (const c of [
        [x, y],
        [x + PLACA.x, y],
        [x + PLACA.x, y + PLACA.y],
        [x, y + PLACA.y],
      ] as [number, number][])
        expect(dentro(c, PROJECAO)).toBe(true);
    const ret = PLACAS.map(([x, y]) => ({ type: "vaga", kind: "", x, y, w: PLACA.x, h: PLACA.y }) as Elemento);
    for (const a of ret) for (const b of ret) if (a !== b) expect(cruza(a, b)).toBe(false);
  });
});

describe("Santana — subsolo", () => {
  it("começa a 5 m das duas ruas e vai até o vizinho e os fundos: 1.228,5 m²", () => {
    expect(Math.min(...SUBSOLO.map(([, y]) => y))).toBe(5);
    expect(Math.max(...SUBSOLO.map(([x]) => x))).toBe(35);
    expect(AREA_SUBSOLO).toBeCloseTo(1228.5, 6);
    for (const p of SUBSOLO) expect(dentro(p) || naBorda(p, LOTE)).toBe(true);
    for (const el of ELEMENTOS_SUBSOLO)
      for (const c of cantos(el)) expect(dentro(c, SUBSOLO) || naBorda(c, SUBSOLO)).toBe(true);
  });

  it("a entrada fica onde a calçada da Moreira passa na cota do piso (−3,20): sem rampa", () => {
    const [x0, x1] = ENTRADA;
    expect(x1 - x0).toBeCloseTo(5.5, 6);
    const eixo = (x0 + x1) / 2;
    expect(Math.abs(terreno(eixo, 0) - Z_SUBSOLO)).toBeLessThan(0.01);
    // com 19% de rua nesse trecho, as bordas da entrada ficam até ~0,55 m acima/abaixo do piso
    for (const x of [x0, x1]) expect(Math.abs(terreno(x, 0) - Z_SUBSOLO)).toBeLessThanOrEqual(0.55);
    // e fica a mais de 10 m da esquina (semáforo e faixa)
    expect(40 - x1).toBeGreaterThan(10);
  });

  it("os pilares do prédio descem pelos eixos do subsolo e nenhum pilar cai em corredor", () => {
    const sub = ELEMENTOS_SUBSOLO;
    const circ = sub.filter((x) => x.type === "corredor" || x.type === "acesso");
    const pilaresSub = sub.filter((x) => x.type === "pilar");
    for (const p of pilaresSub) for (const c of circ) expect(cruza(p, c)).toBe(false);
    for (const p of ELEMENTOS.filter((x) => x.type === "pilar")) {
      expect(COLUNAS_SUBSOLO.some((c) => Math.abs(p.x + 0.15 - c) < 1e-6)).toBe(true);
      expect(pilaresSub.some((q) => q.x === p.x && q.y === p.y)).toBe(true);
    }
  });

  it("vagas do subsolo cabem, não se cruzam e não cruzam corredor, núcleo nem pilar", () => {
    const vagas = ELEMENTOS_SUBSOLO.filter((x) => x.type === "vaga");
    const outros = ELEMENTOS_SUBSOLO.filter((x) => x.type !== "vaga");
    for (const v of vagas) {
      for (const o of outros) expect(cruza(v, o)).toBe(false);
      for (const w of vagas) if (w !== v) expect(cruza(v, w)).toBe(false);
    }
  });

  it("48 vagas, todas no subsolo, nenhuma travada; nenhuma vaga no térreo (recuos em jardim)", () => {
    const n = contarVagas();
    expect(n.total).toBe(48);
    expect(n.travadas).toBe(0);
    expect(n.subsolo).toBe(48);
    expect(ELEMENTOS.filter((x) => x.type === "vaga")).toHaveLength(0);
  });
});

describe("Santana — números, medidas e camadas", () => {
  it("os números saem com as áreas do programa", () => {
    const n = Object.fromEntries(numeros());
    expect(n["Academia (térreo)"]).toBe("1.155 m²");
    expect(n["· recepção"]).toBe("80 m²");
    expect(n["Mezanino"]).toBe("525 m²");
    expect(n["Academia total"]).toBe("1.680 m²");
    expect(n["Subsolo (garagem)"]).toBe("1.229 m²");
    expect(n["Vagas"]).toBe("48");
    expect(n["Altura"]).toBe("10,00 m");
    expect(n["Outorga onerosa (est.)"]).toMatch(/^R\$ /);
    expect(Object.keys(medidas())).toEqual(["terreno", "recuos", "alturas", "cs", "ct", "cm", "est"]);
    expect(JSON.stringify(medidas()).includes("petshop")).toBe(false);
  });

  it("cota de construção esconde os pavimentos de cima; desligar devolve todos", () => {
    const t = alternar(VIS_INICIAL, "ct", true);
    expect([t.sub, t.lojas, t.mez, t.cob]).toEqual([true, true, false, false]);
    const s = alternar(VIS_INICIAL, "cs", true);
    expect([s.sub, s.lojas, s.mez, s.cob]).toEqual([true, false, false, false]);
    const v = alternar(t, "ct", false);
    expect([v.sub, v.lojas, v.mez, v.cob]).toEqual([true, true, true, true]);
    // religar o mezanino com a cota do térreo ligada desliga a cota
    expect(alternar(t, "mez", true).ct).toBe(false);
    const p = aplicarVista(VIS_INICIAL, "planta");
    expect([p.ct, p.lojas, p.mez]).toEqual([true, true, false]);
    const sb = aplicarVista(VIS_INICIAL, "subsolo");
    expect([sb.cs, sb.est, sb.sub, sb.lojas]).toEqual([true, true, true, false]);
  });

  it("o DXF sai com o lote e o contorno do prédio", () => {
    const dxf = plantaDxf({
      titulo: "Santana",
      elementos: ELEMENTOS,
      lote: LOTE,
      projecao: PROJECAO,
      fundos: FUNDOS,
    });
    expect(dxf).toContain("PROJECAO_ANDARES");
    expect(dxf).toContain(String(FUNDOS));
  });
});

describe("Santana — versão «vagas na Ramal» (27/11)", () => {
  it("vagas de frente na Ramal, no recuo, colado no patamar da porta até a divisa dos fundos: 19", () => {
    expect(VAGAS_RAMAL).toHaveLength(19);
    expect(Math.min(...VAGAS_RAMAL.map((v) => v.y))).toBe(FRENTE + CHANFRO);
    const y0 = Math.min(...VAGAS_RAMAL.map((v) => v.y)),
      y1 = Math.max(...VAGAS_RAMAL.map((v) => v.y + v.h));
    expect(y0).toBeGreaterThanOrEqual(FRENTE + CHANFRO);
    expect(y1).toBeLessThanOrEqual(50);
    expect(50 - y1).toBeLessThan(2.2);
    for (const v of VAGAS_RAMAL) {
      expect(v.x).toBe(X_RAMAL);
      expect(v.x + v.w).toBe(40);
      for (const w of VAGAS_RAMAL) if (w !== v) expect(cruza(v, w)).toBe(false);
    }
    const n = contarVagas("ramal");
    expect([n.total, n.subsolo, n.ramal, n.moreira]).toEqual([77, 48, 19, 10]);
    expect(elementosDe("ramal").length).toBe(ELEMENTOS.length + 19 + 10);
  });

  it("na descida da Moreira: 10 vagas de frente, do vizinho até a praça, sem sobra de grama nem tocar a entrada", () => {
    expect(VAGAS_MOREIRA).toHaveLength(10);
    for (const v of VAGAS_MOREIRA) {
      expect(v.y).toBe(0);
      expect(v.h).toBe(5);
      expect(v.w).toBeGreaterThanOrEqual(2.2);
      expect(v.x).toBeGreaterThanOrEqual(divisaEsquerda(5));
      expect(v.x + v.w <= ENTRADA[0] + 1e-9 || v.x >= ENTRADA[1] - 1e-9).toBe(true);
      expect(v.x + v.w).toBeLessThanOrEqual(X_RAMAL - CHANFRO + 1e-9);
      for (const w of VAGAS_MOREIRA) if (w !== v) expect(cruza(v, w)).toBe(false);
    }
    // os trechos ficam cheios: a vaga encosta na entrada dos dois lados e na praça
    const bordas = VAGAS_MOREIRA.flatMap((v) => [v.x, r2(v.x + v.w)]);
    for (const x of [ENTRADA[0], ENTRADA[1], X_RAMAL - CHANFRO]) expect(bordas).toContain(x);
  });

  it("o permeável cai com as vagas e fica abaixo dos 330: a tela avisa que depende do piso drenante", () => {
    expect(permeavelDe("padrao") - permeavelDe("ramal")).toBeCloseTo([...VAGAS_RAMAL, ...VAGAS_MOREIRA].reduce((s, v) => s + v.w * v.h, 0), 6);
    expect(permeavelDe("padrao") - permeavelDe("ramal")).toBeGreaterThan(330);
    expect(permeavelDe("ramal")).toBeLessThan(330);
    const t = JSON.stringify(medidas("ramal").recuos);
    expect(t).toMatch(/faltam/);
    expect(t).toMatch(/piso drenante/);
    expect(Object.fromEntries(numeros("ramal"))["Vagas"]).toBe("77");
  });
});

describe("Santana — só o terreno (para a arquiteta)", () => {
  it("números e medidas só do lote e da zona, sem nada do estudo", () => {
    const n = Object.fromEntries(numerosTerreno());
    expect(n["Terreno"]).toBe("1.650 m²");
    expect(n["Área computável máx."]).toBe("3.300 m²");
    expect(n["Projeção máx."]).toBe("1.155 m²");
    expect(n["Permeável mín."]).toBe("330 m²");
    const texto = JSON.stringify([numerosTerreno(), medidasTerreno()]);
    for (const palavra of ["vaga", "petshop", "academia", "Subsolo", "subsolo", "mezanino"])
      expect(texto.includes(palavra)).toBe(false);
    expect(Object.keys(medidasTerreno())).toEqual(["terreno", "recuos"]);
  });
});
