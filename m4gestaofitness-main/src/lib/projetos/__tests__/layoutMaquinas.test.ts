import { describe, it, expect } from "vitest";
import { montar } from "@/lib/projetos/mercesSubsolo";
import {
  alinhar,
  avaliar,
  caixa,
  contorno,
  doCatalogo,
  encaixarNoPiso,
  modeloCaixa,
  distribuir,
  fileira,
  folgas,
  layoutInicial,
  modeloDe,
  obstaculos,
  paraCare,
  resumo,
  zonaDeUso,
  type Item,
} from "@/lib/projetos/layoutMaquinas";

const P = montar("atual-frente");
const item = (o: Partial<Item>): Item => ({ id: "a", k: "esteira", x: 12, y: 20, giro: 0, piso: "terreo", ...o });

describe("M4 Layout — editor de máquinas (18/10)", () => {
  it("contorno: a esteira (0,92 × 2,09) deitada vira 2,09 × 0,92", () => {
    const xs = (c: [number, number][]) => Math.max(...c.map((p) => p[0])) - Math.min(...c.map((p) => p[0]));
    expect(xs(contorno(item({})))).toBeCloseTo(0.92, 6);
    expect(xs(contorno(item({ giro: 90 })))).toBeCloseTo(2.09, 6);
  });

  it("colisão só entre máquinas do mesmo pavimento", () => {
    const a = item({ id: "a" }),
      b = item({ id: "b", x: 12.5 });
    expect(avaliar([a, b], P).get("a")?.colide).toBe(true);
    expect(avaliar([a, { ...b, x: 13.5 }], P).get("a")?.colide).toBe(false);
    expect(avaliar([a, { ...b, piso: "mezanino" }], P).get("a")?.colide).toBe(false);
  });

  it("fora do piso: no vão livre do mezanino e fora da academia no térreo", () => {
    expect(avaliar([item({ piso: "mezanino" })], P).get("a")?.fora).toBe(true);
    expect(avaliar([item({ piso: "mezanino", y: (P.Y_BORDA_FUNDO + P.CORREDOR_MEZ.y) / 2 })], P).get("a")?.fora).toBe(false);
    expect(avaliar([item({ y: P.FRENTE - 2 })], P).get("a")?.fora).toBe(true);
  });

  it("o layout de teste cabe no térreo sem nenhuma máquina encostando ou fora", () => {
    const L = layoutInicial(P);
    expect(L).toHaveLength(30);
    const ruins = [...avaliar(L, P).entries()].filter(([, a]) => a.colide || a.fora);
    expect(ruins).toEqual([]);
    expect(resumo(L).find((r) => r.k === "terreo")?.n).toBe(30);
  });

  it("o layout de teste não cai em obstáculo (pilares, escadas, núcleo, recepção)", () => {
    const L = layoutInicial(P);
    expect([...avaliar(L, P).values()].filter((a) => a.obstaculo)).toEqual([]);
    expect(obstaculos(P, "terreo").length).toBe(P.PILARES_MEZ.length + 4);
  });

  it("folga de uso: a esteira tem 2,00 atrás; com folga, duas esteiras coladas atrás uma da outra brigam", () => {
    const z = caixa(zonaDeUso(item({ giro: 0 })));
    expect(z.y1 - z.y0).toBeCloseTo(2.09 + 0.6 + 2.0, 6);
    const a = item({ id: "a", y: 20 }),
      b = item({ id: "b", y: 22.5 });
    expect(avaliar([a, b], P, false).get("a")?.colide).toBe(false);
    expect(avaliar([a, b], P, true).get("a")?.folga).toBe(true);
  });

  it("alinhar à esquerda e distribuir com o mesmo vão", () => {
    const sel = [item({ id: "a", x: 3, y: 20 }), item({ id: "b", x: 5, y: 23 }), item({ id: "c", x: 11, y: 26 })];
    const al = alinhar(sel, "esquerda");
    expect(new Set(al.map((i) => caixa(contorno(i)).x0.toFixed(2))).size).toBe(1);
    const di = distribuir(sel, "x").sort((p, q) => p.x - q.x);
    const v1 = caixa(contorno(di[1])).x0 - caixa(contorno(di[0])).x1,
      v2 = caixa(contorno(di[2])).x0 - caixa(contorno(di[1])).x1;
    expect(v1).toBeCloseTo(v2, 1);
  });

  it("fileira: mesmo giro, mesma linha e o vão pedido entre os corpos", () => {
    const sel = [item({ id: "a", x: 9 }), item({ id: "b", x: 2, y: 25 }), item({ id: "c", x: 5, y: 18 })];
    const f = fileira(sel, 0.6, 180).sort((p, q) => p.x - q.x);
    expect(new Set(f.map((i) => i.y)).size).toBe(1);
    expect(f.every((i) => i.giro === 180)).toBe(true);
    expect(caixa(contorno(f[1])).x0 - caixa(contorno(f[0])).x1).toBeCloseTo(0.6, 1);
  });

  it("vãos livres: até a parede da esquerda e até a máquina ao lado", () => {
    const a = item({ id: "a", x: 1.0, y: 20 }),
      b = item({ id: "b", x: 3.0, y: 20 });
    const f = folgas(a, [a, b], P);
    expect(f.esquerda).toBeCloseTo(1.0 - 0.46, 2);
    expect(f.direita).toBeCloseTo(3.0 - 0.46 - (1.0 + 0.46), 2);
  });

  it("exportar para o Care: unidades de 10 cm, giro e andar com as chaves do Care", () => {
    const [c] = paraCare([item({ x: 12.34, y: 20.5, giro: 90, piso: "mezanino" })]);
    expect(c).toMatchObject({ map_x: 123.4, map_y: 205, map_rotation: 90, map_floor: "mezanino", length_cm: 209, width_cm: 92 });
  });
});


