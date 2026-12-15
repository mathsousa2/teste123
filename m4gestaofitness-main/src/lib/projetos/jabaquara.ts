// Jabaquara — academia sem farmácia na Rua dos Marapés, esquina com a Rua Guian, Cupecê
// (medidas em metros). Releitura do Vila Prudente / Mercês só academia para a área remanescente
// do lote da matrícula 77.810. A cena mora em src/components/projetos/jabaquara/cena.ts; tipos,
// camadas, cotas e contagem de vagas vêm de src/lib/projetos/vilaprudente.ts.
//
// Pedido do Gustavo (07/10): «igual /vilaprudente/ porém sem farmácia. 800 m² cada pavimento da
// academia (2 pavimentos) / 1 recepção no térreo com 80 m² em formato simétrico», na área
// remanescente do levantamento. Endereço: /projetos/jabaquara.

import { contarVagas, metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";
import {
  calcularOutorga,
  linhaNumeros,
  linhasMedidas,
  type RegraOutorga,
} from "@/lib/projetos/outorga";

export { metros };

/*
 * Terreno (07/10). Fontes:
 * - matrícula 77.810 (8º RI): lotes 566 e 567 da quadra 32 da Vila Campestre, esquina da Rua
 *   Guian com a Rua dos Marapés, fundos no córrego Jabaquara, 2.058,00 m²;
 * - levantamento planialtimétrico SPC_SAOPAULO_RMARAPES_TOP_01_LEV_R0 (Projecto, jun/2023,
 *   esc. 1:200): área ofertada 687,26 m² (a esquina, para a Raia Drogasil) e área remanescente
 *   1.414,53 m² (o que fica para a academia).
 * O contorno saiu do PDF vetorial do levantamento: camada «AREA REMANESCENTE» (a testada na
 * Marapés e a divisa dos fundos), «AREA OFERTADA» (a divisa da direita, com a área ofertada) e
 * «RIOS E CORREGOS» (a divisa da esquerda: a margem do córrego, que a camada da remanescente não
 * traça). Escala conferida pela malha de coordenadas (20 m) e pela área ofertada: o polígono
 * azul dá 686,6 m² contra 687,26 do quadro. Com a margem do córrego, o contorno dá 1.414,4 m²
 * contra os 1.414,53 do quadro.
 * ⚠️ A primeira versão (07/10) usou na esquerda a linha da «ESCRITURA» (a curva da matrícula) e
 * dava 1.364 m² — a matrícula menos a ofertada. A margem real chega a 5,1 m para fora dela perto
 * da rua (y ≈ 12) e entra 1,4 m no fundo: a laje antiga ficava a 1,41 m do córrego no canto de trás.
 * x cresce para a direita de quem olha da Rua dos Marapés; y, para o fundo (o córrego).
 */
/** A margem do córrego, da testada (0, 0) até o canto dos fundos — a divisa esquerda do lote. */
export const DIVISA_CORREGO: Pt[] = [
  [0, 0],
  [-2.28, 4.68],
  [-3.88, 7.69],
  [-4.62, 9.28],
  [-5.23, 10.87],
  [-5.67, 12.44],
  [-5.53, 13.76],
  [-5.2, 15.01],
  [-4.71, 16.19],
  [-4.08, 17.31],
  [-2.09, 20.16],
  [2.81, 25.67],
  [5.01, 27.88],
  [8.28, 30.69],
  [13.24, 34.69],
  [17.92, 37.96],
];
export const LOTE: Pt[] = [
  [0, 0],
  [33.81, 0],
  [45.93, 29.05],
  [33.72, 34.27],
  [26.43, 36.57],
  ...DIVISA_CORREGO.slice(1).reverse(),
];

/**
 * A área ofertada (esquina), vizinha da direita: 26,80 m na Marapés e a curva da Rua Guian.
 * A divisa com a remanescente é uma reta só, da Marapés ao fundo: R = 31,47 m, AZ 113°25'41"
 * no levantamento (prolongada, a reta medida dá 31,471 m e cai no fim da testada laranja). O
 * tracejado azul tem um dente de 0,82 m junto à rua que a primeira versão copiou — não é divisa.
 */
export const OFERTADA: Pt[] = [
  [33.81, 0],
  [60.61, 0.23],
  [61.61, 0.55],
  [65.42, 6.12],
  [65.93, 7.0],
  [70.51, 18.09],
  [70.23, 18.92],
  [45.93, 29.05],
];

/** O córrego Jabaquara, margem de fora (a de dentro é a divisa esquerda e a dos fundos). */
export const CORREGO_FORA: Pt[] = [
  [-1.3, 0],
  [-7.33, 14.78],
  [-3.76, 21.66],
  [2.93, 29.31],
  [8.97, 36.46],
  [16.68, 41.02],
  [21.88, 43.15],
  [27.25, 44.29],
  [32.43, 50.1],
];
/** Margem de dentro depois da curva, já fora do lote (do canto dos fundos para a direita). */
export const CORREGO_DENTRO: Pt[] = [
  [17.92, 37.98],
  [22.85, 40.0],
  [29.03, 41.29],
  [31.27, 43.91],
  [34.87, 47.9],
];

/** Área pela fórmula do polígono (shoelace). */
export const area = (p: Pt[]) =>
  Math.abs(
    p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0),
  ) / 2;

