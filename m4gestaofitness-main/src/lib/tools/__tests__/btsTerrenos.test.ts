import { describe, it, expect } from "vitest";
import { calcularBts, ENTRADA_INICIAL, resumoTerrenos, type BtsEntrada } from "@/lib/tools/bts";
import { faixasTerreno, linhasInvestimento, textoBts } from "@/lib/tools/btsExport";
import { normalizeEntrada } from "@/lib/tools/btsProjeto";

// um player, 1.000 m² × R$ 2.000 = R$ 2.000.000 de obra, taxa 1% a.m.
const base: BtsEntrada = {
  ...ENTRADA_INICIAL,
  areaTerreno: 1296,
  valorTerreno: 4_800_000,
  origemTerreno: "comprar",
};
const cab = { contexto: "teste", data: "02/10/2026" };

describe("vários terrenos", () => {
  it("sem extras a conta é a de sempre (ausente = lista vazia)", () => {
    const a = calcularBts(base);
    const b = calcularBts({ ...base, terrenosExtras: [] });
    expect(b).toEqual(a);
    expect(a.terrenoTotal).toBe(4_800_000);
    expect(a.desembolso).toBe(a.invTotal);
    expect(a.terrenoComprar).toBe(4_800_000);
  });

  it("dois terrenos a comprar somam área e valor", () => {
    const e: BtsEntrada = {
      ...base,
      terrenosExtras: [{ id: "t2", endereco: "", origem: "comprar", area: 704, valor: 1_200_000 }],
    };
    const r = calcularBts(e);
    expect(r.terrenoTotal).toBe(6_000_000);
    expect(r.precoTerrenoM2).toBe(6_000_000 / 2000);
    expect(r.invTotal).toBe(8_000_000);
    expect(r.desembolso).toBe(8_000_000);
    expect(r.yieldMensal).toBeCloseTo(0.01, 10);
  });

  it("misto: yield sobre o capital total; desembolso só compra + obra", () => {
    const e: BtsEntrada = {
      ...base,
      origemTerreno: "proprio",
      valorTerreno: 3_000_000,
      terrenosExtras: [{ id: "t2", endereco: "", origem: "comprar", area: 704, valor: 1_000_000 }],
    };
    const tr = resumoTerrenos(e);
    expect(tr.misto).toBe(true);
    expect(tr.valorProprio).toBe(3_000_000);
    const r = calcularBts(e);
    expect(r.invTotal).toBe(6_000_000); // 3 mi referência + 1 mi compra + 2 mi obra
    expect(r.aluTotal).toBe(60_000); // 1% sobre o capital total
    expect(r.terrenoComprar).toBe(1_000_000);
    expect(r.desembolso).toBe(3_000_000);
    expect(linhasInvestimento(e, r)).toEqual({
      terreno: { rotulo: "Terreno a comprar", valor: 1_000_000 },
      investimento: { rotulo: "Investimento (compra + obra)", valor: 3_000_000 },
    });
  });

  it("só do investidor: investimento em obra, sem linha de terreno", () => {
    const e: BtsEntrada = {
      ...base,
      origemTerreno: "proprio",
      terrenosExtras: [{ id: "t2", endereco: "", origem: "proprio", area: 500, valor: 900_000 }],
    };
    const r = calcularBts(e);
    expect(r.desembolso).toBe(2_000_000);
    expect(linhasInvestimento(e, r).terreno).toBeNull();
    expect(linhasInvestimento(e, r).investimento.rotulo).toBe("Investimento em obra");
  });

  it("o valor de referência do terreno do investidor nunca sai na proposta", () => {
    const e: BtsEntrada = {
      ...base,
      origemTerreno: "proprio",
      valorTerreno: 3_777_000,
      terrenosExtras: [{ id: "t2", endereco: "", origem: "comprar", area: 704, valor: 1_000_000 }],
    };
    const r = calcularBts(e);
    const f = faixasTerreno(e, r)!;
    expect(f).toHaveLength(3); // terreno 1, terreno 2, total
    expect(f[0]).toEqual([
      { rotulo: "Terreno 1", valor: "1.296 m²" },
      { rotulo: "Situação", valor: "Imóvel próprio" },
    ]);
    const t = textoBts(e, r, cab, false);
    expect(t).toContain("Imóvel próprio");
    expect(t).toContain("Terreno a comprar: R$ 1.000.000");
    expect(t).not.toContain("3.777.000");
    expect(t).not.toMatch(/yield/i);
  });

  it("um terreno só: seção do texto igual à de antes", () => {
    const t = textoBts(base, calcularBts(base), cab, false);
    expect(t).toContain("TERRENO\n1.296 m² · R$ 4.800.000 (R$ 3.704/m²)");
  });

  it("normalizeEntrada guarda os extras e limpa o que não é terreno", () => {
    const e = normalizeEntrada({
      ...base,
      terrenosExtras: [{ id: "x", origem: "proprio", area: "500", valor: 10 }, null, "lixo"],
    });
    expect(e.terrenosExtras).toEqual([
      { id: "x", endereco: "", origem: "proprio", area: 500, valor: 10 },
    ]);
    expect(normalizeEntrada({ ...base }).terrenosExtras).toBeUndefined();
  });
});
