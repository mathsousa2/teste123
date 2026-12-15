import { describe, it, expect } from "vitest";
import type { Elemento } from "@/lib/projetos/vilaprudente";
import {
  AFLORAMENTO,
  AREA_ACADEMIA,
  AREA_CONSTRUIDA,
  AREA_MEZANINO,
  AREA_PERMEAVEL,
  AREA_SUBSOLO,
  AREA_TERRENO,
  CONTRAPARTIDA,
  COTA_ZERO,
  DECLIVIDADE_RAMPA,
  FRENTE,
  FUNDOS,
  LAJE_TERREO,
  PROF_MEZANINO,
  MEZANINO,
  FLUXO,
  Y_VAGAS_RUA,
  PERMEAVEL_MINIMO,
  QA_EXIGIDA,
  RECUO_FRONTAL,
  TERREO,
  PROJECAO,
  RAMPA,
  SUBSOLO,
  Y_DENTE,
  ZONA,
  Z_SUBSOLO,
  alternar,
  aplicarVista,
  area,
  contarVagas,
  fundoEm,
  medidas,
  montar,
  numeros,
  terreno,
  VIS_INICIAL,
} from "@/lib/projetos/mercesSubsolo";

const cruza = (a: Elemento, b: Elemento) =>
  a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

describe("Mercês com subsolo — relevo", () => {
  it("o plano do GeoSampa: ~789 na testada, ~784 no fundo, ±0,00 em 789,20", () => {
    expect(COTA_ZERO).toBe(789.2);
    expect(terreno(15, 0) + COTA_ZERO).toBeCloseTo(789.17, 1);
    expect(terreno(0, 53) + COTA_ZERO).toBeCloseTo(783.3, 1);
    expect(terreno(30, 50) + COTA_ZERO).toBeCloseTo(784.1, 1);
  });

  it("o térreo fica a menos de 1 m acima da média das pontas da testada (art. 61)", () => {
    const media = (terreno(0, 0) + terreno(30, 0)) / 2;
    expect(0 - media).toBeLessThanOrEqual(1);
    expect(0 - media).toBeGreaterThanOrEqual(0);
  });
});

