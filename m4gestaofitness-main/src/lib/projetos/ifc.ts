// IFC dos projetos (Gustavo, 19/10: «preciso liberar o download para convidados também nos projetos,
// aproveite e já inclua a versão IFC»). IFC4 escrito à mão (STEP, ISO 10303-21), sem biblioteca:
// cada peça da cena vira um elemento com o seu tipo — parede, laje, pilar, vidro, guarda-corpo… —
// no seu pavimento, com a cor da tela e uma ficha de propriedades; as salas viram IfcSpace com área.
// A geometria vai em malha de triângulos (IfcTriangulatedFaceSet), em metros, Z para cima.
// Quem decide o tipo de cada peça é o exportador (components/projetos/vilaprudente/exportar.ts).

export type ClasseIfc =
  | "IfcWall"
  | "IfcSlab"
  | "IfcColumn"
  | "IfcPlate"
  | "IfcMember"
  | "IfcRailing"
  | "IfcFurniture"
  | "IfcGeographicElement"
  | "IfcBuildingElementProxy";

/** Uma peça: triângulos soltos (9 números por triângulo, já em coordenadas IFC). */
export type ElementoIfc = {
  classe: ClasseIfc;
  /** PredefinedType do IFC (FLOOR, ROOF, CURTAIN_PANEL…); NOTDEFINED quando não há */
  tipo?: string;
  nome: string;
  /** null = no terreno (IfcSite), não num pavimento */
  pavimento: string | null;
  tris: ArrayLike<number>;
  cor?: [number, number, number];
  /** 0 = opaco, 1 = invisível */
  transparencia?: number;
  props?: Record<string, string>;
};
export type EspacoIfc = { nome: string; pavimento: string; pts: [number, number][]; z0: number; z1: number };
export type PavimentoIfc = { nome: string; elevacao: number };

const CLASSES_COM_TIPO: Record<ClasseIfc, string> = {
  IfcWall: "NOTDEFINED",
  IfcSlab: "FLOOR",
  IfcColumn: "COLUMN",
  IfcPlate: "NOTDEFINED",
  IfcMember: "NOTDEFINED",
  IfcRailing: "NOTDEFINED",
  IfcFurniture: "NOTDEFINED",
  IfcGeographicElement: "TERRAIN",
  IfcBuildingElementProxy: "NOTDEFINED",
};

/* ---------- STEP: texto, número e GlobalId ---------- */

/** Texto STEP: aspas dobradas, barra dobrada e o que não é ASCII em \X2\…\X0\ (UTF-16, maiúsculas). */
export function textoStep(s: string): string {
  let o = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === "'") o += "''";
    else if (ch === "\\") o += "\\\\";
    else if (c >= 32 && c < 127) o += ch;
    else {
      const u = ch.length === 2 ? [ch.charCodeAt(0), ch.charCodeAt(1)] : [c];
      o += "\\X2\\" + u.map((x) => x.toString(16).toUpperCase().padStart(4, "0")).join("") + "\\X0\\";
    }
  }
  return `'${o}'`;
}

/** Número STEP: sempre com ponto (1. e não 1), até 4 casas (0,1 mm), sem -0. */
export function realStep(n: number): string {
  if (!Number.isFinite(n)) return "0.";
  let s = (Math.round(n * 1e4) / 1e4).toFixed(4).replace(/0+$/, "");
  if (s === "-0.") s = "0.";
  return s;
}

const B64 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
/** IfcGloballyUniqueId: 128 bits em 22 caracteres (2 bits no primeiro, 6 em cada um dos outros 21). */
export function guidIfc(aleatorio: () => number = Math.random): string {
  let n = 0n;
  for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(Math.floor(aleatorio() * 256) & 255);
  let s = "";
  for (let i = 0; i < 21; i++) {
    s = B64[Number(n & 63n)] + s;
    n >>= 6n;
  }
  return B64[Number(n & 3n)] + s;
}

/* ---------- o arquivo ---------- */

