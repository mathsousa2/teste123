import { describe, it, expect } from "vitest";
import { gerarIfc, guidIfc, realStep, textoStep, type ElementoIfc } from "@/lib/projetos/ifc";

// uma caixa 1 × 1 × 1 em triângulos (12), em coordenadas IFC
const cubo = (x = 0, y = 0, z = 0): number[] => {
  const P = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
  ].map(([a, b, c]) => [a + x, b + y, c + z]);
  const F = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return F.flatMap((f) => f.flatMap((i) => P[i]));
};
let semente = 1;
const aleatorio = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);

describe("IFC dos projetos (19/10)", () => {
  it("texto STEP: aspas dobradas e acento em \\X2\\", () => {
    expect(textoStep("Pilar d'água")).toBe("'Pilar d''\\X2\\00E1\\X0\\gua'");
    expect(textoStep("Térreo")).toBe("'T\\X2\\00E9\\X0\\rreo'");
  });

  it("número STEP sempre com ponto e sem -0", () => {
    expect(realStep(1)).toBe("1.");
    expect(realStep(-3.2)).toBe("-3.2");
    expect(realStep(-0.00001)).toBe("0.");
    expect(realStep(0.12345)).toBe("0.1235");
  });

  it("GlobalId com 22 caracteres do alfabeto do IFC, e o primeiro só de 0 a 3", () => {
    for (let i = 0; i < 50; i++) {
      const g = guidIfc(aleatorio);
      expect(g).toMatch(/^[0-3][0-9A-Za-z_$]{21}$/);
    }
  });

  it("pavimentos, peças no pavimento, terreno no site, salas com área, cubo sem vértice repetido", () => {
    const els: ElementoIfc[] = [
      { classe: "IfcWall", tipo: "STANDARD", nome: "Parede", pavimento: "Térreo", tris: cubo(), cor: [1, 1, 1], props: { Camada: "casca" } },
      { classe: "IfcSlab", tipo: "FLOOR", nome: "Laje", pavimento: "Mezanino", tris: cubo(0, 0, 5), props: { Camada: "mez" } },
      { classe: "IfcGeographicElement", tipo: "TERRAIN", nome: "Rua", pavimento: null, tris: cubo(0, -10, 0) },
    ];
    const ifc = gerarIfc({
      projeto: "Mercês",
      pavimentos: [
        { nome: "Mezanino", elevacao: 5 },
        { nome: "Térreo", elevacao: 0 },
      ],
      elementos: els,
      espacos: [{ nome: "Fitness", pavimento: "Mezanino", pts: [[0, 0], [17.5, 0], [17.5, 8], [0, 8]], z0: 5, z1: 8 }],
      data: "2026-10-19T00:00:00",
      aleatorio,
    });
    expect(ifc.startsWith("ISO-10303-21;\nHEADER;")).toBe(true);
    expect(ifc).toContain("FILE_SCHEMA(('IFC4'));");
    expect(ifc.trimEnd().endsWith("END-ISO-10303-21;")).toBe(true);
    expect(ifc.match(/IFCBUILDINGSTOREY\(/g)).toHaveLength(2);
    expect(ifc).toMatch(/IFCWALL\('[^']{22}',\$,'Parede',\$,\$,#\d+,#\d+,\$,\.STANDARD\.\);/);
    expect(ifc).toMatch(/IFCSLAB\(.*\.FLOOR\.\);/);
    expect(ifc).toMatch(/IFCGEOGRAPHICELEMENT\(.*\.TERRAIN\.\);/);
    // o cubo sai com 8 vértices e 12 triângulos
    const pts = ifc.match(/IFCCARTESIANPOINTLIST3D\(\((.*)\)\);/)![1];
    expect(pts.match(/\(/g)).toHaveLength(8);
    // térreo e mezanino: cada um com o seu IfcRelContainedInSpatialStructure, a rua no site
    expect(ifc.match(/IFCRELCONTAINEDINSPATIALSTRUCTURE\(/g)).toHaveLength(3);
    expect(ifc).toMatch(/IFCSPACE\(.*'Fitness',\.ELEMENT\.,\.INTERNAL\.,\$\);/);
    expect(ifc).toContain("IFCAREAMEASURE(140.)");
    // nenhum número sem ponto decimal nas coordenadas
    for (const m of ifc.matchAll(/IFCCARTESIANPOINT\(\(([^)]*)\)\)/g))
      for (const n of m[1].split(",")) expect(n).toMatch(/^-?\d+\.\d*$/);
    // referências: todo #n usado existe
    const definidos = new Set([...ifc.matchAll(/^#(\d+)=/gm)].map((m) => m[1]));
    for (const m of ifc.matchAll(/#(\d+)/g)) expect(definidos.has(m[1])).toBe(true);
  });
});
