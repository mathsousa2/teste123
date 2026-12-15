import { describe, expect, it } from "vitest";
import { UFS, cargosSemConvencao, convencaoQueVale } from "./convencoes";

const sinpefesp25 = { id: "p25", uf: "SP", desde: "2025-03-01", cargos: ["professor_musculacao", "professor_modalidade"] };
const sinpefesp26 = { id: "p26", uf: "SP", desde: "2026-03-01", cargos: ["professor_musculacao", "professor_modalidade"] };
const sindesporte = { id: "s26", uf: "SP", desde: "2026-01-12", cargos: ["auxiliar_limpeza", "consultor_vendas"] };
const rj = { id: "rj", uf: "RJ", desde: "2026-01-01", cargos: ["professor_musculacao"] };
const todas = [sinpefesp25, sinpefesp26, sindesporte, rj];

describe("convencaoQueVale", () => {
  it("professor em SP segue a Sinpefesp mais recente que já começou", () => {
    expect(convencaoQueVale(todas, "professor_musculacao", "SP", "2026-12-14")?.id).toBe("p26");
  });
  it("antes da nova começar, vale a anterior (ultratividade)", () => {
    expect(convencaoQueVale(todas, "professor_musculacao", "SP", "2026-02-28")?.id).toBe("p25");
  });
  it("limpeza segue a do Sindesporte", () => {
    expect(convencaoQueVale(todas, "auxiliar_limpeza", "SP", "2026-12-14")?.id).toBe("s26");
  });
  it("o estado muda a convenção", () => {
    expect(convencaoQueVale(todas, "professor_musculacao", "RJ", "2026-12-14")?.id).toBe("rj");
  });
  it("estado sem convenção cadastrada: nenhuma (não inventa)", () => {
    expect(convencaoQueVale(todas, "professor_musculacao", "MG", "2026-12-14")).toBeNull();
  });
  it("cargo sem ligação (estagiário): nenhuma", () => {
    expect(convencaoQueVale(todas, "estagiario_musculacao", "SP", "2026-12-14")).toBeNull();
  });
  it("antes de qualquer convenção começar: nenhuma", () => {
    expect(convencaoQueVale(todas, "auxiliar_limpeza", "SP", "2025-12-31")).toBeNull();
  });
});

describe("cargosSemConvencao", () => {
  it("lista só os cargos que ficam sem convenção no estado", () => {
    expect(cargosSemConvencao(todas, ["professor_musculacao", "auxiliar_limpeza", "estagiario_recepcao"], "SP", "2026-12-14")).toEqual(["estagiario_recepcao"]);
  });
});

it("UFS tem os 27 estados (26 + DF), sem repetição", () => {
  expect(new Set(UFS).size).toBe(27);
});