export function gerarIfc(o: {
  projeto: string;
  pavimentos: PavimentoIfc[];
  elementos: ElementoIfc[];
  espacos?: EspacoIfc[];
  /** ISO 8601; vem de fora para o teste ser determinístico */
  data?: string;
  aleatorio?: () => number;
}): string {
  const linhas: string[] = [];
  let id = 0;
  const e = (txt: string) => {
    linhas.push(`#${++id}=${txt};`);
    return `#${id}`;
  };
  const g = () => textoStep(guidIfc(o.aleatorio));
  const pt3 = (x: number, y: number, z: number) => e(`IFCCARTESIANPOINT((${realStep(x)},${realStep(y)},${realStep(z)}))`);
  const lista = (xs: string[]) => `(${xs.join(",")})`;

  // unidades, contexto e a colocação única (tudo em coordenadas do mundo)
  const origem = pt3(0, 0, 0);
  const eixoMundo = e(`IFCAXIS2PLACEMENT3D(${origem},$,$)`);
  const ctx = e(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${eixoMundo},$)`);
  const corpo = e(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
  const unidades = e(
    `IFCUNITASSIGNMENT(${lista([
      e("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)"),
      e("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)"),
      e("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)"),
      e("IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)"),
    ])})`,
  );
  const projeto = e(`IFCPROJECT(${g()},$,${textoStep(o.projeto)},$,$,$,$,(${ctx}),${unidades})`);
  const lugar = e(`IFCLOCALPLACEMENT($,${eixoMundo})`);
  const site = e(`IFCSITE(${g()},$,'Terreno',$,$,${lugar},$,$,.ELEMENT.,$,$,$,$,$)`);
  const predio = e(`IFCBUILDING(${g()},$,${textoStep(o.projeto)},$,$,${lugar},$,$,.ELEMENT.,$,$,$)`);
  e(`IFCRELAGGREGATES(${g()},$,$,$,${projeto},(${site}))`);
  e(`IFCRELAGGREGATES(${g()},$,$,$,${site},(${predio}))`);

  const pavs = [...o.pavimentos].sort((a, b) => a.elevacao - b.elevacao);
  const pavId = new Map<string, string>();
  for (const p of pavs) {
    const pl = e(`IFCLOCALPLACEMENT(${lugar},${e(`IFCAXIS2PLACEMENT3D(${pt3(0, 0, p.elevacao)},$,$)`)})`);
    pavId.set(p.nome, e(`IFCBUILDINGSTOREY(${g()},$,${textoStep(p.nome)},$,$,${pl},$,$,.ELEMENT.,${realStep(p.elevacao)})`));
  }
  if (pavs.length) e(`IFCRELAGGREGATES(${g()},$,$,$,${predio},${lista([...pavId.values()])})`);

  // cor por (r, g, b, transparência): um estilo por combinação
  const estilos = new Map<string, string>();
  const estilo = (cor: [number, number, number], tr: number) => {
    const k = `${cor.map((c) => c.toFixed(3)).join(",")}|${tr.toFixed(2)}`;
    let s = estilos.get(k);
    if (!s) {
      const rgb = e(`IFCCOLOURRGB($,${cor.map(realStep).join(",")})`);
      s = e(`IFCSURFACESTYLE($,.BOTH.,(${e(`IFCSURFACESTYLESHADING(${rgb},${realStep(tr)})`)}))`);
      estilos.set(k, s);
    }
    return s;
  };
  // a mesma ficha para as peças com as mesmas propriedades
  const fichas = new Map<string, { pset: string; objs: string[] }>();

  const noPav = new Map<string, string[]>();
  const noSite: string[] = [];
  for (const el of o.elementos) {
    const t = el.tris;
    if (t.length < 9) continue;
    // vértices repetidos viram um só (ao 0,1 mm)
    const idx = new Map<string, number>();
    const pts: string[] = [];
    const faces: string[] = [];
    for (let i = 0; i + 8 < t.length; i += 9) {
      const f: number[] = [];
      for (let v = 0; v < 3; v++) {
        const x = t[i + v * 3],
          y = t[i + v * 3 + 1],
          z = t[i + v * 3 + 2];
        const k = `${realStep(x)},${realStep(y)},${realStep(z)}`;
        let n = idx.get(k);
        if (n === undefined) {
          n = pts.length + 1;
          idx.set(k, n);
          pts.push(`(${k})`);
        }
        f.push(n);
      }
      if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) faces.push(`(${f.join(",")})`);
    }
    if (!faces.length) continue;
    const malha = e(`IFCTRIANGULATEDFACESET(${e(`IFCCARTESIANPOINTLIST3D((${pts.join(",")}))`)},$,$,(${faces.join(",")}),$)`);
    if (el.cor) e(`IFCSTYLEDITEM(${malha},(${estilo(el.cor, el.transparencia ?? 0)}),$)`);
    const forma = e(`IFCPRODUCTDEFINITIONSHAPE($,$,(${e(`IFCSHAPEREPRESENTATION(${corpo},'Body','Tessellation',(${malha}))`)}))`);
    const tipo = el.tipo ?? CLASSES_COM_TIPO[el.classe];
    // todas estas classes terminam em (…, Tag, PredefinedType) no IFC4
    const obj = e(`${el.classe.toUpperCase()}(${g()},$,${textoStep(el.nome)},$,$,${lugar},${forma},$,.${tipo}.)`);
    if (el.pavimento && pavId.has(el.pavimento)) {
      const l = noPav.get(el.pavimento) ?? [];
      l.push(obj);
      noPav.set(el.pavimento, l);
    } else noSite.push(obj);
    if (el.props && Object.keys(el.props).length) {
      const k = JSON.stringify(el.props);
      let f = fichas.get(k);
      if (!f) {
        const vals = Object.entries(el.props).map(([n, v]) =>
          e(`IFCPROPERTYSINGLEVALUE(${textoStep(n)},$,IFCLABEL(${textoStep(v)}),$)`),
        );
        f = { pset: e(`IFCPROPERTYSET(${g()},$,'M4_Projeto',$,${lista(vals)})`), objs: [] };
        fichas.set(k, f);
      }
      f.objs.push(obj);
    }
  }

  // salas: extrusão do contorno, com a área na ficha
  const espacosPav = new Map<string, string[]>();
  for (const s of o.espacos ?? []) {
    if (s.pts.length < 3 || !pavId.has(s.pavimento)) continue;
    const contorno = [...s.pts, s.pts[0]].map(([x, y]) => e(`IFCCARTESIANPOINT((${realStep(x)},${realStep(y)}))`));
    const perfil = e(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,${textoStep(s.nome)},${e(`IFCPOLYLINE(${lista(contorno)})`)})`);
    const solido = e(
      `IFCEXTRUDEDAREASOLID(${perfil},${e(`IFCAXIS2PLACEMENT3D(${pt3(0, 0, s.z0)},$,$)`)},${e("IFCDIRECTION((0.,0.,1.))")},${realStep(s.z1 - s.z0)})`,
    );
    const forma = e(`IFCPRODUCTDEFINITIONSHAPE($,$,(${e(`IFCSHAPEREPRESENTATION(${corpo},'Body','SweptSolid',(${solido}))`)}))`);
    const sala = e(`IFCSPACE(${g()},$,${textoStep(s.nome)},$,$,${lugar},${forma},${textoStep(s.nome)},.ELEMENT.,.INTERNAL.,$)`);
    const area = Math.abs(s.pts.reduce((a, [x, y], i) => a + x * s.pts[(i + 1) % s.pts.length][1] - s.pts[(i + 1) % s.pts.length][0] * y, 0)) / 2;
    const valor = e(`IFCPROPERTYSINGLEVALUE(${textoStep("Área (m²)")},$,IFCAREAMEASURE(${realStep(area)}),$)`);
    const ficha = e(`IFCPROPERTYSET(${g()},$,'M4_Projeto',$,(${valor}))`);
    e(`IFCRELDEFINESBYPROPERTIES(${g()},$,$,$,(${sala}),${ficha})`);
    const l = espacosPav.get(s.pavimento) ?? [];
    l.push(sala);
    espacosPav.set(s.pavimento, l);
  }
  for (const [p, l] of espacosPav) e(`IFCRELAGGREGATES(${g()},$,$,$,${pavId.get(p)},${lista(l)})`);

  for (const [p, l] of noPav) e(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${g()},$,$,$,${lista(l)},${pavId.get(p)})`);
  if (noSite.length) e(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${g()},$,$,$,${lista(noSite)},${site})`);
  for (const f of fichas.values()) e(`IFCRELDEFINESBYPROPERTIES(${g()},$,$,$,${lista(f.objs)},${f.pset})`);

  const data = o.data ?? new Date().toISOString().slice(0, 19);
  return [
    "ISO-10303-21;",
    "HEADER;",
    "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
    `FILE_NAME(${textoStep(o.projeto + ".ifc")},${textoStep(data)},('M4 Gestao Fitness'),('M4 Gestao Fitness'),'M4 Projetos','M4 Projetos','');`,
    "FILE_SCHEMA(('IFC4'));",
    "ENDSEC;",
    "DATA;",
    ...linhas,
    "ENDSEC;",
    "END-ISO-10303-21;",
    "",
  ].join("\n");
}
