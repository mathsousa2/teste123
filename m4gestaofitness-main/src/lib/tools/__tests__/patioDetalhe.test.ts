import { describe, expect, it } from "vitest";
import { detalhar, type Linha } from "@/lib/tools/patioAnalise";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";

function l(id: string, o: Partial<CatalogEquip> & { qtd: number; c?: number | null; w?: number | null }): Linha {
  const equip: CatalogEquip = {
    key: `care:${id}`, origem: "care", id, nome: `M ${id}`, marca: o.marca ?? "Nautilus", linha: o.linha ?? "Impact",
    codigo: o.codigo === undefined ? `C-${id}` : o.codigo, setor: o.setor ?? "musculacao",
    comprimento_cm: o.c ?? null, largura_cm: o.w ?? null, photo_url: null, grupos: o.grupos ?? [],
  };
  const c = o.c === undefined ? 100 : o.c;
  const w = o.w === undefined ? 100 : o.w;
  return { equip, item: { equip_id: equip.key, qtd: o.qtd }, comprimento_cm: c, largura_cm: w, medidaManual: false };
}

describe("detalhar (análise por marca, 23/11)", () => {
  const linhas = [
    l("a", { qtd: 4, grupos: ["Peito"] }),
    l("b", { qtd: 2, grupos: ["Pernas"], marca: "Total Health", linha: "RRX" }),
    l("c", { qtd: 1, grupos: ["Multi", "Pernas", "Peito"], marca: "Total Health", linha: "RRF" }),
    l("d", { qtd: 20, setor: "cardio", marca: "Movement", linha: "Sem linha", c: null, w: null }),
    l("e", { qtd: 1, setor: "musculacao", grupos: [], c: 10, w: 60 }),
  ];
  const d = detalhar(linhas);

  it("marca: estações, modelos, linhas e tipos", () => {
    expect(d.marcas.map((m) => [m.marca, m.estacoes, m.modelos])).toEqual([
      ["Movement", 20, 1], ["Nautilus", 5, 2], ["Total Health", 3, 2],
    ]);
    expect(d.marcas[2].linhas).toEqual([{ linha: "RRX", estacoes: 2, modelos: 1 }, { linha: "RRF", estacoes: 1, modelos: 1 }]);
    expect(d.marcas[0].porSetor).toEqual({ cardio: 20 });
    expect(d.marcas[0].semMedida).toBe(20);
  });

  it("superiores × inferiores: cada máquina conta uma vez; misto vai para multi/core", () => {
    expect([d.superiores, d.inferiores, d.multiCore]).toEqual([4, 2, 2]);
  });

  it("matriz marca × grupo", () => {
    expect(d.matriz.Pernas).toEqual({ "Total Health": 3 });
    expect(d.matriz.Peito).toEqual({ Nautilus: 4, "Total Health": 1 });
  });

  it("cadastro diz QUAIS máquinas", () => {
    const k = Object.fromEntries(d.cadastro.map((p) => [p.chave, p]));
    expect(k.sem_medida.itens.map((i) => i.nome)).toEqual(["M d"]);
    expect(k.medida_suspeita.itens[0].extra).toBe("10 × 60 cm");
    expect(k.sem_linha.estacoes).toBe(20);
    expect(k.musc_sem_grupo.itens.map((i) => i.nome)).toEqual(["M e"]);
  });

  it("repetidos e únicos", () => {
    expect(d.repetidos[0]).toEqual({ nome: "M d", marca: "Movement", qtd: 20 });
    expect(d.unicos).toBe(2);
  });
});
