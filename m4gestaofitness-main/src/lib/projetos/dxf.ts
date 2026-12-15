// Planta do térreo em DXF (AutoCAD R12, texto puro) a partir das medidas da versão — a mesma
// fonte da cena 3D, não uma leitura dela. Unidade: metro. Origem na quina esquerda da testada,
// y crescendo para o fundo do lote (a rua fica embaixo, como na planta impressa).
import {
  FUNDOS,
  loteDe,
  metros,
  projecaoDe,
  type Anexo,
  type Elemento,
  type Pt,
} from "@/lib/projetos/vilaprudente";

/** Camadas da planta: nome e cor ACI (1 vermelho, 3 verde, 5 azul, 7 branco/preto, 8 cinza). */
export const CAMADAS_DXF = {
  LOTE: 7,
  PROJECAO_ANDARES: 8,
  LOJAS: 1,
  VAGAS: 3,
  CIRCULACAO: 8,
  PEDESTRES: 5,
  PILARES: 7,
  TEXTOS: 7,
} as const;
type Camada = keyof typeof CAMADAS_DXF;

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

const linha = (c: Camada, a: Pt, b: Pt) =>
  ["0", "LINE", "8", c, "10", n(a[0]), "20", n(a[1]), "30", "0", "11", n(b[0]), "21", n(b[1]), "31", "0"];

/** Polígono fechado como POLYLINE (R12 não tem LWPOLYLINE). */
const poligono = (c: Camada, pts: Pt[]) => [
  "0", "POLYLINE", "8", c, "66", "1", "70", "1",
  ...pts.flatMap(([x, y]) => ["0", "VERTEX", "8", c, "10", n(x), "20", n(y), "30", "0"]),
  "0", "SEQEND", "8", c,
];

const retangulo = (c: Camada, e: Pick<Elemento, "x" | "y" | "w" | "h">) =>
  poligono(c, [
    [e.x, e.y],
    [e.x + e.w, e.y],
    [e.x + e.w, e.y + e.h],
    [e.x, e.y + e.h],
  ]);

/** Texto centrado no ponto (DXF não aceita acento fora do ANSI: troca por \U+ do AutoCAD). */
const texto = (t: string, x: number, y: number, altura: number) => [
  "0", "TEXT", "8", "TEXTOS", "10", n(x), "20", n(y), "30", "0", "40", n(altura),
  "1", t.replace(/[^\x20-\x7e]/g, (ch) => `\\U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`),
  "72", "1", "11", n(x), "21", n(y), "31", "0",
];

const NOME_AMBIENTE: Record<string, string> = {
  recepcao: "RECEPÇÃO",
  farmacia: "FARMÁCIA",
  "farmacia-anexo": "FARMÁCIA (anexo)",
  petshop: "PET SHOP",
  nucleo: "ESCADA E ELEVADOR",
};

export function plantaDxf(opts: {
  elementos: Elemento[];
  /** y da fachada dos andares (5 = no recuo frontal) */
  frente?: number;
  /** metros a mais de testada (simulação do terreno alargado) */
  extra?: number;
  /** quanto os andares alargam; sem ele, o `extra` inteiro */
  extraAndar?: number;
  /** terreno a mais na medida da matrícula (fundo próprio), em vez da faixa de fundo inteiro */
  anexo?: Anexo;
  /** outro terreno (Mercês): contorno do lote, dos andares e o fundo deles */
  lote?: Pt[];
  projecao?: Pt[];
  fundos?: number;
  titulo: string;
}): string {
  const frente = opts.frente ?? 5;
  const extra = opts.extra ?? 0;
  const proj =
    opts.projecao ??
    projecaoDe(opts.extraAndar ?? extra).map(([x, y]): Pt => [x, y === 5 ? frente : y]);
  const ents: string[] = [];
  const add = (xs: string[]) => ents.push(...xs);

  const lote = opts.lote ?? loteDe(extra, opts.anexo);
  add(poligono("LOTE", lote));
  add(poligono("PROJECAO_ANDARES", proj));
  for (const e of opts.elementos) {
    if (e.type === "ambiente") {
      add(retangulo("LOJAS", e));
      const nome = NOME_AMBIENTE[e.kind] ?? e.kind.toUpperCase();
      add(texto(nome, e.x + e.w / 2, e.y + e.h / 2 + 0.6, 0.7));
      add(texto(`${metros(e.w)} x ${metros(e.h)} m · ${Math.round(e.w * e.h)} m²`, e.x + e.w / 2, e.y + e.h / 2 - 0.6, 0.45));
    } else if (e.type === "vaga" || e.type === "moto") add(retangulo("VAGAS", e));
    else if (e.type === "corredor" || e.type === "acesso") add(retangulo("CIRCULACAO", e));
    else if (e.type === "pedestre") add(retangulo("PEDESTRES", e));
    else if (e.type === "pilar") add(retangulo("PILARES", e));
  }
  // testada e alinhamento dos fundos, para quem abre no CAD se orientar
  const xMax = Math.max(...lote.map(([x]) => x));
  add(linha("LOTE", [0, -0.01], [xMax, -0.01]));
  add(texto("RUA", xMax / 2, -2, 1));
  add(texto(opts.titulo, xMax / 2, Math.max(opts.fundos ?? FUNDOS, ...lote.map(([, y]) => y)) + 3, 1));

  const camadas = Object.entries(CAMADAS_DXF).flatMap(([nome, cor]) => [
    "0", "LAYER", "2", nome, "70", "0", "62", String(cor), "6", "CONTINUOUS",
  ]);
  return [
    "0", "SECTION", "2", "HEADER",
    "9", "$ACADVER", "1", "AC1009",
    "9", "$INSUNITS", "70", "6", // metros
    "0", "ENDSEC",
    "0", "SECTION", "2", "TABLES",
    "0", "TABLE", "2", "LAYER", "70", String(Object.keys(CAMADAS_DXF).length),
    ...camadas,
    "0", "ENDTAB",
    "0", "ENDSEC",
    "0", "SECTION", "2", "ENTITIES",
    ...ents,
    "0", "ENDSEC",
    "0", "EOF",
  ].join("\n");
}
