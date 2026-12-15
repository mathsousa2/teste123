import { describe, expect, it } from "vitest";
import { porteIptu } from "../estudoPonto";

describe("porte pelo IPTU (1.401+ grande · 1.000–1.400 próximo)", () => {
  it("limites exatos", () => {
    expect(porteIptu({ capital: true, iptu: { area: 1401, unidades: 1, pav: 2 } }).nivel).toBe("grande");
    expect(porteIptu({ capital: true, iptu: { area: 1400, unidades: 1, pav: 2 } }).nivel).toBe("proximo");
    expect(porteIptu({ capital: true, iptu: { area: 1000, unidades: 1, pav: 1 } }).nivel).toBe("proximo");
    expect(porteIptu({ capital: true, iptu: { area: 999, unidades: 1, pav: 1 } }).nivel).toBe("menor");
  });
  it("texto com a área e os pavimentos", () => {
    expect(porteIptu({ capital: true, iptu: { area: 1235.4, unidades: 1, pav: 2 } })).toEqual({
      nivel: "proximo", area: 1235, texto: "1.235 m² construídos no endereço · 2 pavimentos",
    });
  });
  it("«não sei» quando o IPTU não separa a academia — nunca um número do prédio todo", () => {
    expect(porteIptu({ capital: false, iptu: null })).toMatchObject({ nivel: "nao_sei", area: null, texto: "fora da capital, sem IPTU" });
    expect(porteIptu({ capital: true, iptu: null }).nivel).toBe("nao_sei");
    const predio = porteIptu({ capital: true, iptu: { area: 8200, unidades: 40, pav: 12 } });
    expect(predio).toMatchObject({ nivel: "nao_sei", area: null });
    expect(predio.texto).toContain("prédio com 40 unidades");
    // Smart Fit Carrefour Aricanduva: o endereço é o do hipermercado inteiro (32.546 m²)
    expect(porteIptu({ capital: true, iptu: { area: 32546, unidades: 1, pav: 2 } })).toMatchObject({ nivel: "nao_sei", area: null });
    expect(porteIptu({ capital: true, iptu: { area: 6000, unidades: 1, pav: 2 } }).nivel).toBe("grande");
  });
});
