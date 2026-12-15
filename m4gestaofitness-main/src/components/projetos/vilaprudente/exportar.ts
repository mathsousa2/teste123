// Baixar o projeto (botão «Baixar», de todos desde 19/10, convidado inclusive): os formatos 3D saem
// da cena que está na tela, só com as camadas ligadas; o PNG é a vista atual em 4K; o DXF sai das
// medidas da versão; o IFC (19/10) sai da cena com o tipo de cada peça (exportarIfc.ts); o DWG (28/10)
// é um DXF 3D das mesmas peças, que o AutoCAD abre e salva como .dwg (dxf3d.ts).
// Os exportadores do three.js entram por import dinâmico: só pesam quando alguém baixa.
import * as THREE from "three";
import type { Cena } from "@/components/projetos/vilaprudente/cena";
import { plantaDxf } from "@/lib/projetos/dxf";
import type { Anexo, Elemento, Pt } from "@/lib/projetos/vilaprudente";
import type { EspacoIfc, PavimentoIfc } from "@/lib/projetos/ifc";

export type FormatoBaixar = "glb" | "usdz" | "obj" | "stl" | "png" | "dxf" | "ifc" | "dwg";

/** Nome de arquivo sem os caracteres que o Finder/Windows recusam. */
export const nomeArquivo = (base: string, ext: string) =>
  `${base.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim()}.${ext}`;

function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Cópia da cena só com o que está visível, já nas posições do mundo — o OBJ, o STL e o USDZ
 * exportam tudo o que recebem, ligado ou não. Geometria e material são compartilhados (não copia).
 */
function soVisivel(cena: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  cena.updateMatrixWorld(true);
  cena.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const c = new THREE.Mesh(m.geometry, m.material);
    c.matrixAutoUpdate = false;
    c.matrix.copy(m.matrixWorld);
    c.matrixWorld.copy(m.matrixWorld);
    c.name = m.name;
    g.add(c);
  });
  return g;
}

export async function baixarProjeto(
  f: FormatoBaixar,
  // só a foto e a cena inteira: serve a qualquer cena de projeto (Santana tem camadas próprias)
  cena: Pick<Cena, "foto" | "objeto">,
  v: {
    titulo: string;
    elementos: Elemento[];
    frente?: number;
    extra?: number;
    extraAndar?: number;
    anexo?: Anexo;
    /** outro terreno (Mercês): contorno do lote, dos andares e o fundo deles, no lugar dos da Vila Prudente */
    lote?: Pt[];
    projecao?: Pt[];
    fundos?: number;
    /** IFC: os pavimentos com a cota (sem eles, cada grupo da cena dá o seu) e as salas */
    pavimentos?: PavimentoIfc[];
    espacos?: EspacoIfc[];
  },
): Promise<void> {
  const nome = (ext: string) => nomeArquivo(v.titulo, ext);
  if (f === "png") {
    const url = cena.foto(3840, 2160);
    baixarBlob(await (await fetch(url)).blob(), nome("png"));
    return;
  }
  if (f === "dxf") {
    const dxf = plantaDxf({ ...v });
    baixarBlob(new Blob([dxf], { type: "application/dxf" }), nome("dxf"));
    return;
  }
  const cenaToda = cena.objeto();
  if (f === "dwg") {
    const { pecasDaCena } = await import("@/components/projetos/exportarIfc");
    const { modeloDxf3d } = await import("@/lib/projetos/dxf3d");
    const { elementos } = pecasDaCena(cenaToda, v.pavimentos);
    const pecas = elementos
      .filter((e) => e.nome !== "Comunicação visual") // letreiro é textura: no CAD vira chapa sem desenho
      .map((e) =>
        e.props?.Camada === "Layout · máquinas"
          ? { pavimento: e.pavimento, nome: "Máquinas", tris: e.tris, cor: e.cor, rotulo: e.nome }
          : { pavimento: e.pavimento, nome: e.nome, tris: e.tris, cor: e.cor },
      );
    const dxf = modeloDxf3d({ titulo: v.titulo, pecas });
    // .dxf no nome: é o que o arquivo é; o AutoCAD abre e «Salvar como» grava o .dwg
    baixarBlob(new Blob([dxf], { type: "application/dxf" }), nomeArquivo(`${v.titulo} 3D`, "dxf"));
    return;
  }
  if (f === "ifc") {
    const { cenaParaIfc } = await import("@/components/projetos/exportarIfc");
    const ifc = cenaParaIfc(cenaToda, { projeto: v.titulo, pavimentos: v.pavimentos, espacos: v.espacos });
    baixarBlob(new Blob([ifc], { type: "application/x-step" }), nome("ifc"));
    return;
  }
  if (f === "glb") {
    const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
    const glb = (await new GLTFExporter().parseAsync(cenaToda, {
      binary: true,
      onlyVisible: true,
    })) as ArrayBuffer;
    baixarBlob(new Blob([glb], { type: "model/gltf-binary" }), nome("glb"));
    return;
  }
  const vis = soVisivel(cenaToda);
  if (f === "usdz") {
    const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
    const usdz = await new USDZExporter().parse(vis as unknown as THREE.Scene, {
      quickLookCompatible: true,
    });
    baixarBlob(new Blob([usdz as Uint8Array<ArrayBuffer>], { type: "model/vnd.usdz+zip" }), nome("usdz"));
    return;
  }
  if (f === "obj") {
    const { OBJExporter } = await import("three/examples/jsm/exporters/OBJExporter.js");
    baixarBlob(new Blob([new OBJExporter().parse(vis)], { type: "text/plain" }), nome("obj"));
    return;
  }
  const { STLExporter } = await import("three/examples/jsm/exporters/STLExporter.js");
  const stl = new STLExporter().parse(vis, { binary: true }) as DataView;
  baixarBlob(new Blob([stl.buffer as ArrayBuffer], { type: "model/stl" }), nome("stl"));
}