describe("Mercês com subsolo — programa do Gustavo (15/10)", () => {
  it("academia de 1.082 m² no térreo (1.087 − 5 do dente de 2,50 livres) e mezanino de 525 m² no fundo (18/10)", () => {
    expect(AREA_ACADEMIA).toBeCloseTo(1082, 6);
    expect(AREA_MEZANINO).toBeCloseTo(525, 6);
    expect(area(PROJECAO)).toBeCloseTo(1082, 6);
  });

  it("elevador e escada do modelo v6 (18/10): elevador à esquerda, escada em U colada à direita, os dois na recepção", async () => {
    const { ELEVADOR, ESCADA, PORTA, RECEPCAO, montar } = await import("@/lib/projetos/mercesSubsolo");
    // 18/10: o núcleo andou 2,27 m para a esquerda, a 30 cm da última catraca (era x 18,75)
    expect([ELEVADOR.x, ELEVADOR.w, ELEVADOR.caixa]).toEqual([16.48, 2.2, 2.4]);
    expect(ELEVADOR.x - (RECEPCAO.catracas[RECEPCAO.catracas.length - 1] + 0.2)).toBeCloseTo(0.3, 9);
    // no Atual o núcleo cabe na fileira da frente (4,50): escada 9 + 9, patamar de 1,04 (18/10)
    expect([ESCADA.x, ESCADA.w, ESCADA.h]).toEqual([18.68, 2.5, 3.28]);
    expect(ESCADA.x).toBeCloseTo(ELEVADOR.x + ELEVADOR.w, 9);
    expect(ESCADA.y - FRENTE).toBeCloseTo(1.2, 9);
    expect(ELEVADOR.y - FRENTE).toBeCloseTo(2.08, 9);
    expect(ESCADA.y + ESCADA.h).toBeLessThanOrEqual(FRENTE + 4.5 + 1e-9);
    expect(ELEVADOR.y + ELEVADOR.caixa).toBeLessThanOrEqual(FRENTE + 4.5 + 1e-9);
    expect(ESCADA.espelhos * 0.1778).toBeCloseTo(3.2, 2);
    expect(ESCADA.patamar).toBeGreaterThanOrEqual(1.02);
    // a recepção, medida (era 42,67 até o núcleo andar para a catraca)
    expect(montar("atual").AREA_RECEPCAO).toBeCloseTo(30.3464, 3);
    // dentro da recepção (entre os vidros), à direita da porta e fora do mezanino
    expect(ESCADA.x + ESCADA.w).toBeCloseTo(RECEPCAO.x1, 9);
    expect(PORTA.x).toBeGreaterThan(RECEPCAO.x0);
    expect(PORTA.x).toBeLessThan(ELEVADOR.x);
    expect(ESCADA.y + ESCADA.h).toBeLessThan(Y_DENTE);
    expect(ESCADA.x + ESCADA.w).toBeLessThan(RAMPA.x0);
    // no Ampliado (onde o modelo foi desenhado) a escada começa na linha da fileira 3
    const A = montar("ampliado");
    expect(A.ESCADA.y).toBeCloseTo(A.FILEIRAS.f3, 9);
  });

  it("o mezanino é um L (18/10): de divisa a divisa no fundo e o braço de 5,00 sobre o dente, 525 m²", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    expect(MEZANINO).toHaveLength(6);
    const xs = MEZANINO.map(([x]) => x),
      ys = MEZANINO.map(([, y]) => y);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 30]);
    expect(Math.max(...ys)).toBeCloseTo(FUNDOS, 6);
    // o braço desce até o dente; a borda da frente recua 1,38 (Atual) e 2,70 (Ampliado)
    expect(Math.min(...ys)).toBeCloseTo(Y_DENTE, 9);
    expect(FUNDOS - PROF_MEZANINO).toBeCloseTo(33.88, 9);
    for (const [v, recuo] of [
      ["atual", 1.38],
      ["ampliado", 2.7],
    ] as const) {
      const P = montar(v);
      expect(P.AREA_MEZANINO).toBeCloseTo(525, 9);
      expect(P.Y_BORDA_FUNDO - 32.5).toBeCloseTo(recuo, 9);
      // nos dois, a borda fica a 22,28 da fachada
      expect(P.Y_BORDA_FUNDO - P.FRENTE).toBeCloseTo(22.28, 9);
    }
    expect(Y_DENTE).toBeGreaterThan(FRENTE);
  });

  it("TO no máximo (0,70); com o mezanino de 525 o CA passa do básico — 53 m² de outorga", () => {
    expect(AREA_ACADEMIA / AREA_TERRENO).toBeLessThanOrEqual(ZONA.to);
    expect(AREA_ACADEMIA / AREA_TERRENO).toBeGreaterThan(0.69);
    expect(AREA_CONSTRUIDA).toBeCloseTo(1607, 6);
    expect(AREA_CONSTRUIDA / AREA_TERRENO).toBeGreaterThan(1);
    expect(CONTRAPARTIDA.excedente).toBeCloseTo(53, 6);
    expect(Math.round(CONTRAPARTIDA.total)).toBe(40314);
  });

  it("o prédio encostado no fundo (canto da divisa direita) e a fachada atrás do recuo de 5 m", () => {
    expect(RECUO_FRONTAL).toBe(5);
    expect(FUNDOS).toBe(fundoEm(30));
    expect(FUNDOS).toBeLessThanOrEqual(fundoEm(0));
    expect(FRENTE).toBeCloseTo(11.6, 6);
    const r = Object.fromEntries(medidas().recuos[1].map(([a, , d]) => [a, d]));
    expect(r["Laterais"]).toContain("art. 66, II");
    expect(r["Fundos"]).toContain("art. 66, II");
  });
});

describe("Mercês com subsolo — frente e permeável", () => {
  it("permeável: só a sobra do fundo (o jardim saiu) — abaixo do mínimo, e a medida avisa", () => {
    expect(AREA_PERMEAVEL).toBeCloseTo(AREA_TERRENO - 30 * FUNDOS, 6);
    expect(AREA_PERMEAVEL).toBeLessThan(PERMEAVEL_MINIMO);
    expect(AREA_SUBSOLO + AREA_PERMEAVEL).toBeLessThanOrEqual(AREA_TERRENO);
    expect(medidas().recuos[1].find(([a]) => a === "Permeabilidade")![2]).toContain("⚠️");
    expect(QA_EXIGIDA).toBeGreaterThan(ZONA.qaMinimo);
  });

  it("na frente: pátio de manobra, 10 vagas a 1,50 m da academia, calçada de 1,50 e a faixa até a porta", () => {
    const rua = TERREO.filter((x) => x.type === "vaga");
    expect(rua).toHaveLength(10);
    for (const v of rua) {
      expect(v.y).toBeCloseTo(Y_VAGAS_RUA, 9);
      expect(v.y + v.h).toBeCloseTo(FRENTE - 1.5, 9);
    }
    const patio = TERREO.find((x) => x.kind === "patio")!;
    expect(patio.y).toBe(0);
    expect(patio.h).toBeGreaterThanOrEqual(5);
    expect(patio.y + patio.h).toBeCloseTo(Y_VAGAS_RUA, 9);
    const calcada = TERREO.find((x) => x.kind === "calcada")!;
    expect(calcada.h).toBe(1.5);
    const faixa = TERREO.find((x) => x.type === "pedestre" && x.kind === "")!;
    expect(faixa.w).toBe(1.5);
    expect(faixa.y + faixa.h).toBeCloseTo(calcada.y, 9);
    for (const v of rua) expect(cruza(v, faixa)).toBe(false);
    for (let i = 0; i < rua.length; i++) for (let j = i + 1; j < rua.length; j++) expect(cruza(rua[i], rua[j])).toBe(false);
  });
});

