import { describe, expect, it } from "vitest";
import {
  areaDoPonto,
  m2Liquido,
  sugerirCirculacao,
  caminhoDosPontos,
  chaveZeloDoLugar,
  erroDaForma,
  grudar,
  m2DaForma,
  pontoNaForma,
  pontosDoCaminho,
  sugerirArea,
  type Pt,
} from "./plantas";

const ret = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

describe("plantas: quadro do Zelo", () => {
  it("chave do Zelo por nível e mezanino", () => {
    expect(chaveZeloDoLugar(0, false)).toBe("terreo");
    expect(chaveZeloDoLugar(-1, false)).toBe("subsolo");
    expect(chaveZeloDoLugar(1, false)).toBe("piso1");
    expect(chaveZeloDoLugar(0, true)).toBe("mezanino");
    expect(chaveZeloDoLugar(-2, false)).toBeNull();
  });
  it("lê o caminho da zona do Zelo e fecha sem repetir o primeiro ponto", () => {
    expect(pontosDoCaminho("M 1.8 1.8 L 144.8 1.8 L 144.8 134.9 Z")).toEqual([
      [1.8, 1.8],
      [144.8, 1.8],
      [144.8, 134.9],
    ]);
    expect(pontosDoCaminho("M0 0L10 0L10 10L0 0")).toHaveLength(3);
    expect(caminhoDosPontos(ret(0, 0, 10, 10))).toBe("M0 0L10 0L10 10L0 10Z");
  });
  it("m²: 10 dm = 1 m", () => {
    expect(m2DaForma(ret(0, 0, 100, 50))).toBe(50);
    expect(m2DaForma(ret(0, 0, 10, 10))).toBe(1);
  });
});

describe("plantas: área de cada ponto", () => {
  const salao = { areaId: "musc", pontos: ret(0, 0, 200, 100) };
  const sala = { areaId: "sala1", pontos: ret(10, 10, 50, 50) };
  const solta = { areaId: null, pontos: ret(60, 60, 90, 90) };
  it("ponto dentro e fora", () => {
    expect(pontoNaForma(5, 5, salao.pontos)).toBe(true);
    expect(pontoNaForma(205, 5, salao.pontos)).toBe(false);
  });
  it("a forma mais justa ganha (sala dentro do salão)", () => {
    expect(areaDoPonto(20, 20, [salao, sala])).toBe("sala1");
    expect(areaDoPonto(150, 50, [salao, sala])).toBe("musc");
  });
  it("forma sem área não conta; fora de tudo = null", () => {
    expect(areaDoPonto(70, 70, [solta])).toBeNull();
    expect(areaDoPonto(70, 70, [salao, solta])).toBe("musc");
    expect(areaDoPonto(500, 500, [salao])).toBeNull();
  });
});

describe("plantas: forma válida", () => {
  it("pede 3 pontos e meio metro quadrado", () => {
    expect(erroDaForma([[0, 0], [10, 0]])).toMatch(/3 pontos/);
    expect(erroDaForma(ret(0, 0, 5, 5))).toMatch(/pequena/);
    expect(erroDaForma(ret(0, 0, 10, 10))).toBeNull();
  });
  it("gruda na ponta da parede perto; longe, arredonda a meio decímetro", () => {
    expect(grudar([10.7, 20.2], [[10, 20]])).toEqual([10, 20]);
    expect(grudar([30.26, 40.74], [[10, 20]])).toEqual([30.5, 40.5]);
  });
});

describe("plantas: sugestão de área pela zona do Zelo", () => {
  const areas = [
    { id: "rec", nome: "Entrada / Recepção" },
    { id: "vf", nome: "Vestiário feminino" },
    { id: "vm", nome: "Vestiário masculino" },
    { id: "mus", nome: "Musculação" },
  ];
  it("nome igual sem acento e caixa", () => {
    expect(sugerirArea("VESTIÁRIO FEMININO", areas)).toBe("vf");
    expect(sugerirArea("MUSCULAÇÃO", areas)).toBe("mus");
  });
  it("palavra que só uma área tem", () => {
    expect(sugerirArea("RECEPÇÃO", areas)).toBe("rec");
  });
  it("ambíguo ou sem par não sugere", () => {
    expect(sugerirArea("VESTIÁRIO", areas)).toBeNull();
    expect(sugerirArea("ESCADA FUNDOS", areas)).toBeNull();
  });
});

describe("escada e elevador do prédio na planta (0242)", () => {
  const itens = [
    { id: "e1", tipo: "escada" as const, nome: "Central" },
    { id: "e2", tipo: "escada" as const, nome: "Fundos" },
    { id: "v1", tipo: "elevador" as const, nome: null },
  ];
  it("o contorno sugere a escada pelo nome, ou a única do lugar", () => {
    expect(sugerirCirculacao("ESCADA (CENTRAL)", itens)).toBe("e1");
    expect(sugerirCirculacao("ESCADA (FUNDOS)", itens)).toBe("e2");
    expect(sugerirCirculacao("ESCADA RECEPCAO", itens)).toBeNull();
    expect(sugerirCirculacao("ELEVADOR", itens)).toBe("v1");
    expect(sugerirCirculacao("RECEPÇÃO", itens)).toBeNull();
  });
  it("a escada dentro da musculação sai do m² da musculação e não dá área ao equipamento", () => {
    const musc = { id: "m", areaId: "A", pontos: [[0, 0], [100, 0], [100, 100], [0, 100]] as [number, number][] };
    const esc = { id: "e", areaId: null, escadaId: "E1", pontos: [[10, 10], [30, 10], [30, 30], [10, 30]] as [number, number][] };
    const solta = { id: "s", areaId: null, pontos: [[40, 40], [60, 40], [60, 60], [40, 60]] as [number, number][] };
    const todas = [musc, esc, solta];
    expect(m2Liquido(musc, todas)).toBeCloseTo(m2DaForma(musc.pontos) - m2DaForma(esc.pontos));
    expect(areaDoPonto(20, 20, todas)).toBeNull();
    expect(areaDoPonto(50, 50, todas)).toBe("A");
  });
});
