// Mercês — academia com farmácia na Rua Nossa Senhora das Mercês, 839 / 847, Saúde (medidas em
// metros). Releitura do Vila Prudente publicado (portal B, faixa no meio, esquina falsa) para dois
// lotes somados. A cena mora em src/components/projetos/merces/cena.ts (cópia adaptada da cena da
// Vila Prudente); tipos, camadas, cotas e contagem de vagas vêm de src/lib/projetos/vilaprudente.ts.
//
// Pedido do Gustavo (06/10): academia com 80 m² de recepção no térreo, 1º andar de 760 m² e 2º
// andar de 760 m²; farmácia de 200 m² no térreo, à direita e um pouco à frente, como na Vila
// Prudente; 10 a 12 vagas frontais para a farmácia; o resto do térreo, vagas; a entrada de carros
// onde render mais vagas. Endereço: /projetos/merces.

import { contarVagas, metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";
import {
  calcularOutorga,
  linhaNumeros,
  linhasMedidas,
  type RegraOutorga,
} from "@/lib/projetos/outorga";

export { metros };

/*
 * Terreno (matrículas, 06/10). x cresce para a direita de quem olha da rua; y, para o fundo.
 * - 141.610 (nº 851, hoje 839; 14º RI): 20,00 m de frente, 53,00 m no lado esquerdo, 51,80 m no
 *   direito, «a mesma largura nos fundos», 1.048,00 m². O trapézio fecha exato: 20 × (53 + 51,8) / 2.
 *   Av.3: do lado direito confronta com o nº 847 — o outro lote fica à direita.
 * - 25.016 (nº 859, «847»; 14º RI): 10,00 m de frente, 50,00 m de um lado e 51,20 m do outro,
 *   506,00 m². Também fecha: 10 × (50 + 51,2) / 2. A matrícula não diz qual lado é qual: o desenho
 *   põe 51,20 m na divisa com o 851 (o mais perto dos 51,80 que a outra matrícula dá para a mesma
 *   linha) e 50,00 m na divisa da direita.
 * Na divisa comum as duas matrículas discordam em 60 cm (51,80 × 51,20): o contorno tem um degrau
 * em x 20 e cada lote fica com a área registrada. A conferir no levantamento planialtimétrico.
 */
export const LOTE: Pt[] = [
  [0, 0],
  [30, 0],
  [30, 50.0],
  [20, 51.2],
  [20, 51.8],
  [0, 53.0],
];
export const MATRICULAS = [
  { n: "141.610", end: "nº 851 (hoje 839)", frente: 20, esq: 53.0, dir: 51.8, area: 1048 },
  { n: "25.016", end: "nº 859 («847»)", frente: 10, esq: 51.2, dir: 50.0, area: 506 },
] as const;

/** Área pela fórmula do polígono (shoelace). */
export const area = (p: Pt[]) =>
  Math.abs(
    p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0),
  ) / 2;

/** y da divisa dos fundos em x (o fundo é inclinado: 53,00 na esquerda, 50,00 na direita). */
export const fundoEm = (x: number) =>
  x < 20 ? 53.0 - (1.2 * x) / 20 : 51.2 - (1.2 * (x - 20)) / 10;

/*
 * Zoneamento (GeoSampa, SQL 049.115.0133-2, 02/10): ZM, Lei 18.177/2024; PA 6; MQU.
 * CA mín. 0,30 · básico 1 · máx. 2 · TO 0,70 (lote ≥ 500 m²) · gabarito 28 m · recuo frontal 5 m
 * (facultativo pelos arts. 67/69) · laterais e fundos: não se aplica até 10 m de altura, 3 m acima
 * (dispensável pelo art. 66) · permeabilidade 0,20 (lote > 500 m²) · QA mín. 0,44 · via local.
 */
export const ZONA = {
  sigla: "ZM",
  caBasico: 1,
  caMaximo: 2,
  to: 0.7,
  gabarito: 28,
  recuoFrente: 5,
  recuoLateral: 3,
  permeabilidade: 0.2,
  qaMinimo: 0.44,
} as const;