describe("Mercês com subsolo — subsolo e rampa", () => {
  it("permeável: só a sobra do fundo (o jardim saiu) — abaixo do mínimo, e a medida avisa", () => {
    expect(AREA_PERMEAVEL).toBeCloseTo(AREA_TERRENO - 30 * FUNDOS, 6);
    expect(AREA_PERMEAVEL).toBeLessThan(PERMEAVEL_MINIMO);
    expect(AREA_SUBSOLO + AREA_PERMEAVEL).toBeLessThanOrEqual(AREA_TERRENO);
    expect(medidas().recuos[1].find(([a]) => a === "Permeabilidade")![2]).toContain("⚠️");
    expect(QA_EXIGIDA).toBeGreaterThan(ZONA.qaMinimo);
  });

  it("entrada e rampa de 5,00 m (mão dupla); fluxo de pico bem abaixo da capacidade", () => {
    expect(RAMPA.x1 - RAMPA.x0).toBe(5);
    expect(FLUXO.entradasHora).toBe(Math.round(58 / 1.25));
    expect(FLUXO.rampaHora).toBe(Math.round(48 / 1.25));
    expect(FLUXO.ocupacao).toBeLessThan(0.5);
    // o corredor 1, pela passagem da esquerda, é o caminho mais longo
    expect(FLUXO.ate.c1).toBeGreaterThan(FLUXO.ate.c3);
    expect(FLUXO.ate.c3).toBeGreaterThan(FLUXO.ate.c2);
    expect(FLUXO.entradaAteSubsolo).toBeCloseTo(FRENTE + 16, 9);
  });

  it("rampa de 16 m a 20%, e a academia só passa por cima dela com 2,50 m livres", () => {
    expect(RAMPA.y1 - RAMPA.y0).toBe(16);
    expect(DECLIVIDADE_RAMPA).toBeCloseTo(0.2, 9);
    const zRampa = (y: number) => -DECLIVIDADE_RAMPA * (y - RAMPA.y0);
    expect(-LAJE_TERREO - zRampa(Y_DENTE)).toBeCloseTo(2.5, 9);
    expect(zRampa(RAMPA.y1)).toBeCloseTo(Z_SUBSOLO, 9);
  });

  it("o subsolo aflora menos de 6 m no fundo (art. 68: sem recuo)", () => {
    expect(AFLORAMENTO).toBeGreaterThan(3);
    expect(AFLORAMENTO).toBeLessThan(6);
  });

  it("58 vagas: 10 da rua e 48 no subsolo (pilares, passagem de 4,60 e o núcleo dentro da fileira, 18/10), 4 de idoso", () => {
    const n = contarVagas();
    // 42 até 17/10; 40 com o núcleo do modelo v6; 43 com os pilares; 45 com a passagem de 4,60; 48 com o núcleo fora do corredor 1
    expect(n.subsolo).toBe(48);
    expect(n.rua).toBe(10);
    expect(n.total).toBe(58);
    expect(n.idoso).toBe(4);
  });

  it("nada se sobrepõe, e tudo fica debaixo da academia", () => {
    const solidos = SUBSOLO.filter((x) => x.type !== "pilar");
    for (let i = 0; i < solidos.length; i++)
      for (let j = i + 1; j < solidos.length; j++)
        expect(cruza(solidos[i], solidos[j]), `${JSON.stringify(solidos[i])} × ${JSON.stringify(solidos[j])}`).toBe(false);
    for (const x of SUBSOLO) {
      expect(x.x).toBeGreaterThanOrEqual(0);
      expect(x.x + x.w).toBeLessThanOrEqual(30 + 1e-6);
      expect(x.y).toBeGreaterThanOrEqual(FRENTE - 1e-6);
      expect(x.y + x.h).toBeLessThanOrEqual(FUNDOS + 1e-6);
    }
  });

  it("o hall do elevador e da escada chega num corredor, nas duas versões", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    for (const v of ["atual", "ampliado"] as const) {
      const P = montar(v);
      const hall = P.SUBSOLO.filter((x) => x.kind === "hall");
      expect(hall.length).toBeGreaterThan(0);
      const corredores = P.SUBSOLO.filter((x) => x.type === "corredor");
      // a passagem ao lado da escada encosta num corredor; entre ela e a rampa, a vaga nova
      const passagem = hall.find((h) => h.x >= P.ESCADA.x + P.ESCADA.w - 1e-6)!;
      expect(passagem.x).toBeCloseTo(P.ESCADA.x + P.ESCADA.w, 9);
      expect(passagem.w).toBeCloseTo(1.55, 9);
      const vagaRampa = P.SUBSOLO.find((x) => x.type === "vaga" && x.x > passagem.x && x.x < P.RAMPA.x0 && x.y === passagem.y - (P.ESCADA.y - x.y))!;
      expect(vagaRampa).toBeDefined();
      expect(vagaRampa.x + vagaRampa.w).toBeLessThanOrEqual(P.RAMPA.x0);
      expect(corredores.some((c) => Math.abs(c.y - (passagem.y + passagem.h)) < 1e-6 && c.x < passagem.x + passagem.w && c.x + c.w > passagem.x), v).toBe(true);
    }
  });

  it("pilar não cai em vaga nem corredor (o da beira da pista fica 30 cm dentro dela); vaga não fica embaixo da rampa", () => {
    const pilares = SUBSOLO.filter((x) => x.type === "pilar");
    expect(pilares.length).toBeGreaterThan(0);
    for (const p of pilares)
      for (const x of SUBSOLO.filter((x) => x.type !== "pilar" && x.type !== "ambiente" && x.type !== "acesso"))
        expect(cruza(p, x), `${JSON.stringify(p)} × ${JSON.stringify(x)}`).toBe(false);
    // na pista, só na beira: 30 cm
    for (const p of pilares.filter((p) => p.x >= RAMPA.x0 - 1e-6)) expect(p.x + p.w - RAMPA.x0).toBeLessThanOrEqual(0.3 + 1e-9);
    const rampa: Elemento = { type: "acesso", kind: "", x: RAMPA.x0, y: RAMPA.y0, w: RAMPA.x1 - RAMPA.x0, h: RAMPA.y1 - RAMPA.y0 };
    for (const v of SUBSOLO.filter((x) => x.type === "vaga" || x.type === "corredor"))
      expect(cruza(v, rampa), JSON.stringify(v)).toBe(false);
  });

  it("toda vaga abre para um corredor ou para a pista", () => {
    const circ = SUBSOLO.filter((x) => x.type === "corredor" || x.type === "acesso");
    for (const v of SUBSOLO.filter((x) => x.type === "vaga")) {
      const frente = { ...v, y: v.y - 0.5, h: 0.5 },
        tras = { ...v, y: v.y + v.h, h: 0.5 };
      expect(circ.some((c) => cruza(c, frente) || cruza(c, tras)), JSON.stringify(v)).toBe(true);
    }
  });
});

