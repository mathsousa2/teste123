import { describe, expect, it } from "vitest";
import { foraDaGrandeSp, regua, temDadoCapital, type Estudo } from "../estudoPonto";

// Régua de comparação por onde o ponto cai: capital → cidade; Grande SP → rmsp_*; resto do estado (0158) → interior_*.
const referencia = { densidade: 1, rmsp_densidade: 7082, rmsp_renda_pc_2022: 2315, interior_densidade: 2373, interior_renda_pc_2022: 1904 };
const estudo = (cobertura: Estudo["cobertura"]) => ({ cobertura, referencia }) as unknown as Estudo;

describe("régua do estudo de ponto no estado de SP", () => {
  it("capital usa a cidade", () => {
    const r = estudo({ municipio: "São Paulo", capital: true, rmsp: true, pct_pop_capital: 100, coberto: true });
    expect(temDadoCapital(r)).toBe(true);
    expect(regua(r).curto).toBe("cidade");
  });
  it("Grande SP fora da capital usa as réguas rmsp_*", () => {
    const r = estudo({ municipio: "Barueri", capital: false, rmsp: true, pct_pop_capital: 0, coberto: true });
    expect(foraDaGrandeSp(r)).toBe(false);
    expect(regua(r)).toMatchObject({ curto: "Grande SP", ref: { densidade: 7082, renda_pc_2022: 2315 } });
  });
  it("resposta antiga sem rmsp continua Grande SP", () => {
    const r = estudo({ municipio: "Barueri", capital: false, pct_pop_capital: 0, coberto: true });
    expect(foraDaGrandeSp(r)).toBe(false);
    expect(regua(r).curto).toBe("Grande SP");
  });
  it("resto do estado usa as réguas interior_* e omite a que ainda não existe", () => {
    const r = estudo({ municipio: "Sorocaba", capital: false, rmsp: false, pct_pop_capital: 0, coberto: true });
    expect(foraDaGrandeSp(r)).toBe(true);
    const g = regua(r);
    expect(g).toMatchObject({ curto: "interior de SP", da: "do estado de SP fora da Grande SP" });
    expect(g.ref).toEqual({ densidade: 2373, renda_pc_2022: 1904 });
  });
});
