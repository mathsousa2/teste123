import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { bancoPeloNome, logoDoSistema, nomeDoBanco, semAcento, type BancoComum } from "./fichasComuns";

const bancos: BancoComum[] = [
  { id: "1", cod: "341", n: "Itaú", bg: "#EC7000", fg: "#FFFFFF" },
  { id: "2", cod: "033", n: "Santander", bg: "#EC0000", fg: "#FFFFFF" },
];

describe("fichas comuns (obra 3)", () => {
  it("nome do banco pelo código; código sem ficha vira «Banco 999»; sem código, travessão", () => {
    expect(nomeDoBanco("341", bancos)).toBe("Itaú");
    expect(nomeDoBanco("999", bancos)).toBe("Banco 999");
    expect(nomeDoBanco(null, bancos)).toBe("—");
  });
  it("banco pelo nome ignora acento e caixa («SANTANDER», «Itau»)", () => {
    expect(bancoPeloNome("SANTANDER", bancos)?.cod).toBe("033");
    expect(bancoPeloNome("Itau", bancos)?.cod).toBe("341");
    expect(bancoPeloNome("", bancos)).toBeUndefined();
  });
  it("logo do sistema pelo nome", () => {
    expect(logoDoSistema("evo", [{ id: "e", n: "EVO", logo: "/sistemas/evo.png" }])).toBe("/sistemas/evo.png");
    expect(logoDoSistema("Outro qualquer", [{ id: "e", n: "EVO" }])).toBeUndefined();
  });
  it("semAcento bate com a regra do banco", () => expect(semAcento("  Itaú Unibanco ")).toBe("itau unibanco"));
  it("a lista de bancos não voltou para o código", () => {
    const s = readFileSync("src/lib/m4/unidades.ts", "utf8");
    expect(s).not.toMatch(/export const BANCOS/);
    expect(s).not.toMatch(/export const SISTEMAS/);
  });
});
