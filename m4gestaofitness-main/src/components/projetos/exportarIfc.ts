// Da cena 3D de um projeto para o IFC (ver src/lib/projetos/ifc.ts). Cada cena dá nome aos seus grupos
// (os pavimentos e as camadas: sub, terreo, mez, cob, l1, rua, carros…) e aos materiais (parede, laje,
// pilar, vidro…); daqui sai o tipo de cada peça, pelo material e pela forma (fina e alta = parede,
// rasa e larga = laje). Só entra o que está ligado na tela; letreiros, cotas e linhas ficam de fora.
// As máquinas do M4 Layout viram uma caixa com o nome do aparelho (a malha do fabricante pesaria
// centenas de MB em IFC e não serve à arquiteta).
import * as THREE from "three";
import { gerarIfc, type ClasseIfc, type ElementoIfc, type EspacoIfc, type PavimentoIfc } from "@/lib/projetos/ifc";

/** Grupos que ficam no terreno (IfcSite) e não num pavimento. */
const DO_TERRENO = new Set(["rua", "grama", "vizinhos", "terreno"]);
/** O pavimento de cada grupo, quando a tela não manda os pavimentos (as cenas da família Vila Prudente). */
const PAVIMENTO_DO_GRUPO: Record<string, string> = {
  sub: "Subsolo",
  terreo: "Térreo",
  casca: "Térreo",
  lojas: "Térreo",
  vagas: "Térreo",
  travadas: "Térreo",
  lote: "Térreo",
  l1: "1º pavimento",
  l2: "2º pavimento",
  mez: "Mezanino",
  cob: "Cobertura",
};
const NOME_DO_MATERIAL: Record<string, string> = {
  preto: "Fachada",
  branco: "Parede",
  laje: "Laje",
  vidro: "Vidro",
  guarda: "Guarda-corpo",
  caixilho: "Caixilho",
  pilar: "Pilar",
  faixa: "Sinalização de piso",
  zebra: "Sinalização de piso",
  travada: "Vaga travada",
  corredor: "Pista",
  piso: "Piso",
  pisoAcademia: "Piso da academia",
  calcada: "Calçada",
  rua: "Rua",
  concreto: "Concreto",
  viz: "Vizinho",
  vizJan: "Vizinho",
};

type Classe = { classe: ClasseIfc; tipo?: string; nome: string };

function classificar(grupo: string, mat: string, dx: number, dy: number, dz: number, temTextura: boolean): Classe {
  const nomeMat = NOME_DO_MATERIAL[mat] ?? (mat || "Elemento");
  if (grupo === "rua" || grupo === "grama" || grupo === "terreno")
    return { classe: "IfcGeographicElement", tipo: "TERRAIN", nome: grupo === "grama" ? "Grama" : nomeMat };
  if (grupo === "vizinhos") return { classe: "IfcBuildingElementProxy", nome: "Vizinho" };
  if (grupo === "carros") return { classe: "IfcBuildingElementProxy", nome: "Carro (ilustrativo)" };
  if (temTextura) return { classe: "IfcBuildingElementProxy", nome: "Comunicação visual" };
  if (mat === "vidro") return { classe: "IfcPlate", tipo: "CURTAIN_PANEL", nome: "Vidro" };
  if (mat === "caixilho") return { classe: "IfcMember", tipo: "MULLION", nome: "Caixilho" };
  if (mat === "guarda") return { classe: "IfcRailing", tipo: "GUARDRAIL", nome: "Guarda-corpo" };
  if (mat === "faixa" || mat === "zebra" || mat === "travada") return { classe: "IfcBuildingElementProxy", nome: nomeMat };
  const fino = Math.min(dx, dy),
    longo = Math.max(dx, dy);
  if (mat === "pilar" || (dz > 1.5 && longo <= 1)) return { classe: "IfcColumn", tipo: "COLUMN", nome: "Pilar" };
  if (dz >= 0.6 && fino <= 0.45 && longo >= 0.6)
    return { classe: "IfcWall", tipo: "STANDARD", nome: mat === "concreto" ? "Muro de concreto" : mat === "preto" ? "Fachada" : "Parede" };
  if (dz <= 0.6 && longo >= 1)
    return grupo === "cob"
      ? { classe: "IfcSlab", tipo: "ROOF", nome: "Cobertura" }
      : { classe: "IfcSlab", tipo: "FLOOR", nome: mat === "branco" || mat === "preto" ? "Laje" : nomeMat };
  return { classe: "IfcBuildingElementProxy", nome: nomeMat };
}

const corDe = (m: THREE.Material): [number, number, number] | undefined => {
  const c = (m as THREE.MeshStandardMaterial).color;
  return c ? [c.r, c.g, c.b] : undefined;
};
const transparenciaDe = (m: THREE.Material) => (m.transparent ? Math.min(0.9, 1 - (m.opacity ?? 1)) : 0);

/** three (y para cima, z = −y da planta) → IFC (x, y da planta, z para cima). */
function triangulos(m: THREE.Mesh): number[] {
  const pos = m.geometry.getAttribute("position");
  if (!pos) return [];
  const ix = m.geometry.getIndex();
  const n = ix ? ix.count : pos.count;
  const v = new THREE.Vector3();
  const out: number[] = new Array(n * 3);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld);
    out[i * 3] = v.x;
    out[i * 3 + 1] = -v.z;
    out[i * 3 + 2] = v.y;
  }
  return out;
}
function caixaTris(b: THREE.Box3): number[] {
  // a caixa em coordenadas IFC: x, y = −z, z = y
  const [x0, x1, y0, y1, z0, z1] = [b.min.x, b.max.x, -b.max.z, -b.min.z, b.min.y, b.max.y];
  const P = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const F = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return F.flatMap((f) => f.flatMap((i) => P[i]));
}