/** Ponto dentro do polígono (raio par-ímpar). */
export const dentro = ([x, y]: Pt, p: Pt[] = LOTE) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i],
      [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/*
 * Zoneamento (GeoSampa, SQL 091.334.0168-3, R. Guian 13, 04/04/2024): ZM, Lei 16.402/2016; PA 4;
 * Macroárea de Estruturação Metropolitana, subsetor Arco Faria Lima – Água Espraiada – Chucri
 * Zaidan (setor Orla Ferroviária e Fluvial). O lote fica DENTRO da Operação Urbana Consorciada
 * Água Espraiada, setor Jabaquara (camadas operacao_urbana e subsetor_operacao_urbana do GeoSampa,
 * conferidas pelo ponto do lote em 07/10/2026): o potencial acima do básico é pago em CEPAC.
 * Fora do perímetro de incentivo do Cupecê (Mapa 11, camada pde2014_v_prmr_ict_11_map); a nota
 * (m) da consulta cita os arts. 362/363 do PDE, que a Lei 17.975/2023 revogou.
 * CA mín. 0,30 · básico 1 · máx. 2
 * · TO 0,70 (lote ≥ 500 m²) · gabarito 28 m · recuo frontal 5 m (facultativo pelos arts. 67/69)
 * · laterais e fundos: não se aplica até 10 m de altura, 3 m acima (dispensável pelo art. 66)
 * · permeabilidade 0,25 (lote > 500 m²) · QA mín. 0,48 (1.000 a 2.500 m²).
 * Rua dos Marapés: via estrutural N3; Rua Guian: local.
 */
export const ZONA = {
  sigla: "ZM",
  caBasico: 1,
  caMaximo: 2,
  to: 0.7,
  gabarito: 28,
  recuoFrente: 5,
  recuoLateral: 3,
  permeabilidade: 0.25,
  qaMinimo: 0.48,
} as const;

/* ---------- programa ---------- */

/** 760 m² por andar desde 16/10 («diminua os pavimentos para 760 m² totalizando 1600 m² de academia
 * contando com a recepção»: 2 × 760 + 80); eram 800. */
export const AREA_ANDAR_PEDIDA = 760;
export const AREA_RECEPCAO = 80;

/*
 * Os andares seguem os recuos da Vila Prudente: 3 m das divisas laterais e dos fundos (o prédio
 * passa de 10 m) e a fachada 1,50 m depois das vagas da rua, como no Mercês (y 6,50). O lote não
 * é retângulo — alarga para a direita (a divisa com a ofertada abre 22,6°) e fecha em curva à
 * esquerda, no córrego —, então a laje também não é (7 lados):
 * - esquerda reta em x 2,25, a linha da recepção, até y 20,52, onde encontra a linha dos 3 m do
 *   córrego (perto da rua a margem fica bem mais longe: a parede está a 4,9–7,6 m dela);
 * - dali, por dentro da linha dos 3 m do córrego, até o fundo;
 * - direita na linha dos 3 m da ofertada, e o canto de trás na dos fundos;
 * - fundo numa reta paralela à rua em y 28,81, onde a área chega aos 760 m² (era y 30,40 com
 *   800 m²). Sem esse corte a laje iria a 858 m² (o máximo dentro dos recuos com a parede esquerda
 *   em x 2,25). Os dois cantos do fundo ficam nas mesmas linhas de recuo de antes (3 m da divisa de
 *   trás à direita, 3 m do córrego à esquerda).
 */
export const FRENTE = 6.5;
export const FUNDOS = 28.81;
export const PROJECAO: Pt[] = [
  [2.25, FRENTE],
  [33.27, FRENTE],
  [42.0, 27.45],
  [38.84, FUNDOS],
  [10.79, FUNDOS],
  [7.05, 25.68],
  [2.25, 20.52],
];

/*
 * Jabaquara 2 — laje de 5 lados (pedido do Gustavo, 07/10: «o formato da academia o mais próximo
 * possível de um quadrado ou retângulo […] 4 pontas/lados», e, das opções medidas, a «A»: 5 lados
 * sem perder área). Com 4 lados o máximo dentro dos recuos é 746 m² (retângulo: 505). Esta:
 * - frente na fachada (y 6,50), da linha da recepção (x 2,25) até a linha dos 3 m da ofertada;
 * - direita na linha dos 3 m da ofertada até o canto de trás (42,00; 27,45);
 * - fundo na direção da linha dos 3 m da divisa de trás, até (25,91; 32,51), onde a área fecha
 *   760 m² (era (21,79; 33,81) com 800; indo até o córrego daria 831);
 * - chanfro reto até a parede esquerda, por dentro da linha dos 3 m do córrego;
 * - esquerda reta em x 2,25 até y 20,52.
 * Ângulos 90° / 112,6° / 84,8° / 135,7° / 116,9°; folga mínima até as divisas 3,00 m.
 */
export const PROJECAO_5: Pt[] = [
  [2.25, FRENTE],
  [33.27, FRENTE],
  [42.0, 27.45],
  [25.91, 32.51],
  [2.25, 20.52],
];

export type VersaoJabaquara = "7lados" | "5lados";
export const projecaoDe = (v: VersaoJabaquara) => (v === "5lados" ? PROJECAO_5 : PROJECAO);
/** y mais fundo da laje (o canto de trás). */
export const fundosDe = (v: VersaoJabaquara) => Math.max(...projecaoDe(v).map(([, y]) => y));
export const areaAndarDe = (v: VersaoJabaquara) => area(projecaoDe(v));
export const AREA_ANDAR = areaAndarDe("7lados");
/** Largura da fachada (a aresta da frente da laje — a mesma nas duas versões). */
export const FACHADA = PROJECAO[1][0] - PROJECAO[0][0];

/**
 * O contorno permitido pelos recuos (5 m da rua, 3 m das outras divisas): o lote encolhido,
 * calculado por semiplanos a partir do LOTE (07/10). Dá 952 m²; com a fachada em y 6,50, 903.
 */
export const RECUOS: Pt[] = [
  [0.95, 5.0],
  [32.64, 5.0],
  [42.02, 27.46],
  [32.68, 31.45],
  [25.73, 33.64],
  [18.64, 34.8],
  [15.04, 32.28],
  [10.2, 28.39],
  [7.05, 25.68],
  [5.0, 23.61],
  [0.27, 18.3],
  [-1.54, 15.72],
  [-2.35, 14.05],
  [-2.63, 12.7],
  [-2.22, 11.4],
  [0.39, 6.04],
];

/** x das laterais da laje em y (para pilares e cotas): [esquerda, direita]. */
export function lateraisEm(y: number, P: Pt[] = PROJECAO): [number, number] {
  const xs: number[] = [];
  for (let i = 0; i < P.length; i++) {
    const [x0, y0] = P[i],
      [x1, y1] = P[(i + 1) % P.length];
    if (y0 === y1) continue;
    if ((y - y0) * (y - y1) <= 0) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  }
  return [Math.min(...xs), Math.max(...xs)];
}

const e = (
  type: Elemento["type"],
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Elemento => ({ type, kind, x, y, w, h });
const pilar = (x: number, y: number) => e("pilar", "", x - 0.15, y - 0.15, 0.3, 0.3);

/*
 * Térreo, da rua para o fundo (a composição do Mercês só academia):
 * - recepção quadrada (√80 = 8,94 m de lado) à esquerda, com a frente na fachada (y 6,50) e a
 *   lateral esquerda na linha da laje (x 2,50); vidro na frente, nos fundos e na lateral direita,
 *   como a recepção espelhada da Vila Prudente;
 * - y 0–5, no recuo frontal: 2 vagas, a faixa de pedestres de 1,50 m no eixo da porta da
 *   recepção, 9 vagas até a entrada de carros; a quina da esquerda (x 0–1,82) fica de jardim;
 * - y 5–6,5: calçada atrás da fileira da rua;
 * - entrada de carros de 5,00 m junto da divisa direita (x 28,81–33,81), como na Vila Prudente,
 *   do lado da área ofertada e longe da ponte do córrego;
 * - dois corredores de 5,00 m paralelos à rua, saindo da pista: y 11–16, à direita da recepção, e
 *   y 25–30, de lado a lado; fileiras de 4,50 m de cada lado deles; a pista corta as fileiras, e
 *   o lote que alarga à direita ganha vagas do outro lado dela;
 * - passagem de 1,03 m ao longo da lateral direita da recepção e passagem de 2,20 m dos fundos
 *   dela até o corredor de trás, no eixo da porta;
 * - vaga 2,20 × 4,50 (as da rua, 5,00), a medida da Vila Prudente; só entra a vaga que cabe
 *   inteira no lote.
 * Pilares (0,30) nas colunas x 12,62 · 21,72 · 28,66 · 33,96 (no vão de 30 cm entre vagas e nas
 * bordas da pista) e nas bordas da laje, em linhas que caem nas fileiras, nunca nos corredores.
 */
const LADO_REC = Math.sqrt(AREA_RECEPCAO);
export const REC_X = 2.5;
const REC_X1 = REC_X + LADO_REC;
const REC_Y1 = FRENTE + LADO_REC;
const X_EIXO_REC = REC_X + LADO_REC / 2;
export const ENTRADA_X = 28.81;
const ENTRADA_X1 = 33.81;
const FAIXA_X = X_EIXO_REC - 0.75;
const R = { r1: 6.5, a1: 11, r2: 16, r3: 20.5, a2: 25, r4: 30 };
const PASSAGEM_X = X_EIXO_REC - 1.1;

/** Vagas de 2,20 × `h`, lado a lado a partir de `x0`, só as que cabem inteiras no lote. */
function fileira(y: number, x0: number, n: number, h = 4.5, kind = "comum"): Elemento[] {
  const out: Elemento[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + 2.2 * i;
    const cantos: Pt[] = [
      [x, y],
      [x + 2.2, y],
      [x + 2.2, y + h],
      [x, y + h],
    ];
    if (cantos.every((c) => dentro(c))) out.push(e("vaga", kind, x, y, 2.2, h));
  }
  return out;
}

// colunas de pilares (o vão de 30 cm entre vagas) e onde as vagas começam depois de cada uma
const COL = [12.47, 21.57, ENTRADA_X - 0.3, ENTRADA_X1];
const TIPOS_RUA = [
  "idoso",
  "idoso",
  "comum",
  "comum",
  "comum",
  "comum",
  "comum",
  "comum",
  "comum",
  "idoso",
  "comum",
] as const;

const VAGAS: Elemento[] = [
  // rua: 2 à esquerda da faixa, 9 à direita, até a pista
  ...[
    FAIXA_X - 4.4,
    FAIXA_X - 2.2,
    ...Array.from({ length: 9 }, (_, i) => FAIXA_X + 1.5 + 2.2 * i),
  ].map((x, i) => e("vaga", TIPOS_RUA[i], x, 0, 2.2, 5)),
  // r1 (y 6,5–11) e r2 (y 16–20,5): à direita da recepção e do outro lado da pista
  ...[R.r1, R.r2].flatMap((y) => [
    ...fileira(y, COL[0] + 0.3, 4),
    ...fileira(y, COL[1] + 0.3, 3),
    ...fileira(y, COL[3] + 0.3, 3),
  ]),
  // r3 (y 20,5–25): de lado a lado, com a passagem no eixo da porta dos fundos da recepção
  ...fileira(R.r3, PASSAGEM_X - 2.2, 1),
  ...fileira(R.r3, PASSAGEM_X + 2.2, 2),
  ...fileira(R.r3, COL[0] + 0.3, 4),
  ...fileira(R.r3, COL[1] + 0.3, 3),
  ...fileira(R.r3, COL[3] + 0.3, 4),
  // r4 (y 30–34,5): atrás do corredor de trás, quase toda a céu aberto, até a curva do córrego
  ...fileira(R.r4, PASSAGEM_X + 2.2, 2),
  ...fileira(R.r4, COL[0] + 0.3, 4),
  ...fileira(R.r4, COL[1] + 0.3, 3),
  ...fileira(R.r4, ENTRADA_X, 4),
];

const ocupado = (x: number, y: number) =>
  [...VAGAS, ...CIRCULACAO()].some(
    (v) => x + 0.15 > v.x && x - 0.15 < v.x + v.w && y + 0.15 > v.y && y - 0.15 < v.y + v.h,
  );
function CIRCULACAO(): Elemento[] {
  return [
    e("acesso", "", ENTRADA_X, 0, ENTRADA_X1 - ENTRADA_X, R.a2),
    e("corredor", "", REC_X1, R.a1, lateraisEm(R.a1)[1] + 3 - 0.3 - REC_X1, 5),
    e("corredor", "", 7.6, R.a2, 35.8, 5),
  ];
}

// pilares: as colunas internas e as bordas da laje, nas linhas das fileiras (na de 5 lados, mais
// uma linha na fileira de trás, que fica embaixo da laje)
const pilaresDe = (v: VersaoJabaquara): Elemento[] => {
  const P = projecaoDe(v);
  const fundos = fundosDe(v);
  const linhas = [6.65, 10.7, 16.3, 20.5, 24.85, 30.15, fundos - 0.3].filter(
    (y, i, a) => y < fundos - 0.25 && !a.slice(0, i).some((z) => Math.abs(z - y) < 0.5),
  );
  return linhas.flatMap((y) => {
    const [xe, xd] = lateraisEm(y, P);
    const xs = [xe + 0.3, ...COL.map((c) => c + 0.15), xd - 0.3].filter(
      (x) => x >= xe + 0.29 && x <= xd - 0.29,
    );
    return xs.filter((x) => !ocupado(x, y)).map((x) => pilar(x, y));
  });
};

const BASE: Elemento[] = [
  ...CIRCULACAO(),
  e("ambiente", "recepcao", REC_X, FRENTE, LADO_REC, LADO_REC),
  e("pedestre", "", FAIXA_X, 0, 1.5, 5),
  e("pedestre", "", 0, 5, ENTRADA_X, 1.5),
  e("pedestre", "", REC_X1, FRENTE, COL[0] - REC_X1, R.a1 - FRENTE),
  e("pedestre", "", PASSAGEM_X, REC_Y1, 2.2, R.a2 - REC_Y1),
  ...VAGAS,
];
export const elementosDe = (v: VersaoJabaquara): Elemento[] => [...BASE, ...pilaresDe(v)];
export const ELEMENTOS: Elemento[] = elementosDe("7lados");

/** Opções da cena. */
export const opcoesDe = (v: VersaoJabaquara) => ({
  frente: FRENTE,
  fundos: fundosDe(v),
  projecao: projecaoDe(v),
});
export const OPCOES_CENA = opcoesDe("7lados");

/* ---------- números ---------- */

const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
export const AREA_TERRENO = area(LOTE);
export const AREA_REMANESCENTE_LEVANTAMENTO = 1414.53;
const recepcao = ELEMENTOS.find((x) => x.kind === "recepcao")!;
/** Área computável estimada: a recepção e os dois andares (garagem fora). */
export const areaConstruidaDe = (v: VersaoJabaquara) =>
  recepcao.w * recepcao.h + 2 * areaAndarDe(v);
export const AREA_CONSTRUIDA = areaConstruidaDe("7lados");
/** Projeção: a laje dos andares (a recepção fica embaixo dela). */
export const PROJECAO_TOTAL = AREA_ANDAR;

/*
 * Contrapartida pelo que passa do básico: CEPAC da Água Espraiada, setor Jabaquara (ver
 * src/lib/projetos/outorga.ts). Para comparar: fora da operação, o V da face da Marapés em 2026
 * seria R$ 1.275,90/m² (091.334, codlog 128775) e o da R. Guian R$ 512,63 (084565).
 */
export const OUTORGA: RegraOutorga = {
  tipo: "cepac",
  operacao: "OUC Água Espraiada",
  setor: "Jabaquara",
  f1: 3,
  preco: 3214.09,
  precoFonte:
    "preço do último leilão público da Água Espraiada (24/11/2022); próximo previsto para o 2º semestre de 2026 — no mercado secundário o preço é livre",
};
export const contrapartidaDe = (v: VersaoJabaquara) =>
  calcularOutorga(AREA_TERRENO, areaConstruidaDe(v), ZONA.caBasico, OUTORGA);
export const CONTRAPARTIDA = contrapartidaDe("7lados");

export function numeros(v: VersaoJabaquara = "7lados"): [string, string][] {
  const n = contarVagas(elementosDe(v));
  const AREA_ANDAR = areaAndarDe(v);
  const CONTRAPARTIDA = contrapartidaDe(v);
  return [
    ["Terreno", m2(AREA_TERRENO)],
    ["Recepção", m2(recepcao.w * recepcao.h)],
    ["Academia (2 andares)", m2(2 * AREA_ANDAR)],
    ["Academia + recepção", m2(2 * AREA_ANDAR + recepcao.w * recepcao.h)],
    ["Vagas totais", String(n.total)],
    ["· da rua", String(n.rua)],
    linhaNumeros(CONTRAPARTIDA, OUTORGA),
    ["Piso a piso", "4,50 / 4,50 / 4,50 m"],
    ["Pé-direito livre", "4,00 / 4,00 / 4,50 m"],
    ["Cobertura / platibanda", "+13,50 / +14,60"],
  ];
}

export type Medidas = Record<
  "terreno" | "recuos" | "alturas" | "ct" | "c1" | "c2" | "est",
  [string, [string, string, string][]]
>;

export function medidas(v: VersaoJabaquara = "7lados"): Medidas {
  const n = contarVagas(elementosDe(v));
  const AREA_ANDAR = areaAndarDe(v);
  const AREA_CONSTRUIDA = areaConstruidaDe(v);
  const PROJECAO_TOTAL = AREA_ANDAR;
  const FUNDOS = fundosDe(v);
  const ca = AREA_CONSTRUIDA / AREA_TERRENO;
  const cinco = v === "5lados";
  const P = projecaoDe(v);
  const lado = (i: number) =>
    metros(Math.hypot(P[(i + 1) % P.length][0] - P[i][0], P[(i + 1) % P.length][1] - P[i][1]));
  const andar = (t: string): [string, [string, string, string][]] => [
    t,
    [
      [
        "Laje",
        `${metros(FACHADA)} × ${metros(FUNDOS - FRENTE)} m`,
        cinco
          ? "fachada × fundo (até o canto de trás); 5 lados, dentro dos recuos de 3 m"
          : "fachada × fundo; 7 lados, dentro dos recuos de 3 m",
      ],
      ["Área", m2(AREA_ANDAR), "fachada 1,50 m depois das vagas da rua"],
      ...((cinco
        ? [
            [
              "Lados",
              "5",
              `frente ${lado(0)} · direita ${lado(1)} · fundo ${lado(2)} · chanfro ${lado(3)} · esquerda ${lado(4)} m`,
            ],
            ["Ângulos", "", "90° na frente à esquerda · 113° · 85° · 136° · 117°"],
            [
              "Fundos",
              `y ${metros(FUNDOS)}`,
              "no canto de trás; o fundo segue o recuo da divisa de trás até a área fechar 760 m² (ia a 831)",
            ],
          ]
        : [
            [
              "Fundos",
              `y ${metros(FUNDOS)}`,
              "reta paralela à rua onde a laje chega aos 760 m²; os recuos deixariam 858 m²",
            ],
          ]) as [string, string, string][]),
    ],
  ];
  return {
    terreno: [
      "Terreno",
      [
        ["Testada", "33,81 m", "Rua dos Marapés (via estrutural N3)"],
        ["Divisa direita", "31,47 m", "reta, com a área ofertada (esquina da Rua Guian)"],
        ["Divisa esquerda e fundos", "", "em curva, na margem do córrego Jabaquara"],
        [
          "Área",
          m2(AREA_TERRENO),
          `remanescente do levantamento: ${AREA_REMANESCENTE_LEVANTAMENTO.toLocaleString("pt-BR")} m² · divisa esquerda na margem do córrego`,
        ],
        ["Matrícula", "77.810", "2.058 m² · ofertada 687,26 m² (esquina)"],
        ["Zona", "ZM", "PA 4 · dentro da OUC Água Espraiada, setor Jabaquara (GeoSampa)"],
      ],
    ],
    recuos: [
      "Recuos e índices",
      [
        ["Frontal", "5,00 m", "as vagas da rua ficam nessa faixa"],
        ["Laterais", "3,00 m", "exigido porque o prédio passa de 10 m de altura"],
        [
          "Fundos",
          "3,00 m",
          cinco ? "a laje encosta no recuo no canto de trás" : "a laje para antes, em y 30,40",
        ],
        [
          "Taxa de ocupação",
          (PROJECAO_TOTAL / AREA_TERRENO).toFixed(2).replace(".", ","),
          `${m2(PROJECAO_TOTAL)} de projeção · máx. 0,70 (${m2(ZONA.to * AREA_TERRENO)})`,
        ],
        [
          "Coef. de aproveitamento",
          ca.toFixed(2).replace(".", ","),
          `${m2(AREA_CONSTRUIDA)} computáveis (estimativa, garagem fora) · básico 1 (${m2(AREA_TERRENO)}) · máx. 2`,
        ],
        ...linhasMedidas(AREA_TERRENO, AREA_CONSTRUIDA, ZONA.caBasico, OUTORGA),
        [
          "Permeabilidade",
          m2(ZONA.permeabilidade * AREA_TERRENO),
          "25% exigidos · fora da laje sobram as faixas junto ao córrego; o resto teria de vir de piso drenante — a validar",
        ],
        [
          "Córrego",
          "a validar",
          "faixa não edificável / APP do córrego Jabaquara não aplicada neste estudo",
        ],
        ["Linha tracejada", "", "contorno permitido para os andares da academia"],
      ],
    ],
    alturas: [
      "Alturas",
      [
        [
          "Térreo",
          "4,50 m",
          "piso a piso · pé-direito livre 4,00 até o fundo da laje (laje de 50 cm), igual ao 1º andar da academia",
        ],
        ["1º andar", "4,50 m", "piso em +4,50 · pé-direito livre 4,00"],
        ["2º andar", "4,50 m", "piso em +9,00 · pé-direito livre 4,50, até a cobertura"],
        ["Platibanda", "1,10 m", "cobertura em +13,50"],
        ["Altura total", "14,60 m", "gabarito da zona: 28 m"],
        ["Largura da fachada", `${metros(FACHADA)} m`, ""],
      ],
    ],
    ct: [
      "Construção · térreo",
      [
        [
          "Recepção da academia",
          `${metros(recepcao.w)} × ${metros(recepcao.h)} m`,
          `${m2(recepcao.w * recepcao.h)}, quadrada, com escada e elevadores, alinhada à fachada da academia; vidro na frente, nos fundos e na lateral direita`,
        ],
      ],
    ],
    c1: andar("Construção · 1º andar"),
    c2: andar("Construção · 2º andar"),
    est: [
      "Estacionamento",
      [
        [
          "Vagas totais",
          String(n.total),
          `${n.rua} com entrada direta pela rua, ${n.idoso} de idoso`,
        ],
        ["Academia", String(n.academia), "livres: saem sem mexer em outro carro"],
        ["Vaga", "2,20 × 4,50 m", "a medida da Vila Prudente; as da rua têm 5,00 m"],
        ["Corredores", "5,00 m", "dois, paralelos à rua, saindo da pista"],
        [
          "Entrada",
          "5,00 m",
          "junto da divisa direita, do lado da área ofertada · a Marapés é via estrutural: vaga com manobra direto na rua precisa de aval da CET — a validar",
        ],
        [
          "Pedestres",
          "acesso",
          "pela rua: faixa zebrada de 1,50 m no eixo da porta da recepção e calçada de 1,50 m atrás da fileira da rua · pelos fundos: passagem de 2,20 m do corredor de trás até a porta dos fundos da recepção",
        ],
      ],
    ],
  };
}
