import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { aciMaisProxima, modeloDxf3d, nomeCamada } from "@/lib/projetos/dxf3d";
import { pecasDaCena } from "@/components/projetos/exportarIfc";

/** Uma parede de 4 × 0,2 × 3 m no térreo e uma máquina no grupo do layout. */
function cena() {
  const raiz = new THREE.Group();
  const terreo = new THREE.Group();
  terreo.name = "terreo";
  const branco = new THREE.MeshStandardMaterial({ color: 0xffffff });
  branco.name = "branco";
  const parede = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 0.2), branco);
  parede.position.set(2, 1.5, -1);
  terreo.add(parede);
  const maquinas = new THREE.Group();
  maquinas.name = "maquinas";
  const pivo = new THREE.Group();
  pivo.userData.ifcNome = "Leg Press";
  pivo.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16), branco));
  pivo.position.set(6, 0.5, -3);
  maquinas.add(pivo);
  raiz.add(terreo, maquinas);
  return raiz;
}

describe("modelo 3D em DXF (o «DWG» do Baixar)", () => {
  const { elementos } = pecasDaCena(cena());
  const pecas = elementos.map((e) =>
    e.props?.Camada === "Layout · máquinas"
      ? { pavimento: e.pavimento, nome: "Máquinas", tris: e.tris, cor: e.cor, rotulo: e.nome }
      : { pavimento: e.pavimento, nome: e.nome, tris: e.tris, cor: e.cor },
  );
  const dxf = modeloDxf3d({ titulo: "Mercês", pecas });
  const linhas = dxf.split("\n");
  const conta = (s: string) => linhas.filter((l) => l === s).length;

  it("é um DXF R12 bem formado, uma POLYFACE por peça", () => {
    expect(linhas[0]).toBe("999");
    expect(dxf).toContain("0\nSECTION\n2\nHEADER");
    expect(dxf.endsWith("0\nEOF")).toBe(true);
    expect(dxf).toContain("AC1009");
    expect(conta("POLYLINE")).toBe(2);
    expect(conta("SEQEND")).toBe(2);
  });

  it("vértices soldados: a parede tem 8 vértices e 12 faces; a máquina vira caixa", () => {
    const i = linhas.indexOf("POLYLINE");
    const cab = linhas.slice(i, i + 22);
    expect(cab[cab.indexOf("71") + 1]).toBe("8");
    expect(cab[cab.indexOf("72") + 1]).toBe("12");
    expect(conta("128")).toBe(24); // 12 faces da parede + 12 da caixa da máquina
  });

  it("z para cima, em metros: a parede vai de 0 a 3 m e fica em y = 0,9 a 1,1", () => {
    const zs: number[] = [], ys: number[] = [];
    for (let k = 0; k < linhas.length - 7; k++)
      if (linhas[k] === "VERTEX" && linhas[k + 2] === "TERREO_PAREDE" && linhas[k + 10] === "192") {
        ys.push(Number(linhas[k + 6]));
        zs.push(Number(linhas[k + 8]));
      }
    expect(zs.length).toBe(8);
    expect(Math.min(...zs)).toBe(0);
    expect(Math.max(...zs)).toBe(3);
    expect(Math.min(...ys)).toBeCloseTo(0.9);
    expect(Math.max(...ys)).toBeCloseTo(1.1);
  });

  it("diagonal de cada face sai escondida (índice negativo) dos dois lados; as quinas, não", () => {
    const negativos = linhas.filter((l, k) => /^-\d+$/.test(l) && ["71", "72", "73"].includes(linhas[k - 1]));
    expect(negativos.length).toBe(24); // 6 diagonais × 2 triângulos, na parede e na caixa da máquina
  });

  it("camadas por pavimento e tipo, só ASCII; o modelo da máquina escrito em cima dela", () => {
    expect(dxf).toContain("2\nTERREO_PAREDE");
    expect(dxf).toContain("2\nTERREO_MAQUINAS\n");
    expect(dxf).toContain("TERREO_MAQUINAS_NOMES");
    expect(dxf).toContain("1\nLeg Press");
    expect(nomeCamada("Térreo Guarda-corpo")).toBe("TERREO_GUARDA_CORPO");
  });

  it("cor: branco não vira o 7 (preto no fundo branco), vermelho é 1", () => {
    expect(aciMaisProxima([1, 1, 1])).toBe(255);
    expect(aciMaisProxima([1, 0, 0])).toBe(1);
  });

  it("peça grande sai em pedaços de até 32 000 faces", () => {
    const tris = new Float32Array(70000 * 9);
    for (let t = 0; t < 70000; t++) tris.set([t, 0, 0, t + 0.5, 1, 0, t, 0, 1], t * 9);
    const grande = modeloDxf3d({ titulo: "x", pecas: [{ pavimento: "Térreo", nome: "Teste", tris }] });
    expect(grande.split("\n").filter((l) => l === "POLYLINE").length).toBe(3);
  });
});
