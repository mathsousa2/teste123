import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PIX_TIPOS, cnpjValido, contratoAtual, formatarCnpj, sistemaAtual, slugDe, textoValor } from "./unidades";

describe("unidades", () => {
  it("slug como o gravado na 0188", () => {
    expect(slugDe("Rio das Pedras")).toBe("riodaspedras");
    expect(slugDe("Aricanduva")).toBe("aricanduva");
  });

  it("CNPJ: dígitos verificadores e máscara", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11.222.333/0001-80")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(formatarCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });

  it("valor de royalties e fundo", () => {
    expect(textoValor("percentual", 5)).toBe("5% do faturamento");
    expect(textoValor("fixo", 2000)).toMatch(/2\.000,00\/mês$/);
    expect(textoValor(null, null)).toBe("—");
  });

  it("sistema atual: o de «desde» mais recente que já começou", () => {
    const l = [
      { id: "a", sistema: "EVO", desde: null, filial: null, criadoEm: "2026-12-01" },
      { id: "b", sistema: "Pacto", desde: "2027-03-01", filial: null, criadoEm: "2026-12-02" },
    ];
    expect(sistemaAtual(l, "2026-12-10")?.sistema).toBe("EVO");
    expect(sistemaAtual(l, "2027-03-01")?.sistema).toBe("Pacto");
  });

  it("contrato atual: o mais recente", () => {
    const base = { inicio: null, ate: null, royaltiesTipo: null, royaltiesValor: null, royaltiesDia: null, fundoTipo: null, fundoValor: null, fundoDia: null, reajusteIndice: null, reajusteMes: null };
    expect(contratoAtual([{ ...base, id: "1", criadoEm: "2026-01-01" }, { ...base, id: "2", criadoEm: "2026-06-01" }])?.id).toBe("2");
  });

  it("arame: as listas batem com os CHECKs da 0188", () => {
    const sql = readFileSync("drizzle/migrations/0188_m4_unidades_marcas.sql", "utf8");
    for (const p of PIX_TIPOS) expect(sql).toContain(`'${p.k}'`);
  });
});
