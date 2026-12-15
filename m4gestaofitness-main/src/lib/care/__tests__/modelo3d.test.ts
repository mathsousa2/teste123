import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { diferencaFootprintCm, modelo3dEmbarcado, TOLERANCIA_FOOTPRINT_CM } from "@/lib/care/modelo3d";
import {
  PREFIXO_CATALOGO,
  contorno,
  folgaDe,
  medirModelo,
  modeloDe,
  modeloDoProduto,
  registrarCatalogo,
  type ProdutoCatalogo3d,
} from "@/lib/projetos/layoutMaquinas";

const produto = (o: Partial<ProdutoCatalogo3d> = {}): ProdutoCatalogo3d => ({
  id: "p1",
  name: "Arc Leg Press",
  manufacturer_code: "SS-LP",
  sector: "musculacao",
  load_type: "bateria",
  cardio_tipo: null,
  length_cm: 201,
  width_cm: 114,
  height_cm: 165,
  marca: "Life Fitness",
  ...o,
});

describe("modelo 3D do catálogo do Care", () => {
  it("oficial embarcado começa com /; o resto é caminho no balde", () => {
    expect(modelo3dEmbarcado("/zelo/modelos-3d/ss-lp.glb")).toBe(true);
    expect(modelo3dEmbarcado("products/u/1-abc.glb")).toBe(false);
  });

  it("compara lado maior com lado maior, mesmo com o 3D girado", () => {
    // SS-LP: cadastro 201 × 114, 3D 1,13 (x) × 2,02 (z)
    expect(diferencaFootprintCm(201, 114, { x: 1.13, z: 2.02, y: 1.65, tri: 0 })).toBeCloseTo(1, 5);
    expect(diferencaFootprintCm(114, 201, { x: 2.02, z: 1.13, y: 1.65, tri: 0 })).toBeCloseTo(1, 5);
  });

  it("abdutora com as pernas abertas no cadastro passa da tolerância", () => {
    const d = diferencaFootprintCm(159, 165, { x: 0.81, z: 1.7, y: 1.48, tri: 0 });
    expect(d).toBeGreaterThan(TOLERANCIA_FOOTPRINT_CM);
    expect(Math.round(d!)).toBe(78);
  });

  it("sem medida de um dos lados não compara (null, não zero)", () => {
    expect(diferencaFootprintCm(null, 114, { x: 1, z: 2, y: 1, tri: 0 })).toBeNull();
    expect(diferencaFootprintCm(201, 114, null)).toBeNull();
  });
});

describe("catálogo no editor de layout", () => {
  it("o produto vira modelo com as medidas do cadastro e a zona do setor", () => {
    const m = modeloDoProduto(produto(), "/zelo/modelos-3d/ss-lp.glb");
    expect(m.k).toBe(`${PREFIXO_CATALOGO}p1`);
    expect([m.largura, m.comprimento, m.altura]).toEqual([1.14, 2.01, 1.65]);
    expect(m.zona).toBe("selectorized");
    expect(modeloDoProduto(produto({ load_type: "anilheiro" }), "x").zona).toBe("anilhas");
    expect(modeloDoProduto(produto({ sector: "peso_livre" }), "x").zona).toBe("peso livre");
  });

  it("registrado, o modelo do catálogo é achado e a medida do arquivo vence a do cadastro uma vez", () => {
    registrarCatalogo([modeloDoProduto(produto(), "/zelo/modelos-3d/ss-lp.glb")]);
    const k = `${PREFIXO_CATALOGO}p1`;
    expect(modeloDe(k)?.nome).toBe("Arc Leg Press");
    expect(medirModelo(k, 1.13, 2.02, 1.65)).toBe(true);
    expect([modeloDe(k)!.largura, modeloDe(k)!.comprimento]).toEqual([1.13, 2.02]);
    expect(medirModelo(k, 9, 9, 9)).toBe(false);
    // registrar de novo (nova leitura do banco) não desfaz a medida do arquivo
    registrarCatalogo([modeloDoProduto(produto(), "/zelo/modelos-3d/ss-lp.glb")]);
    expect(modeloDe(k)!.largura).toBe(1.13);
    expect(contorno({ k, x: 0, y: 0, giro: 0 }, 0)).toHaveLength(4);
  });

  it("esteira do catálogo pede 2 m atrás, como a do teste", () => {
    registrarCatalogo([modeloDoProduto(produto({ id: "e1", sector: "cardio", cardio_tipo: "esteira" }), "x")]);
    expect(folgaDe(`${PREFIXO_CATALOGO}e1`).tras).toBe(2);
    expect(folgaDe("esteira").tras).toBe(2);
    expect(folgaDe("leg-press").tras).toBeLessThan(2);
  });
});

describe("foto guardada no próprio site", () => {
  it("caminho com / é arquivo do site: não vira caminho de balde e abre como veio", async () => {
    const { carePhotoPath, getCarePhotoUrl, isSiteFile } = await import("@/lib/care/photoUrl");
    expect(isSiteFile("/zelo/fotos/ss-lp.png")).toBe(true);
    expect(carePhotoPath("/zelo/fotos/ss-lp.png")).toBeNull();
    expect(carePhotoPath("products/u/1-abc.jpg")).toBe("products/u/1-abc.jpg");
    expect(await getCarePhotoUrl("/zelo/fotos/ss-lp.png")).toBe("/zelo/fotos/ss-lp.png");
  });
});