function temAncestral(o: THREE.Object3D, a: THREE.Object3D): boolean {
  for (let p = o.parent; p; p = p.parent) if (p === a) return true;
  return false;
}

/**
 * O IFC da cena. Sem `pavimentos`, cada grupo cai no pavimento do seu nome (PAVIMENTO_DO_GRUPO), com a
 * cota do ponto mais baixo dele; com `pavimentos` (a Mercês manda os seus), cada peça cai no
 * pavimento mais alto cuja cota fica até 0,35 abaixo do pé dela.
 */
export function cenaParaIfc(
  cena: THREE.Object3D,
  o: { projeto: string; pavimentos?: PavimentoIfc[]; espacos?: EspacoIfc[] },
): string {
  const { elementos, pavimentos } = pecasDaCena(cena, o.pavimentos);
  return gerarIfc({ projeto: o.projeto, pavimentos, elementos, espacos: o.espacos });
}

/** As peças da cena já classificadas, em coordenadas da planta (z para cima) — servem ao IFC e ao DXF 3D. */
export function pecasDaCena(
  cena: THREE.Object3D,
  pavimentosDaTela?: PavimentoIfc[],
): { elementos: ElementoIfc[]; pavimentos: PavimentoIfc[] } {
  const o = { pavimentos: pavimentosDaTela };
  cena.updateMatrixWorld(true);
  const elementos: ElementoIfc[] = [];
  const pisoGrupo = new Map<string, number>();
  const caixa = new THREE.Box3();

  const porCota = (z: number) => {
    const ps = [...(o.pavimentos ?? [])].sort((a, b) => a.elevacao - b.elevacao);
    let p = ps[0]?.nome ?? null;
    for (const q of ps) if (z >= q.elevacao - 0.35) p = q.nome;
    return p;
  };

  // os grupos com nome conhecido, em qualquer profundidade (a Santana pendura os seus num «mundo»)
  const conhecidos = new Set([...Object.keys(PAVIMENTO_DO_GRUPO), ...DO_TERRENO, "carros", "maquinas"]);
  const grupos: THREE.Object3D[] = [];
  cena.traverseVisible((ob) => {
    if (ob !== cena && conhecidos.has(ob.name) && !grupos.some((g) => ob.parent && temAncestral(ob, g))) grupos.push(ob);
  });
  for (const grupo of grupos) {
    const nomeGrupo = grupo.name;
    const doTerreno = DO_TERRENO.has(nomeGrupo);
    if (!doTerreno && !o.pavimentos && !PAVIMENTO_DO_GRUPO[nomeGrupo] && nomeGrupo !== "carros" && nomeGrupo !== "maquinas") continue;

    if (nomeGrupo === "maquinas") {
      // uma caixa por aparelho carregado (o pivô traz o nome do modelo)
      for (const filho of grupo.children) {
        if (!filho.visible || !filho.userData.ifcNome) continue;
        caixa.setFromObject(filho, true); // precisa: a solta dos GLB comprimidos sai até 1 m maior
        if (caixa.isEmpty()) continue;
        elementos.push({
          classe: "IfcFurniture",
          nome: String(filho.userData.ifcNome),
          pavimento: o.pavimentos ? porCota(caixa.min.y) : "Térreo",
          tris: caixaTris(caixa),
          cor: [0.15, 0.16, 0.18],
          props: { Camada: "Layout · máquinas" },
        });
      }
      continue;
    }

    grupo.traverseVisible((ob) => {
      const m = ob as THREE.Mesh;
      if (!m.isMesh || (ob as THREE.Object3D & { isSprite?: boolean }).isSprite) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mat || (mat.transparent && (mat.opacity ?? 1) < 0.2)) return; // zonas de uso, guias
      caixa.setFromObject(m);
      if (caixa.isEmpty()) return;
      const s = caixa.getSize(new THREE.Vector3());
      const temTextura = !!(mat as THREE.MeshStandardMaterial).map;
      const c = classificar(nomeGrupo, mat.name, s.x, s.z, s.y, temTextura);
      let pavimento: string | null = null;
      if (!doTerreno) {
        pavimento = o.pavimentos ? porCota(caixa.min.y) : (PAVIMENTO_DO_GRUPO[nomeGrupo] ?? "Térreo");
        if (!o.pavimentos) pisoGrupo.set(pavimento, Math.min(pisoGrupo.get(pavimento) ?? Infinity, caixa.min.y));
      }
      elementos.push({
        ...c,
        pavimento,
        tris: triangulos(m),
        cor: corDe(mat),
        transparencia: transparenciaDe(mat),
        props: { Camada: nomeGrupo, Material: NOME_DO_MATERIAL[mat.name] ?? (mat.name || "—") },
      });
    });
  }

  const pavimentos =
    o.pavimentos ??
    [...pisoGrupo].map(([nome, z]) => ({ nome, elevacao: nome === "Térreo" ? 0 : Math.round(z * 100) / 100 }));
  return { elementos, pavimentos };
}
