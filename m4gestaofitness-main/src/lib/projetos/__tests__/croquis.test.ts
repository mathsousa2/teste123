import { describe, expect, it } from "vitest";
import { croquiDe, linkCroqui } from "@/lib/projetos/croquis";
import { VERSOES, versao } from "@/lib/projetos/vilaprudente";
import * as JB from "@/lib/projetos/jabaquara";
import * as SN from "@/lib/projetos/santana";
import * as MC from "@/lib/projetos/merces";
import { area } from "@/lib/projetos/merces";

describe("croqui genérico dos projetos (16/10)", () => {
  it("todas as versões da Vila Prudente montam, com os elementos da versão no térreo", () => {
    for (const v of VERSOES) {
      const c = croquiDe("vilaprudente", v.k)!;
      expect(c).not.toBeNull();
      expect(c.folhas[0].elementos).toBe(versao(v.k).elementos);
      expect(c.lote.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("Jabaquara e Mercês de dois andares: os mesmos elementos e a mesma projeção das libs", () => {
    for (const v of ["7lados", "5lados"] as const) {
      const c = croquiDe("jabaquara", v)!;
      expect(c.folhas[0].elementos).toEqual(JB.elementosDe(v));
      expect(c.folhas[1].predio).toEqual(JB.projecaoDe(v));
    }
    for (const v of ["academia", "farmacia"] as const) {
      const c = croquiDe("merces2", v)!;
      expect(c.folhas[0].elementos).toEqual(MC.elementosDe(v));
      expect(c.folhas[1].predio).toEqual(MC.geometriaDe(v).projecao);
    }
  });

  it("Santana: espelhada (esquina à esquerda), subsolo, recepção chanfrada, mezanino; terreno só com a implantação", () => {
    const c = croquiDe("santana", null)!;
    expect(area(c.lote)).toBeCloseTo(area(SN.LOTE), 6);
    expect(area(c.implantacao.predio)).toBeCloseTo(SN.AREA_TERREO, 6);
    expect(c.folhas.map((f) => f.titulo)).toEqual(["Subsolo · −3,20", "Térreo · ±0,00", "Mezanino · +4,50"]);
    expect(area(c.folhas[0].predio!)).toBeCloseTo(SN.AREA_SUBSOLO, 6);
    expect(c.folhas[0].elementos).toHaveLength(SN.ELEMENTOS_SUBSOLO.length);
    const terreo = c.folhas[1];
    expect(terreo.ambientes).toHaveLength(1);
    expect(terreo.ambientes![0].nome).toBe("RECEPÇÃO");
    expect(area(terreo.ambientes![0].pts)).toBeCloseTo(SN.areaRecepcao(), 6);
    // o retângulo da recepção saiu da lista (no lugar dele, o polígono chanfrado)
    expect(terreo.elementos).toHaveLength(SN.ELEMENTOS.length - 1);
    expect(area(c.folhas[2].predio!)).toBeCloseTo(SN.AREA_MEZANINO, 6);
    expect(c.ruaLateral?.lado).toBe("esquerda");
    expect(croquiDe("santana", "terreno")!.folhas).toHaveLength(0);
  });

  it("Shopping: o lote inteiro é o prédio, sem rua; projeto ou versão desconhecidos dão null", () => {
    const c = croquiDe("shopping", "9")!;
    expect(c.rua).toBeNull();
    expect(c.folhas[0].predio).toEqual(c.lote);
    expect(croquiDe("shopping", "7")).toBeNull();
    expect(croquiDe("vilaprudente", "nao-existe")).toBeNull();
    expect(croquiDe("outro", null)).toBeNull();
  });

  it("o link leva projeto, versão e a volta para a página do 3D", () => {
    expect(linkCroqui("jabaquara", "5lados", "/projetos/jabaquara2")).toBe(
      "/projetos/croqui?p=jabaquara&v=5lados&volta=%2Fprojetos%2Fjabaquara2",
    );
    expect(linkCroqui("santana", null, "/projetos/santana")).toBe(
      "/projetos/croqui?p=santana&volta=%2Fprojetos%2Fsantana",
    );
  });
});