describe("Mercês com subsolo — tela", () => {
  it("os números batem com a planta", () => {
    const m = Object.fromEntries(numeros());
    expect(m["Terreno"]).toBe("1.554 m²");
    expect(m["Academia (térreo)"]).toBe("1.082 m²");
    expect(m["Mezanino"]).toBe("525 m²");
    expect(m["Vagas"]).toBe("58");
    expect(m["· no subsolo"]).toBe("48");
    expect(m["Pé-direito"]).toBe("10,00 m");
    expect(Object.keys(medidas())).toEqual(["terreno", "recuos", "alturas", "ct", "cm", "est"]);
  });

  it("a planta mostra só o subsolo; ligar a fachada desliga a cota do subsolo", () => {
    const p = aplicarVista(VIS_INICIAL, "planta");
    expect(p.est).toBe(true);
    expect([p.sub, p.terreo, p.mez, p.casca, p.cob]).toEqual([true, false, false, false, false]);
    const n = alternar(p, "casca", true);
    expect(n.est).toBe(false);
  });
});

describe("Mercês com subsolo — versão ampliada (subsolo até o alinhamento, rampa depois do patamar)", () => {
  it("mesma academia, rampa a 5 m da rua, subsolo do alinhamento ao fundo", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    const P = montar("ampliado");
    expect(P.AREA_ACADEMIA).toBeCloseTo(1082, 6);
    expect(P.AREA_MEZANINO).toBeCloseTo(525, 6);
    expect(P.RAMPA.y0).toBe(5);
    expect(P.RAMPA.y1 - P.RAMPA.y0).toBe(16);
    expect(P.Y_SUBSOLO).toBeCloseTo(0.3, 9);
    expect(P.FRENTE).toBeGreaterThan(P.RAMPA.y0);
    expect(P.Y_DENTE).toBeGreaterThanOrEqual(P.FRENTE);
  });

  it("69 vagas livres (59 no subsolo + 10 da rua) e 11 travadas no fundo (pilares e passagem, 18/10)", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    const n = montar("ampliado").contarVagas();
    expect(n.subsolo).toBe(59);
    expect(n.rua).toBe(10);
    expect(n.total).toBe(69);
    expect(n.travadas).toBe(11);
  });

  it("nada se sobrepõe, pilar fora de vaga e corredor, núcleo debaixo da academia e fora do mezanino", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    const P = montar("ampliado");
    const solidos = P.SUBSOLO.filter((x) => x.type !== "pilar");
    for (let i = 0; i < solidos.length; i++)
      for (let j = i + 1; j < solidos.length; j++) expect(cruza(solidos[i], solidos[j])).toBe(false);
    for (const p of P.SUBSOLO.filter((x) => x.type === "pilar"))
      for (const x of P.SUBSOLO.filter((x) => x.type !== "pilar" && x.type !== "ambiente" && x.type !== "acesso"))
        expect(cruza(p, x)).toBe(false);
    expect(P.NUCLEO.y).toBeGreaterThanOrEqual(P.FRENTE);
    expect(P.ELEVADOR.y + P.ELEVADOR.caixa).toBeLessThan(P.Y_DENTE + 1);
    // toda vaga livre abre para corredor ou pista; as travadas ficam atrás de uma livre
    const circ = P.SUBSOLO.filter((x) => x.type === "corredor" || x.type === "acesso");
    for (const v of P.SUBSOLO.filter((x) => x.type === "vaga" && x.kind !== "presa")) {
      const frente = { ...v, y: v.y - 0.5, h: 0.5 },
        tras = { ...v, y: v.y + v.h, h: 0.5 };
      expect(circ.some((c) => cruza(c, frente) || cruza(c, tras)), JSON.stringify(v)).toBe(true);
    }
    // nenhum corredor debaixo da rampa
    const rampa: Elemento = { type: "acesso", kind: "", x: P.RAMPA.x0, y: P.RAMPA.y0, w: 5, h: 16 };
    for (const c of P.SUBSOLO.filter((x) => x.type === "corredor" || x.type === "vaga")) expect(cruza(c, rampa)).toBe(false);
  });
});

