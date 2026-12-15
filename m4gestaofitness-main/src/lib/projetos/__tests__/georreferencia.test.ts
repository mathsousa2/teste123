import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { fechoConvexo, planosRecorte } from "@/lib/projetos/entornoGoogle";
import {
  GEO_JABAQUARA,
  GEO_MERCES,
  GEO_MERCES_PLANO,
  GEO_SANTANA,
  GEO_VILAPRUDENTE,
  comMargem,
} from "@/lib/projetos/georreferencia";

// ponto da planta (x, y) → cena (x, 0, −y)
const cena = (x: number, y: number) => new THREE.Vector3(x, 0, -y);
const dentroDeTodos = (planos: THREE.Plane[], p: THREE.Vector3) =>
  planos.every((pl) => pl.distanceToPoint(p) < 0);

describe("recorte do lote no 3D do Google", () => {
  const ret: [number, number][] = [
    [0, 0],
    [30, 0],
    [30, 50],
    [0, 50],
  ];

  it("planos com normal para fora: some o que está dentro (clipIntersection)", () => {
    const pl = planosRecorte(ret);
    expect(pl).toHaveLength(4);
    expect(dentroDeTodos(pl, cena(15, 25))).toBe(true);
    expect(dentroDeTodos(pl, cena(-1, 25))).toBe(false);
    expect(dentroDeTodos(pl, cena(15, 51))).toBe(false);
    expect(dentroDeTodos(pl, cena(15, -1))).toBe(false); // a rua fica
  });

  it("com «dentro», o chão desenhado fica só no lote (some o que está fora de algum plano)", () => {
    const pl = planosRecorte(ret, true);
    const somePorAlgum = (p: THREE.Vector3) => pl.some((x) => x.distanceToPoint(p) < 0);
    expect(somePorAlgum(cena(15, 25))).toBe(false);
    expect(somePorAlgum(cena(40, 25))).toBe(true);
  });

  it("o contorno vale pelo fecho convexo, em qualquer sentido", () => {
    const horario = [...ret].reverse();
    expect(fechoConvexo(horario)).toHaveLength(4);
    const comDente: [number, number][] = [...ret.slice(0, 3), [10, 40], [0, 50]];
    expect(fechoConvexo(comDente)).toHaveLength(4);
  });

  it("a margem afasta os lados paralelos", () => {
    const m = comMargem(ret, 0.6);
    const xs = m.map((p) => p[0]);
    const ys = m.map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(-0.6);
    expect(Math.max(...xs)).toBeCloseTo(30.6);
    expect(Math.min(...ys)).toBeCloseTo(-0.6);
    expect(Math.max(...ys)).toBeCloseTo(50.6);
  });
});

describe("georreferência dos projetos", () => {
  const todos = { GEO_MERCES, GEO_MERCES_PLANO, GEO_JABAQUARA, GEO_SANTANA, GEO_VILAPRUDENTE };
  it.each(Object.entries(todos))(
    "%s: em São Paulo, três pontos de calçada e Street View perto do lote",
    (_, g) => {
      expect(g.origem.lat).toBeGreaterThan(-24);
      expect(g.origem.lat).toBeLessThan(-23.3);
      expect(g.origem.lon).toBeGreaterThan(-46.9);
      expect(g.origem.lon).toBeLessThan(-46.3);
      expect(g.nivel).toHaveLength(3);
      // o Street View fica a menos de 60 m da origem da planta
      const d = Math.hypot(
        (g.rua.lat - g.origem.lat) * 110574,
        (g.rua.lon - g.origem.lon) * 102000,
      );
      expect(d).toBeLessThan(60);
      expect(fechoConvexo(g.recorte).length).toBeGreaterThanOrEqual(3);
    },
  );

  it("Santana: a cena é espelhada, então o lote fica em x negativo", () => {
    expect(Math.max(...GEO_SANTANA.recorte.map((p) => p[0]))).toBeLessThan(1);
    expect(Math.max(...GEO_SANTANA.nivel.map((p) => p[0]))).toBeLessThan(0);
  });
});