describe("versões «Padrão» da Mercês (19/10)", () => {
  it("a área de cardio começa vazia nas duas; nas outras o teste segue com as 12 de cardio", async () => {
    const { VERSOES } = await import("@/lib/projetos/mercesSubsolo");
    // 25/10: só a «Padrão» ficou no seletor; as outras plantas seguem montando
    expect(VERSOES.map((v) => [v.k, v.nome])).toEqual([["ampliado-d600-l", "Padrão"]]);
    const cardio = (v: Parameters<typeof montar>[0]) =>
      layoutInicial(montar(v)).filter((i) => modeloDe(i.k)?.zona === "cardio").length;
    expect(cardio("ampliado-d600-l")).toBe(0);
    expect(cardio("ampliado-d600")).toBe(0);
    expect(cardio("atual-frente")).toBe(12);
    expect(layoutInicial(montar("ampliado-d600-l")).length).toBeGreaterThan(0);
  });
});

describe("modeloCaixa (gaveta de máquinas, 19/10)", () => {
  const base = { key: "care:x", nome: "Leg Press 45", marca: "Buckler", codigo: "B1", setor: "musculacao", comprimento_cm: 210, largura_cm: 120 };
  it("produto com medida vira caixa na medida do cadastro, sem arquivo", () => {
    const m = modeloCaixa(base)!;
    expect(m.arquivo).toBe("");
    expect([m.largura, m.comprimento, m.altura]).toEqual([1.2, 2.1, 1.5]);
  });
  it("sem medida não vira modelo (não dá para colocar em escala)", () => {
    expect(modeloCaixa({ ...base, largura_cm: null })).toBeNull();
  });
  it("esteira de cardio sai do nome e pede a folga de trás", () => {
    expect(modeloCaixa({ ...base, setor: "cardio", nome: "Esteira Pro" })!.esteira).toBe(true);
    expect(modeloCaixa({ ...base, setor: "cardio", nome: "Bike" })!.esteira).toBe(false);
  });
  it("própria e do Care esperam o catálogo; as do teste, não", () => {
    expect([doCatalogo("care:1"), doCatalogo("own:1"), doCatalogo("esteira")]).toEqual([true, true, false]);
  });
});

describe("encaixarNoPiso (mezanino no ar, 19/10)", () => {
  const Pm = montar("ampliado-d600-l");
  const lp = { k: "leg-press", giro: 0, piso: "mezanino" as const };
  it("fora da laje do mezanino vai para o lugar válido mais perto, dentro da laje", () => {
    const e = encaixarNoPiso({ ...lp, x: 15, y: Pm.FRENTE + 2 }, Pm)!;
    expect(e).not.toBeNull();
    const av = avaliar([{ ...lp, ...e, id: "a" }], Pm).get("a")!;
    expect(av.fora).toBe(false);
    expect(av.obstaculo).toBe(false);
  });
  it("já válida, fica onde está", () => {
    const e = encaixarNoPiso({ ...lp, x: 15, y: Pm.FRENTE + 2 }, Pm)!;
    expect(encaixarNoPiso({ ...lp, ...e }, Pm)).toEqual(e);
  });
});

describe("encaixarNoPiso desvia das outras máquinas", () => {
  const Pm = montar("ampliado-d600-l");
  it("dois cliques no mesmo lugar fora da laje não empilham", () => {
    const base = { k: "leg-press", giro: 0, piso: "mezanino" as const, x: 15, y: Pm.FRENTE + 2 };
    const a = { ...base, ...encaixarNoPiso(base, Pm)!, id: "a" };
    const b = { ...base, ...encaixarNoPiso(base, Pm, [a])!, id: "b" };
    const av = avaliar([a, b], Pm);
    expect(av.get("b")!.colide).toBe(false);
    expect(av.get("b")!.fora).toBe(false);
  });
});
