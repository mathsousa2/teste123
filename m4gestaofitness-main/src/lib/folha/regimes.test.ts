import { describe, expect, it } from "vitest";
import { erroDaClausula, erroDoPeriodo, erroDoRegime, sobrepoe, vigenteEm, type NovoRegime } from "./regimes";

const base: NovoRegime = { desde: "2026-01-01", ate: null, regime: "presumido", simplesAnexo: null, rat: null, fap: null, terceiros: null, fonte: "contador" };

describe("períodos", () => {
  it("data de fim antes do início é recusada", () => {
    expect(erroDoPeriodo({ desde: "2026-02-01", ate: "2026-01-31" })).toMatch(/anterior/);
    expect(erroDoPeriodo({ desde: "", ate: null })).toMatch(/início/);
  });
  it("sobreposição conta as pontas e o fim em aberto", () => {
    expect(sobrepoe({ desde: "2025-01-01", ate: "2025-12-31" }, { desde: "2025-12-31", ate: null })).toBe(true);
    expect(sobrepoe({ desde: "2025-01-01", ate: "2025-12-31" }, { desde: "2026-01-01", ate: null })).toBe(false);
    expect(sobrepoe({ desde: "2025-01-01", ate: null }, { desde: "2030-01-01", ate: null })).toBe(true);
  });
  it("vigenteEm acha o registro do dia, null sem registro, e recusa dois", () => {
    const l = [{ desde: "2025-01-01", ate: "2025-12-31", r: "a" }, { desde: "2026-01-01", ate: null, r: "b" }];
    expect(vigenteEm(l, "2025-06-10")?.r).toBe("a");
    expect(vigenteEm(l, "2026-03-01")?.r).toBe("b");
    expect(vigenteEm(l, "2024-12-31")).toBeNull();
    expect(() => vigenteEm([...l, { desde: "2026-02-01", ate: null, r: "c" }], "2026-03-01")).toThrow(/dois/);
  });
});

describe("regime tributário (T3)", () => {
  it("Simples exige anexo; fora do Simples, anexo é recusado", () => {
    expect(erroDoRegime({ ...base, regime: "simples" }, [])).toMatch(/anexo/);
    expect(erroDoRegime({ ...base, simplesAnexo: "III" }, [])).toMatch(/Simples/);
    expect(erroDoRegime({ ...base, regime: "simples", simplesAnexo: "III" }, [])).toBeNull();
  });
  it("sem fonte não entra", () => {
    expect(erroDoRegime({ ...base, fonte: "  " }, [])).toMatch(/quem informou/);
  });
  it("RAT, FAP e terceiros fora da faixa são recusados", () => {
    expect(erroDoRegime({ ...base, rat: 120 }, [])).toMatch(/RAT/);
    expect(erroDoRegime({ ...base, fap: 11 }, [])).toMatch(/FAP/);
    expect(erroDoRegime({ ...base, terceiros: -1 }, [])).toMatch(/Terceiros/);
  });
  it("período cruzando outro do mesmo CNPJ é recusado; depois do fim, entra", () => {
    const antes = [{ desde: "2025-01-01", ate: null }];
    expect(erroDoRegime(base, antes)).toMatch(/data de fim/);
    expect(erroDoRegime(base, [{ desde: "2025-01-01", ate: "2025-12-31" }])).toBeNull();
  });
});

describe("cláusula da convenção (T4)", () => {
  const c = { tipo: "piso" as const, descricao: "Piso do instrutor", valor: null, percentual: null, unidade: null };
  it("valor precisa de unidade em reais; percentual usa %", () => {
    expect(erroDaClausula({ ...c, valor: 2000 })).toMatch(/mês/);
    expect(erroDaClausula({ ...c, valor: 2000, unidade: "R$/mês" })).toBeNull();
    expect(erroDaClausula({ ...c, percentual: 5, unidade: "R$/mês" })).toMatch(/%/);
    expect(erroDaClausula({ ...c, tipo: "reajuste", percentual: 5, unidade: "%" })).toBeNull();
  });
  it("valor e percentual juntos, ou sem descrição, são recusados", () => {
    expect(erroDaClausula({ ...c, valor: 1, percentual: 1, unidade: "%" })).toMatch(/OU/);
    expect(erroDaClausula({ ...c, descricao: "" })).toMatch(/Descreva/);
  });
});