describe("Mercês com subsolo — mezanino e escada (16/10)", () => {
  it("mezanino só a laje, no fundo, 525 m² nas duas versões, com pilares debaixo dele", async () => {
    const M = await import("@/lib/projetos/mercesSubsolo");
    for (const v of ["atual", "ampliado"] as const) {
      const P = M.montar(v) as Record<string, unknown> & ReturnType<typeof M.montar>;
      expect(P.AREA_MEZANINO).toBeCloseTo(525, 6);
      expect(P.FUNDOS - P.Y_BORDA_FUNDO).toBeCloseTo(P.PROF_MEZANINO, 9);
      expect(P.Y_BORDA_FUNDO).toBeGreaterThan(P.Y_DENTE);
      // pilar fora das salas, do corredor e da passagem (na parede entre corredor e salas vale)
      for (const [x, y] of P.PILARES_MEZ)
        for (const r of [...P.SALAS_MEZ, P.PASSAGEM_MEZ])
          expect(x - 0.15 >= r.x + r.w - 1e-9 || x + 0.15 <= r.x + 1e-9 || y - 0.15 >= r.y + r.h - 1e-9 || y + 0.15 <= r.y + 1e-9 || Math.abs(y - r.y) < 1e-9).toBe(true);
      for (const [x, y] of P.PILARES_MEZ) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(30);
        // dentro do L: na parte principal ou no braço
        expect(y).toBeLessThan(P.FUNDOS);
        expect(y > P.Y_BORDA_FUNDO || (x > P.RAMPA.x0 && y > P.Y_DENTE)).toBe(true);
      }
    }
  });

  it("as salas do mezanino têm as medidas do Gustavo, não se cruzam, cabem nele e abrem no corredor de 2,00", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    for (const v of ["atual", "ampliado"] as const) {
      const P = montar(v);
      const S = Object.fromEntries(P.SALAS_MEZ.map((s) => [s.k, s]));
      const a = (k: string) => S[k].w * S[k].h;
      expect([a("fitness"), a("vest_f"), a("vest_m"), a("recovery"), a("copa"), a("escritorio"), a("dml")]).toEqual([
        140, 50, 50, 30, 10, 6, 6,
      ]);
      expect([S.fitness.w, S.fitness.h]).toEqual([17.5, 8]);
      // 158: 2 m² abaixo dos 160, por causa da passagem de 2,00 até as salas do braço (Gustavo aprovou)
      expect(P.AREA_CARDIO).toBeCloseTo(158.33, 2);
      expect(P.PASSAGEM_MEZ.w).toBe(2);
      expect(P.CORREDOR_MEZ.h).toBe(2);
      expect(P.CORREDOR_MEZ.w).toBe(30);
      const yb = P.Y_BORDA_FUNDO;
      for (const s of P.SALAS_MEZ) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w).toBeLessThanOrEqual(30 + 1e-9);
        expect(s.y + s.h).toBeLessThanOrEqual(P.FUNDOS + 1e-9);
        const c = P.CORREDOR_MEZ,
          q = P.PASSAGEM_MEZ;
        if (s.porta === "corredor") {
          // na parte principal, encostada no corredor (por cima ou por baixo)
          expect(s.y).toBeGreaterThanOrEqual(yb - 1e-9);
          expect(Math.abs(s.y - (c.y + c.h)) < 1e-9 || Math.abs(s.y + s.h - c.y) < 1e-9, s.k).toBe(true);
        } else {
          // no braço, encostada na passagem, do dente para trás
          expect(s.x).toBeCloseTo(q.x + q.w, 9);
          expect(s.y).toBeGreaterThanOrEqual(P.Y_DENTE - 1e-9);
          expect(s.y + s.h).toBeLessThanOrEqual(Math.min(yb, q.y + q.h) + 1e-9);
        }
        for (const t of P.SALAS_MEZ)
          if (t !== s)
            expect(s.x < t.x + t.w - 1e-9 && s.x + s.w > t.x + 1e-9 && s.y < t.y + t.h - 1e-9 && s.y + s.h > t.y + 1e-9).toBe(false);
      }
      // a escada chega no cardio, fora das salas
      const E = P.ESCADA_MEZ;
      for (const s of P.SALAS_MEZ) expect(E.xTopo + E.larg <= s.x || E.xTopo >= s.x + s.w || s.y > yb + 0.01).toBe(true);
    }
  });

  it("paredes das salas (18/10): vestiários em alvenaria de 0,15, o resto em drywall de 0,10", async () => {
    const { montar, ESPESSURA_PAREDE } = await import("@/lib/projetos/mercesSubsolo");
    expect(ESPESSURA_PAREDE).toEqual({ alvenaria: 0.15, drywall: 0.1 });
    for (const s of montar("atual").SALAS_MEZ)
      expect(s.parede, s.k).toBe(s.k.startsWith("vest_") ? "alvenaria" : "drywall");
  });

  it("escada em U com 1,50 (18/10): patamar de virada da largura dela, no meio da fachada, encostada na borda, degraus de norma", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    for (const v of ["atual", "ampliado"] as const) {
      const P = montar(v, "u");
      const E = P.ESCADA_MEZ;
      expect(E.tipo).toBe("u");
      expect(E.larg).toBe(1.5);
      expect(E.patamar).toBeGreaterThanOrEqual(E.larg);
      expect(E.y0 + E.patamar + E.lance).toBeCloseTo(P.Y_BORDA_FUNDO, 9);
      expect([E.w, E.h]).toEqual([3.1, E.lance + E.patamar]);
      // centrada no meio da fachada (x 0–25), não do lote
      expect(E.x0 + E.w / 2).toBeCloseTo(P.RAMPA.x0 / 2, 9);
      // nenhum pilar da borda no caminho de quem entra no primeiro lance nem na chegada
      for (const [x, y] of P.PILARES_MEZ.filter(([, y]) => y < P.Y_BORDA_FUNDO + 1 && y > P.Y_BORDA_FUNDO))
        expect(x + 0.15 <= E.x0 || x - 0.15 >= E.x0 + E.w, String([x, y])).toBe(true);
      expect(E.xTopo + E.larg).toBeLessThan(P.RAMPA.x0);
      expect(E.y0).toBeGreaterThan(P.Y_DENTE);
    }
    const E = montar("atual").ESCADA_MEZ;
    expect(E.espelho * E.espelhos).toBeCloseTo(5, 9);
    const blondel = 2 * E.espelho + E.piso;
    expect(blondel).toBeGreaterThanOrEqual(0.63);
    expect(blondel).toBeLessThanOrEqual(0.65);
  });

  it("escada reta (18/10, a de menor área): na parede esquerda, chega no canto da borda, o recovery abre caminho", async () => {
    const { montar } = await import("@/lib/projetos/mercesSubsolo");
    for (const v of ["atual", "ampliado"] as const) {
      const P = montar(v, "reta"),
        U = montar(v, "u");
      const E = P.ESCADA_MEZ;
      expect(E.tipo).toBe("reta");
      expect(E.larg).toBe(1.5);
      // menor área que a em U
      expect(E.w * E.h).toBeLessThan(U.ESCADA_MEZ.w * U.ESCADA_MEZ.h);
      expect(E.y0 + E.h).toBeCloseTo(P.Y_BORDA_FUNDO, 9);
      expect(E.x0).toBeGreaterThanOrEqual(0.2);
      expect(E.y0).toBeGreaterThan(P.FRENTE + 5);
      // a chegada (x da escada, na borda) tem passagem até o corredor: nenhuma sala na frente dela
      const c = P.CORREDOR_MEZ;
      for (const s of P.SALAS_MEZ)
        expect(s.x >= E.x0 + E.larg || s.x + s.w <= E.x0 || s.y >= c.y + c.h || s.y + s.h <= P.Y_BORDA_FUNDO, s.k).toBe(true);
      // e nada muda nas áreas
      expect(P.AREA_CARDIO).toBeCloseTo(U.AREA_CARDIO, 9);
      for (const [x] of P.PILARES_MEZ.filter(([, y]) => y < P.Y_BORDA_FUNDO + 1))
        expect(x + 0.15 <= E.x0 || x - 0.15 >= E.x0 + E.larg).toBe(true);
    }
  });

  // a versão mais perto da rua (padrão desde 18/10): no Atual a fachada anda 5 m, no Ampliado vem
  // até 6,50 (calçada de 1,50); a academia guarda a área e o subsolo acaba junto com o prédio
  it("versão à frente: fachada perto da rua, mesma academia, vagas da frente sem pátio", async () => {
    const { montar, VERSAO_PADRAO } = await import("@/lib/projetos/mercesSubsolo");
    // 19/10: o «dente 6,00 em L» virou o padrão (antes era a «atual-frente», o «Atual»)
    expect(VERSAO_PADRAO).toBe("ampliado-d600-l");
    for (const [base, sim, frente, fundos, vagas, travadas, permeavel] of [
      ["atual", "atual-frente", 6.6, 45, 58, 0, 204],
      ["ampliado", "ampliado-frente", 6.5, 44.65, 69, 0, 215],
    ] as const) {
      const B = montar(base),
        S = montar(sim);
      expect(S.FRENTE).toBeCloseTo(frente, 9);
      expect(S.FUNDOS).toBe(fundos);
      expect(Math.round(S.AREA_ACADEMIA)).toBe(Math.round(B.AREA_ACADEMIA));
      expect(S.AREA_MEZANINO).toBeCloseTo(B.AREA_MEZANINO, 6);
      expect(S.FRENTE).toBeGreaterThanOrEqual(S.RECUO_FRONTAL);
      // sem pátio: as vagas encostam no alinhamento e a calçada fica com o resto
      expect(S.TERREO.some((e) => e.kind === "patio")).toBe(false);
      expect(S.Y_VAGAS_RUA).toBe(0);
      expect(S.CALCADA_FACHADA).toBeCloseTo(S.FRENTE - 5, 9);
      const n = S.contarVagas();
      expect(n.total).toBe(vagas);
      expect(n.travadas).toBe(travadas);
      expect(Math.round(S.AREA_PERMEAVEL)).toBe(permeavel);
      // o subsolo cabe no prédio e nada passa da parede do fundo
      for (const e of S.SUBSOLO) expect(e.y + e.h, `${e.type} ${e.kind}`).toBeLessThanOrEqual(S.FUNDOS + 1e-6);
      // totem e portal desligados por enquanto (Gustavo, 18/10), nas simulações e nas publicadas
      expect(S.TOTEM).toBeNull();
      expect(S.PORTAL).toBeNull();
      expect(B.TOTEM).toBeNull();
      expect(B.PORTAL).toBeNull();
    }
    // no Ampliado o núcleo recua para a fileira 2 e o hall sai direto no corredor 1
    const A = montar("ampliado-frente");
    expect(A.ESCADA.y).toBe(A.FILEIRAS.f2);
    expect(A.ESCADA.y).toBeGreaterThan(A.FILEIRAS.c1 + 5 - 1e-6);
    expect(A.CORREDOR_HALL).toBe(1);
  });
});

