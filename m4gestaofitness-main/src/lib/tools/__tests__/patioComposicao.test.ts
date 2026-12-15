import { describe, expect, it } from "vitest";
import { compor, tipoDe, type Linha } from "@/lib/tools/patioAnalise";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";

function l(id: string, o: Partial<CatalogEquip> & { qtd: number }): Linha {
  const equip: CatalogEquip = {
    key: `care:${id}`, origem: "care", id, nome: `M ${id}`, marca: o.marca ?? "Technogym", linha: "L",
    codigo: `C-${id}`, setor: o.setor ?? "musculacao", comprimento_cm: 100, largura_cm: 200,
    photo_url: null, grupos: o.grupos ?? [], carga: o.carga ?? null,
  };
  return { equip, item: { equip_id: equip.key, qtd: o.qtd }, comprimento_cm: 100, largura_cm: 200, medidaManual: false };
}

describe("composição por tipo (bateria × anilheiro, 01/12)", () => {
  it("tipoDe abre a musculação pela carga", () => {
    expect(tipoDe({ setor: "musculacao", carga: "bateria" })).toBe("bateria");
    expect(tipoDe({ setor: "musculacao", carga: "bateria_anilheiro" })).toBe("bateria");
    expect(tipoDe({ setor: "musculacao", carga: "anilheiro" })).toBe("anilheiro");
    expect(tipoDe({ setor: "musculacao", carga: "motor_eletronico" })).toBe("eletronica");
    expect(tipoDe({ setor: "musculacao", carga: null })).toBe("musc_sem_tipo");
    expect(tipoDe({ setor: "cardio", carga: null })).toBe("cardio");
    expect(tipoDe({ setor: "peso_livre", carga: null })).toBe("peso_livre");
  });

  it("soma estações, modelos, área, marcas e bateria × anilheiro por grupo", () => {
    const c = compor([
      l("a", { qtd: 3, carga: "bateria", grupos: ["Costas"] }),
      l("b", { qtd: 2, carga: "anilheiro", grupos: ["Costas", "Bíceps"], marca: "Total Health" }),
      l("c", { qtd: 1, carga: "anilheiro", grupos: ["Bíceps", "Tríceps"], marca: "Total Health" }),
      l("d", { qtd: 5, setor: "cardio", marca: "Movement" }),
    ]);
    expect(c.porTipo.bateria).toMatchObject({ estacoes: 3, modelos: 1, areaM2: 6, comMedida: 3 });
    expect(c.porTipo.anilheiro.estacoes).toBe(3);
    expect(c.porTipo.anilheiro.marcas).toEqual([{ marca: "Total Health", estacoes: 3 }]);
    expect(c.porTipo.cardio.estacoes).toBe(5);
    expect(c.cargaPorGrupo.Costas).toEqual({ bateria: 3, anilheiro: 2 });
    // bíceps + tríceps na mesma máquina conta uma vez em Braços
    expect(c.cargaPorGrupo["Braços"]).toEqual({ bateria: 0, anilheiro: 3 });
  });
});
