import { describe, it, expect } from "vitest";
import { plantaDxf } from "@/lib/projetos/dxf";
import { versao } from "@/lib/projetos/vilaprudente";

describe("planta DXF", () => {
  const v = versao("portal-b-meio");
  const dxf = plantaDxf({ elementos: v.elementos, frente: v.frente, extra: v.extra, extraAndar: v.extraAndar, titulo: "Vila Prudente" });
  const conta = (s: string) => dxf.split("\n").filter((l) => l === s).length;

  it("é um DXF R12 bem formado", () => {
    expect(dxf.startsWith("0\nSECTION\n2\nHEADER")).toBe(true);
    expect(dxf.endsWith("0\nEOF")).toBe(true);
    expect(dxf).toContain("AC1009");
    expect(conta("POLYLINE")).toBe(conta("SEQEND"));
  });

  it("cada vaga, pilar e loja vira um retângulo; lote e projeção, dois polígonos", () => {
    const ret = v.elementos.filter((e) =>
      ["ambiente", "vaga", "moto", "corredor", "acesso", "pedestre", "pilar"].includes(e.type),
    ).length;
    expect(conta("POLYLINE")).toBe(ret + 2);
  });

  it("a recepção sai com a medida certa, em metros", () => {
    const rec = v.elementos.find((e) => e.kind === "recepcao")!;
    expect(dxf).toContain(`RECEP\\U+00C7\\U+00C3O`);
    expect(dxf).toContain(`${rec.x}\n20\n${Math.round(rec.y * 1000) / 1000}`);
  });
});