describe("Mercês com subsolo — recuo de 5 m, entrada de 5,50 e fundo aberto (20/10)", () => {
  it("nas duas «Padrão» o subsolo começa a 5,00 m do alinhamento e nada dele fica no recuo", () => {
    for (const v of ["ampliado-d600", "ampliado-d600-l"] as const) {
      const S = montar(v);
      expect(S.RECUO_SUBSOLO).toBe(true);
      expect(S.TEM_F1).toBe(false);
      // a face de fora da contenção (40 cm) fica no recuo de 5 m
      expect(S.Y_SUBSOLO - 0.4).toBeCloseTo(S.RECUO_FRONTAL, 9);
      for (const e of S.SUBSOLO) expect(e.y, `${v} ${e.type} ${e.kind}`).toBeGreaterThanOrEqual(S.Y_SUBSOLO - 1e-6);
      // o corredor 1 encosta na contenção, com os 5,00 dele
      expect(S.FILEIRAS.c1).toBeCloseTo(S.Y_SUBSOLO, 9);
      expect(S.FILEIRAS.f2 - S.FILEIRAS.c1).toBeCloseTo(5, 9);
      // a rampa começa a 4,00 m do alinhamento (COE, Anexo I, 8.3)
      expect(S.RAMPA.y0).toBeGreaterThanOrEqual(4);
      // a entrada: 5,50 livres entre a parede da rampa e a da divisa (20 cm)
      expect(S.RAMPA.x1 - S.RAMPA.x0 - 0.2).toBeCloseTo(5.5, 9);
      // nenhuma vaga invade a rampa
      for (const e of S.SUBSOLO.filter((x) => x.type === "vaga" && x.y < S.RAMPA.y1))
        expect(e.x + e.w, `${v} vaga em x ${e.x}`).toBeLessThanOrEqual(S.RAMPA.x0 - 0.2 + 1e-6);
      expect(Math.round(S.AREA_ACADEMIA)).toBe(1082);
    }
  });

  it("as duas «Padrão» abrem o fundo, sem pavimentar: a faixa de trás fica em terra", () => {
    for (const v of ["ampliado-d600", "ampliado-d600-l"] as const) {
      const S = montar(v);
      expect(S.FUNDO_ABERTO).toBe(true);
      expect(S.TEM_F7).toBe(false);
      expect(S.contarVagas()).toEqual({ total: 58, subsolo: 48, travadas: 0, rua: 10, idoso: 4 });
      // nenhuma vaga passa dos fundos do prédio
      for (const e of S.SUBSOLO.filter((x) => x.type === "vaga")) expect(e.y + e.h).toBeLessThanOrEqual(S.FUNDOS - 0.2 + 1e-6);
      expect(S.AREA_PERMEAVEL).toBeCloseTo(S.AREA_FUNDO, 9);
      expect(S.AREA_PERMEAVEL).toBeGreaterThan(0);
    }
  });

  it("as outras versões não mudam", () => {
    const esperado: Record<string, [number, number]> = {
      "atual-frente": [58, 0],
      "ampliado-frente": [69, 0],
      atual: [58, 0],
      ampliado: [69, 11],
    };
    for (const [v, [total, travadas]] of Object.entries(esperado)) {
      const S = montar(v as Parameters<typeof montar>[0]);
      expect(S.RECUO_SUBSOLO).toBe(false);
      expect(S.FUNDO_ABERTO).toBe(false);
      expect(S.RAMPA.x0).toBe(25);
      const n = S.contarVagas();
      expect([n.total, n.travadas], v).toEqual([total, travadas]);
    }
  });
});
