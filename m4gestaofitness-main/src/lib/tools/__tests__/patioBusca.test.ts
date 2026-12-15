import { describe, expect, it } from "vitest";
import { matchBusca, type CatalogEquip } from "@/lib/tools/patioCatalog";

// 30/11/2026: a IL-HBP não aparecia buscando «supino» (nome em inglês). Os nomes foram para o
// português (0138) e o inglês ficou no nome secundário — que a busca passa a ler, sem acento.
const ilhbp: CatalogEquip = {
  key: "care:x",
  origem: "care",
  id: "x",
  nome: "Supino Horizontal (Deitado)",
  nomeSecundario: "Hammer Strength Plate Loaded Iso-Lateral Horizontal Bench Press (IL-HBP)",
  marca: "Hammer Strength",
  linha: "Plate Loaded",
  codigo: "IL-HBP",
  setor: "musculacao",
  comprimento_cm: 153,
  largura_cm: 175,
  photo_url: null,
  grupos: [],
};

describe("matchBusca", () => {
  it("acha pelo nome em português", () => {
    expect(matchBusca(ilhbp, "supino")).toBe(true);
    expect(matchBusca(ilhbp, "supino hammer")).toBe(true);
  });
  it("acha pelo nome do fabricante, em inglês, no nome secundário", () => {
    expect(matchBusca(ilhbp, "horizontal bench press")).toBe(true);
  });
  it("ignora acento nos dois sentidos", () => {
    const biceps = { ...ilhbp, nome: "Bíceps Sentado", nomeSecundario: null };
    expect(matchBusca(biceps, "biceps")).toBe(true);
    expect(matchBusca({ ...biceps, nome: "Biceps Sentado" }, "bíceps")).toBe(true);
  });
  it("todas as palavras precisam estar lá", () => {
    expect(matchBusca(ilhbp, "supino matrix")).toBe(false);
  });
  it("sem nome secundário (equipamento próprio) continua funcionando", () => {
    const { nomeSecundario: _, ...proprio } = ilhbp;
    expect(matchBusca(proprio as CatalogEquip, "il-hbp")).toBe(true);
  });
});