/* ---------- programa ---------- */

export const AREA_ANDAR = 760;
export const AREA_RECEPCAO = 80;
export const AREA_FARMACIA = 200;

// os andares seguem os recuos da Vila Prudente (Gustavo, 06/10): 5 m da rua e 3 m das laterais —
// 24 m de largura, x 3–27. A laje dos fundos para na linha dos pilares do fim da fileira C
// (y 40,35), antes do corredor dos fundos: um pilar ali cairia no meio do corredor. 760 m² em
// 24 m dão 31,67 m de fundo, e a fachada fica em y 8,68 — 3,68 m atrás do recuo obrigatório.
export const FUNDOS = 40.35;
export const LARGURA_ANDAR = 24;
export const FRENTE = FUNDOS - AREA_ANDAR / LARGURA_ANDAR;
export const PROJECAO: Pt[] = [
  [3, FRENTE],
  [27, FRENTE],
  [27, FUNDOS],
  [3, FUNDOS],
];

const e = (
  type: Elemento["type"],
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Elemento => ({ type, kind, x, y, w, h });
const vaga = (kind: string, x: number, y: number, h = 5) => e("vaga", kind, x, y, 2.2, h);
const pilar = (x: number, y: number) => e("pilar", "", x, y, 0.3, 0.3);

/*
 * Térreo, da rua para o fundo (a mesma ordem da Vila Prudente, com a profundidade a mais do lote):
 * - y 0–5, no recuo frontal: totem a 1,00 m da divisa esquerda, 5 vagas, faixa de pedestres de
 *   1,50 m, 5 vagas até a entrada de carros — as 10 da farmácia (11 não cabem: 24,20 + 1,50 de
 *   faixa passam dos 25 m entre a divisa e a pista);
 * - y 5–6,5: calçada na frente da farmácia, até o ramo da porta da recepção;
 * - farmácia à direita (x 9,86–25), da calçada (y 6,5) até 19,71 — 2,18 m na frente da fachada
 *   da academia («um pouco à frente»), vidro só na frente, porta no centro, como na Vila Prudente;
 * - recepção à esquerda (x 3–9,86), alinhada à fachada da academia (y 8,68), fundos em 20,35;
 * - pista de entrada de 5 m junto da divisa direita (x 25–30), no lote do 847, até o corredor dos
 *   fundos. Do lado esquerdo daria o mesmo número de vagas na frente; à direita fica como na Vila
 *   Prudente, com a farmácia junto da entrada e o portal B;
 * - fileiras A (atrás das lojas), B e C de 5,00 m (o lote é 2 a 5 m mais fundo que o da Vila
 *   Prudente: as vagas ganham 50 cm em vez de sobrar faixa morta no fundo), corredores de 5,00 m;
 * - fileira D, a céu aberto, de 4,50 m, até o fim da pista (13 vagas); atrás dela fica o jardim.
 * Pilares nas colunas x 3,0 · 14,3 · 24,7 (no vão entre vagas, como na Vila Prudente).
 */
const REC_FUNDO = 20.35;
const REC_H = REC_FUNDO - FRENTE;
const REC_W = AREA_RECEPCAO / REC_H;
const FAR_X = 3 + REC_W;
const FAR_Y = 6.5;
const FAR_W = 25 - FAR_X;
const FAR_H = AREA_FARMACIA / FAR_W;
const X_PORTA_REC = 3 + REC_W / 2 - 0.75;

const Y_A = 20.35,
  Y_C1 = 25.35, // corredor 1
  Y_B = 30.35,
  Y_C = 35.35,
  Y_C2 = 40.35, // corredor 2
  Y_D = 45.35;

const COLUNAS_VAGA = [0.8, 3.3, 5.5, 7.7, 9.9, 12.1, 14.6, 16.8, 19.0, 21.2];
const TIPOS_RUA = [
  "idoso",
  "idoso",
  "comum",
  "comum",
  "comum",
  "idoso",
  "comum",
  "comum",
  "comum",
  "comum",
] as const;

export const ELEMENTOS: Elemento[] = [
  e("acesso", "", 25, 0, 5, Y_D),
  e("corredor", "", 0, Y_C1, 25, 5),
  e("corredor", "", 0, Y_C2, 25, 5),
  e("ambiente", "recepcao", 3, FRENTE, REC_W, REC_H),
  e("ambiente", "farmacia", FAR_X, FAR_Y, FAR_W, FAR_H),
  // frente: 5 + faixa + 5
  ...TIPOS_RUA.map((k, i) => vaga(k, i < 5 ? 1.5 + 2.2 * i : 14.0 + 2.2 * (i - 5), 0)),
  e("pedestre", "", 12.5, 0, 1.5, 5),
  e("pedestre", "", X_PORTA_REC, 5, 25 - X_PORTA_REC, 1.5),
  e("pedestre", "", X_PORTA_REC, 6.5, 1.5, FRENTE - 6.5),
  // fileira A: a vaga de x 5,50 vira a passagem de 2,20 m do corredor até os fundos da recepção
  ...COLUNAS_VAGA.filter((x) => x !== 5.5).map((x) => vaga("comum", x, Y_A)),
  e("pedestre", "", 5.5, REC_FUNDO, 2.2, Y_C1 - REC_FUNDO),
  ...COLUNAS_VAGA.map((x) => vaga("comum", x, Y_B)),
  ...COLUNAS_VAGA.map((x) => vaga("comum", x, Y_C)),
  // fileira D: fora do prédio, sem pilar — corrida de 0,80 até o fim da pista (29,40)
  ...Array.from({ length: 13 }, (_, i) => vaga("comum", 0.8 + 2.2 * i, Y_D, 4.5)),
  // pilares: fachada, meio das lojas, atrás delas, e nas pontas das fileiras
  ...[3.0, 14.3, 24.7].flatMap((x) =>
    [FRENTE + 0.05, 14.5, 20.05, 25.05, 30.35, 35.2, FUNDOS - 0.3].map((y) => pilar(x, y)),
  ),
];

/*
 * Mercês 2 — só academia (pedido do Gustavo, 06/10: «agora faça uma merces2 apenas com academia
 * na mesma composição»). Mesmo lote, recepção de 80 m², andares de 760 m², pista na divisa direita.
 * Depois (06/10, sobre a captura da frente): «pode avançar a recepção e a academia até 1,5m depois
 * das vagas e deixe a recepção com formato simétrico e não retangular»:
 * - fachada da academia e frente da recepção em y 6,50 — a fileira da rua (y 0–5) e 1,50 m de
 *   calçada; o andar de 760 m² vai de 6,50 a 38,17 (24 × 31,67 m);
 * - recepção quadrada, 8,94 × 8,94 m (√80), em x 3,00–11,94, y 6,50–15,44;
 * - estacionamento refeito em três corredores de 5,00 m com vagas de 2,20 × 4,50 (a medida da
 *   Vila Prudente): à direita da recepção, fileira y 6,5–11 e corredor y 11–16; atrás, fileira
 *   y 16–20,5 (só do lado direito: do lado esquerdo não há corredor na frente — fica o pátio
 *   atrás da recepção, x 0–11,94, y 15,44–20,5, com a passagem de pedestre até a porta dos
 *   fundos dela), fileira y 20,5–25 e corredor y 25–30, fileiras y 30–34,5 e 34,5–39, corredor
 *   y 39–44 e a fileira do fundo y 44–48,5, até o fim da pista;
 * - a faixa da rua vai até a porta da recepção, 18 cm fora do centro dela: 3 vagas à esquerda
 *   (de x 0,30) e 7 à direita, as mesmas 10 da rua;
 * - pilares nas colunas x 3,0 · 14,3 · 24,7, em linhas que caem nas fileiras, nunca nos
 *   corredores (6,55 · 10,70 · 16,00 · 20,35 · 24,70 · 30,00 · 34,35 · 37,87);
 * - sem totem e sem portal: os da Vila Prudente levam a placa da farmácia.
 */
export const FRENTE_ACADEMIA = 6.5;
export const FUNDOS_ACADEMIA = FRENTE_ACADEMIA + AREA_ANDAR / LARGURA_ANDAR;
const LADO_REC = Math.sqrt(AREA_RECEPCAO);
const REC2_X1 = 3 + LADO_REC;
const X_FAIXA_REC = 6.9;
const R = { r1: 6.5, a1: 11, r2: 16, r3: 20.5, a2: 25, r4: 30, r5: 34.5, a3: 39, r6: 44 };
const COLUNAS_DIREITA = [12.1, 14.6, 16.8, 19.0, 21.2];
export const ELEMENTOS_ACADEMIA: Elemento[] = [
  e("acesso", "", 25, 0, 5, R.r6),
  e("ambiente", "recepcao", 3, FRENTE_ACADEMIA, LADO_REC, LADO_REC),
  // frente: 3 vagas, faixa até a porta da recepção, 7 vagas; calçada de 1,50 m atrás delas
  ...TIPOS_RUA.map((k, i) => vaga(k, i < 3 ? 0.3 + 2.2 * i : X_FAIXA_REC + 1.5 + 2.2 * (i - 3), 0)),
  e("pedestre", "", X_FAIXA_REC, 0, 1.5, 5),
  e("pedestre", "", 0, 5, 25, 1.5),
  // à direita da recepção: fileira, corredor e fileira
  ...COLUNAS_DIREITA.map((x) => vaga("comum", x, R.r1, 4.5)),
  e("corredor", "", REC2_X1, R.a1, 25 - REC2_X1, 5),
  ...COLUNAS_DIREITA.map((x) => vaga("comum", x, R.r2, 4.5)),
  // passagem dos fundos da recepção até o corredor do meio, no lugar da vaga de x 5,50
  e("pedestre", "", 5.5, FRENTE_ACADEMIA + LADO_REC, 2.2, R.a2 - (FRENTE_ACADEMIA + LADO_REC)),
  ...COLUNAS_VAGA.filter((x) => x !== 5.5).map((x) => vaga("comum", x, R.r3, 4.5)),
  e("corredor", "", 0, R.a2, 25, 5),
  ...COLUNAS_VAGA.map((x) => vaga("comum", x, R.r4, 4.5)),
  ...COLUNAS_VAGA.map((x) => vaga("comum", x, R.r5, 4.5)),
  e("corredor", "", 0, R.a3, 25, 5),
  ...Array.from({ length: 13 }, (_, i) => vaga("comum", 0.8 + 2.2 * i, R.r6, 4.5)),
  ...[3.0, 14.3, 24.7].flatMap((x) =>
    [6.55, 10.7, 16.0, 20.35, 24.7, 30.0, 34.35, FUNDOS_ACADEMIA - 0.3].map((y) => pilar(x, y)),
  ),
];

/** Opções da cena (as mesmas da versão publicada da Vila Prudente). */
export const OPCOES_CENA = {
  esquinaFalsa: true,
  frente: FRENTE,
  totemX: 1.0,
  portal: "b" as const,
  farmaciaSoFrente: true,
};
/** Mercês 2: sem farmácia, sem esquina falsa, sem totem e sem portal; laje mais à frente. */
export const PROJECAO_ACADEMIA: Pt[] = [
  [3, FRENTE_ACADEMIA],
  [27, FRENTE_ACADEMIA],
  [27, FUNDOS_ACADEMIA],
  [3, FUNDOS_ACADEMIA],
];
export const OPCOES_CENA_ACADEMIA = {
  frente: FRENTE_ACADEMIA,
  fundos: FUNDOS_ACADEMIA,
  projecao: PROJECAO_ACADEMIA,
};

export type VersaoMerces = "farmacia" | "academia";
export const elementosDe = (v: VersaoMerces) => (v === "farmacia" ? ELEMENTOS : ELEMENTOS_ACADEMIA);
export const opcoesDe = (v: VersaoMerces) =>
  v === "farmacia" ? OPCOES_CENA : OPCOES_CENA_ACADEMIA;
/** Fachada, fundos e contorno da laje dos andares de cada versão. */
export const geometriaDe = (v: VersaoMerces) =>
  v === "farmacia"
    ? { frente: FRENTE, fundos: FUNDOS, projecao: PROJECAO }
    : { frente: FRENTE_ACADEMIA, fundos: FUNDOS_ACADEMIA, projecao: PROJECAO_ACADEMIA };
export const recepcaoDe = (v: VersaoMerces) => elementosDe(v).find((x) => x.kind === "recepcao")!;

/* ---------- números ---------- */

const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
const recepcao = ELEMENTOS.find((x) => x.kind === "recepcao")!;
const farmacia = ELEMENTOS.find((x) => x.kind === "farmacia")!;

export const AREA_TERRENO = area(LOTE);
const ANDARES = 2 * LARGURA_ANDAR * (FUNDOS - FRENTE);
/** Área computável estimada: as lojas fechadas e os dois andares (garagem fora). */
export const areaConstruidaDe = (v: VersaoMerces) =>
  recepcaoDe(v).w * recepcaoDe(v).h + (v === "farmacia" ? farmacia.w * farmacia.h : 0) + ANDARES;
/** Projeção: os andares, mais o pedaço da farmácia que fica na frente da fachada. */
export const projecaoTotalDe = (v: VersaoMerces) =>
  LARGURA_ANDAR * (FUNDOS - FRENTE) + (v === "farmacia" ? farmacia.w * (FRENTE - farmacia.y) : 0);
export const AREA_CONSTRUIDA = areaConstruidaDe("farmacia");

/*
 * Outorga onerosa do PDE (ver src/lib/projetos/outorga.ts), conferida em 07/10/2026:
 * - V: face de quadra 049.115 na R. N. Sra. das Mercês (codlog 147109) = R$ 1.573,15/m² em 2026.
 *   Os lotes fiscais 0133 (nº 839), 0134 (851) e 0028 (847) estão na mesma face (§3º do art. 117:
 *   vale o maior V — aqui é um só);
 * - Fp nR = 0,5: Macroárea de Qualificação da Urbanização (GeoSampa, camada
 *   pde_fator_planejamento_nao_residencial, pelo ponto do lote); fora de operação urbana;
 * - Fs = 1 (academia: outras atividades).
 */
export const OUTORGA: RegraOutorga = {
  tipo: "oodc",
  v: 1573.15,
  vFonte: "Quadro 14, face 049.115 · R. N. Sra. das Mercês, data-base 01/01/2026",
  fs: 1,
  fp: 0.5,
  fpFonte: "Fp nR 0,5 da Macroárea de Qualificação da Urbanização (Quadro 6)",
};
export const contrapartidaDe = (v: VersaoMerces) =>
  calcularOutorga(AREA_TERRENO, areaConstruidaDe(v), ZONA.caBasico, OUTORGA);
export const PROJECAO_TOTAL = projecaoTotalDe("farmacia");
/** Jardim atrás da fileira D (o único chão que sobra sem vaga nem circulação). */
export const AREA_JARDIM = area([[0, Y_D + 4.5], [30, Y_D + 4.5], ...LOTE.slice(2)]);

export function numeros(v: VersaoMerces = "farmacia"): [string, string][] {
  const n = contarVagas(elementosDe(v));
  const comFar = v === "farmacia";
  const recepcao = recepcaoDe(v);
  return [
    ["Terreno", m2(AREA_TERRENO)],
    ...(comFar ? ([["Farmácia", m2(farmacia.w * farmacia.h)]] as [string, string][]) : []),
    ["Recepção", m2(recepcao.w * recepcao.h)],
    ["Academia (2 andares)", m2(2 * AREA_ANDAR)],
    ["Academia + recepção", m2(2 * AREA_ANDAR + recepcao.w * recepcao.h)],
    ["Vagas totais", String(n.total)],
    ...((comFar
      ? [
          ["· farmácia", String(n.farmacia)],
          ["· academia", String(n.academia)],
        ]
      : [["· da rua", String(n.rua)]]) as [string, string][]),
    linhaNumeros(contrapartidaDe(v), OUTORGA),
    ["Piso a piso", "5,50 / 4,50 / 4,50 m"],
    ["Pé-direito livre", "5,00 / 4,00 / 4,50 m"],
    ["Cobertura / platibanda", "+14,50 / +15,60"],
  ];
}

export type Medidas = Record<
  "terreno" | "recuos" | "alturas" | "ct" | "c1" | "c2" | "est",
  [string, [string, string, string][]]
>;

export function medidas(v: VersaoMerces = "farmacia"): Medidas {
  const n = contarVagas(elementosDe(v));
  const comFar = v === "farmacia";
  const construida = areaConstruidaDe(v),
    projecao = projecaoTotalDe(v);
  const ca = construida / AREA_TERRENO;
  const recepcao = recepcaoDe(v);
  const { frente: FRENTE, fundos: FUNDOS } = geometriaDe(v);
  const se = (c: boolean, linhas: [string, string, string][]) => (c ? linhas : []);
  const andar = (t: string): [string, [string, string, string][]] => [
    t,
    [
      ["Laje", `${metros(LARGURA_ANDAR)} × ${metros(FUNDOS - FRENTE)} m`, "academia, retangular"],
      [
        "Área",
        m2(AREA_ANDAR),
        `fachada ${metros(FRENTE - 5)} m atrás do recuo frontal${comFar ? "" : ", 1,50 m depois das vagas da rua"}`,
      ],
      [
        "Fundos",
        `y ${metros(FUNDOS)}`,
        `a laje para antes do corredor dos fundos; o recuo de 3 m deixaria ir até ${metros(fundoEm(27) - 3)}`,
      ],
    ],
  ];
  return {
    terreno: [
      "Terreno",
      [
        ["Testada", "30,00 m", "20,00 do 851 + 10,00 do 847, Rua Nossa Senhora das Mercês"],
        ["Divisa esquerda", "53,00 m", "matrícula 141.610"],
        ["Divisa direita", "50,00 m", "matrícula 25.016 (lado não identificado na matrícula)"],
        [
          "Divisa comum",
          "51,80 / 51,20 m",
          "as matrículas discordam em 60 cm — conferir no levantamento",
        ],
        ["Área", m2(AREA_TERRENO), "1.048 m² (141.610) + 506 m² (25.016)"],
        ["Zona", "ZM", "PA 6 · MQU · via local (GeoSampa, 02/10)"],
      ],
    ],
    recuos: [
      "Recuos e índices",
      [
        [
          "Frontal",
          "5,00 m",
          comFar ? "as vagas da farmácia ficam nessa faixa" : "as vagas da rua ficam nessa faixa",
        ],
        ["Laterais", "3,00 m", "exigido porque o prédio passa de 10 m de altura"],
        ["Fundos", "3,00 m", "medido a partir da divisa"],
        [
          "Taxa de ocupação",
          `${(projecao / AREA_TERRENO).toFixed(2).replace(".", ",")}`,
          `${m2(projecao)} de projeção · máx. 0,70 (${m2(ZONA.to * AREA_TERRENO)})`,
        ],
        [
          "Coef. de aproveitamento",
          ca.toFixed(2).replace(".", ","),
          `${m2(construida)} computáveis (estimativa, garagem fora) · básico 1 (${m2(AREA_TERRENO)}) · máx. 2`,
        ],
        ...linhasMedidas(AREA_TERRENO, construida, ZONA.caBasico, OUTORGA),
        [
          "Permeabilidade",
          m2(ZONA.permeabilidade * AREA_TERRENO),
          `20% exigidos · o jardim do fundo dá ${m2(AREA_JARDIM)}; o resto teria de vir de piso drenante nas vagas descobertas — a validar`,
        ],
        ["Linha tracejada", "", "contorno permitido para os andares da academia"],
      ],
    ],
    alturas: [
      "Alturas",
      [
        // térreo 1,00 m mais alto (Gustavo, 06/10): livre de 4,00 para 5,00 m até o fundo da laje
        // da academia; os dois andares sobem juntos, com o mesmo pé-direito de antes
        [
          "Térreo",
          "5,50 m",
          "piso a piso · pé-direito livre 5,00 até o fundo da laje (laje de 50 cm) — era 4,00",
        ],
        ["1º andar", "4,50 m", "piso em +5,50 · pé-direito livre 4,00"],
        ["2º andar", "4,50 m", "piso em +10,00 · pé-direito livre 4,50, até a cobertura"],
        ...se(comFar, [
          ["Farmácia", "5,75 m", "um andar só, laje em +5,30 e platibanda até +5,75"],
        ]),
        ["Platibanda", "1,10 m", "cobertura em +14,50"],
        ["Altura total", "15,60 m", "gabarito da zona: 28 m"],
        ["Largura da fachada", "24,00 m", ""],
      ],
    ],
    ct: [
      "Construção · térreo",
      [
        ...se(comFar, [
          [
            "Farmácia",
            `${metros(farmacia.w)} × ${metros(farmacia.h)} m`,
            `${m2(farmacia.w * farmacia.h)}, vidro só na frente, porta no centro da fachada (x ≈ ${metros(farmacia.x + farmacia.w / 2)})`,
          ],
        ]),
        [
          "Recepção da academia",
          `${metros(recepcao.w)} × ${metros(recepcao.h)} m`,
          `${m2(recepcao.w * recepcao.h)}, ${comFar ? "" : "quadrada, "}com escada e elevadores, alinhada à fachada da academia`,
        ],
        ...se(comFar, [
          [
            "Farmácia à frente",
            metros(FRENTE - farmacia.y) + " m",
            "da fachada da academia; a lateral exposta é parede cega com letreiro",
          ],
          ["Totem", "1,60 × 7,00 m", "a 1,00 m da divisa esquerda, no recuo frontal · a validar"],
        ]),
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
        ...se(comFar, [
          [
            "Farmácia",
            String(n.farmacia),
            "as da frente, com entrada pela rua · cruz verde no piso",
          ],
        ]),
        ["Academia", String(n.academia), "livres: saem sem mexer em outro carro"],
        ["Travadas", String(n.travadas), ""],
        [
          "Vaga",
          comFar ? "2,20 × 5,00 m" : "2,20 × 4,50 m",
          comFar
            ? "fileiras A, B e C e a frente; a D, a céu aberto, tem 4,50 m"
            : "a medida da Vila Prudente; as da rua têm 5,00 m",
        ],
        [
          "Corredores",
          "5,00 m",
          comFar
            ? "dois, paralelos à rua, saindo da pista"
            : "três, paralelos à rua, saindo da pista; o da frente só à direita da recepção",
        ],
        [
          "Entrada",
          "5,00 m",
          comFar
            ? "junto da divisa direita, no lote do 847, com o portal B"
            : "junto da divisa direita, no lote do 847",
        ],
        [
          "Pedestres",
          "acesso",
          comFar
            ? `pela rua: faixa zebrada de 1,50 m no meio da fileira da frente, até a calçada da farmácia; dali, à esquerda até a porta da recepção e à direita até a porta da farmácia · pelos fundos: passagem de 2,20 m do corredor até a recepção`
            : "pela rua: faixa zebrada de 1,50 m entre a 3ª e a 4ª vaga da frente, direto até a porta da recepção, e calçada de 1,50 m atrás da fileira da rua · pelos fundos: passagem de 2,20 m do corredor do meio, pelo pátio atrás da recepção, até a porta dos fundos dela",
        ],
      ],
    ],
  };
}
