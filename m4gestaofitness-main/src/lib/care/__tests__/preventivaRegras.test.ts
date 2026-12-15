import { describe, it, expect } from "vitest";
import { rulesForProduct, type PreventiveProduct } from "@/lib/care/preventive";

function prod(over: Partial<PreventiveProduct> = {}): PreventiveProduct {
  return {
    id: "p", sector: "musculacao", load_type: null,
    tem_guias: null, tem_engraxamento: null, cardio_tipo: null, ...over,
  };
}

describe("rotinas aplicáveis por produto", () => {
  it("musculação bateria → guias", () => {
    expect(rulesForProduct(prod({ load_type: "bateria" }))).toEqual(["guias"]);
  });

  it("musculação bateria_anilheiro → guias", () => {
    expect(rulesForProduct(prod({ load_type: "bateria_anilheiro" }))).toEqual(["guias"]);
  });

  it("musculação motor eletrônico → sem guias (não tem bateria nem trilho)", () => {
    expect(rulesForProduct(prod({ load_type: "motor_eletronico" }))).toEqual([]);
  });

  it("musculação motor eletrônico com engraxamento na máquina → só engraxamento", () => {
    expect(rulesForProduct(prod({ load_type: "motor_eletronico" }), { tem_engraxamento: true })).toEqual(["engraxamento"]);
  });

  it("musculação anilheiro COM guias → guias", () => {
    expect(rulesForProduct(prod({ load_type: "anilheiro", tem_guias: true }))).toEqual(["guias"]);
  });

  it("musculação anilheiro SEM guias → nenhuma rotina", () => {
    expect(rulesForProduct(prod({ load_type: "anilheiro", tem_guias: false }))).toEqual([]);
  });

  it("musculação anilheiro com tem_guias NULL (não cadastrado) → nenhuma rotina", () => {
    expect(rulesForProduct(prod({ load_type: "anilheiro", tem_guias: null }))).toEqual([]);
  });

  it("peso livre → nenhuma rotina", () => {
    expect(rulesForProduct(prod({ load_type: "peso_livre" }))).toEqual([]);
  });

  it("esteira → preventiva E profunda, nessa ordem", () => {
    expect(rulesForProduct(prod({ sector: "cardio", cardio_tipo: "esteira" })))
      .toEqual(["esteira_preventiva", "esteira_profunda"]);
  });

  it("cardio sem cardio_tipo (lacuna de cadastro) → nenhuma rotina", () => {
    expect(rulesForProduct(prod({ sector: "cardio", cardio_tipo: null }))).toEqual([]);
  });

  it("bike e elíptico não têm rotina", () => {
    expect(rulesForProduct(prod({ sector: "cardio", cardio_tipo: "bike" }))).toEqual([]);
    expect(rulesForProduct(prod({ sector: "cardio", cardio_tipo: "eliptico" }))).toEqual([]);
  });

  it("produto inexistente → nenhuma rotina (não explode)", () => {
    expect(rulesForProduct(undefined)).toEqual([]);
  });
});

describe("engraxamento vem da MÁQUINA, não do produto", () => {
  it("máquina com tem_engraxamento=true acrescenta engraxamento", () => {
    expect(rulesForProduct(prod({ load_type: "bateria" }), { tem_engraxamento: true }))
      .toEqual(["guias", "engraxamento"]);
  });

  it("máquina com tem_engraxamento=false não acrescenta", () => {
    expect(rulesForProduct(prod({ load_type: "bateria" }), { tem_engraxamento: false }))
      .toEqual(["guias"]);
  });

  it("máquina com tem_engraxamento NULL (não informado) não acrescenta", () => {
    expect(rulesForProduct(prod({ load_type: "bateria" }), { tem_engraxamento: null }))
      .toEqual(["guias"]);
  });

  it("produto marcado com engraxamento NÃO herda para a máquina", () => {
    expect(rulesForProduct(prod({ load_type: "bateria", tem_engraxamento: true }), { tem_engraxamento: null }))
      .toEqual(["guias"]);
  });

  it("engraxamento só vale para musculação", () => {
    expect(rulesForProduct(prod({ sector: "cardio", cardio_tipo: "esteira" }), { tem_engraxamento: true }))
      .toEqual(["esteira_preventiva", "esteira_profunda"]);
  });
});
