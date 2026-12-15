import { describe, expect, it } from "vitest";
import { plural, textoSimples, textoWhatsapp, type CabecalhoExport } from "@/lib/tools/patioExport";
import { agrupar, tituloGrupo, type Linha } from "@/lib/tools/patioAnalise";
import { SETORES, SETOR_LABEL, type CatalogEquip } from "@/lib/tools/patioCatalog";

function linha(id: string, setor: string, qtd: number, marca = "Nautilus", linhaNome = "Impact"): Linha {
  const equip: CatalogEquip = {
    key: `care:${id}`,
    origem: "care",
    id,
    nome: `Máquina ${id}`,
    marca,
    linha: linhaNome,
    codigo: `9NA-${id}`,
    setor,
    comprimento_cm: 150,
    largura_cm: 120,
    photo_url: null,
    grupos: [],
  };
  return { equip, item: { equip_id: equip.key, qtd }, comprimento_cm: 150, largura_cm: 120, medidaManual: false };
}

const base: CabecalhoExport = { projeto: "Mercês", opcao: null, filtro: null, data: "23/11/2026" };
const linhas = [linha("a", "musculacao", 3), linha("b", "musculacao", 2)];

describe("export recortado por marca (vai para o fabricante)", () => {
  it("sem recorte: total com metragem, como antes", () => {
    expect(textoWhatsapp(linhas, base, [])).toMatch(/m² de salão/);
    expect(textoSimples(linhas, base, [])).toMatch(/m² de salão/);
  });

  it("com recorte de marca: total sem metragem", () => {
    const cab = { ...base, marcas: ["Nautilus"] };
    const w = textoWhatsapp(linhas, cab, []);
    const t = textoSimples(linhas, cab, []);
    expect(w).not.toMatch(/m²/);
    expect(t).not.toMatch(/m²/);
    expect(w).toMatch(/5 estações · 2 modelos/);
    expect(t).toMatch(/2 modelos · 5 estações/);
  });

  it("plural", () => {
    expect(plural(1, "modelo")).toBe("1 modelo");
    expect(plural(28, "unidade")).toBe("28 unidades");
  });
});

describe("tipos com os nomes e a ordem do Care", () => {
  it("peso_livre é «Bancos, Hacks, Suportes e Equipamentos»", () => {
    expect(SETOR_LABEL.peso_livre).toBe("Bancos, Hacks, Suportes e Equipamentos");
    expect(SETORES).toEqual(["musculacao", "peso_livre", "cardio"]);
  });

  it("agrupa na ordem pedida: Musculação, Bancos…, Cardio", () => {
    const g = agrupar([
      linha("x", "peso_livre", 1, "Matrix", "Pesos Livres"),
      linha("y", "cardio", 1, "Movement", "RT"),
      linha("z", "musculacao", 1),
    ]);
    expect(g.map((x) => x.setor)).toEqual(["musculacao", "peso_livre", "cardio"]);
    expect(tituloGrupo(g[1])).toBe("Bancos, Hacks, Suportes e Equipamentos — Matrix · Pesos Livres");
  });
});
