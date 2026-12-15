// Santana — academia de 1.680 m² (térreo de 1.155 + mezanino de 525) com garagem no subsolo na Rua
// Conselheiro Moreira de Barros 2841, esquina da Rua Ramal dos Menezes (medidas em metros). A cena mora em
// src/components/projetos/santana/cena.ts; o tipo Elemento e a formatação vêm da Vila Prudente.
//
// Histórico: 15/10 farmácia na esquina + 2 andares de 780 m²; 21/10 petshop de 500 m² + subsolo; 27/11
// (esta versão) só academia, como pede o business plan: «eu preciso de pelo menos 1600m2 de academia,
// consigo fazer 1155m2 de pavimento térreo + 525m2 de mezanino […] aproveitariamos o terreno em declive
// para fazer subsolo» e «refaça esse projeto dentro do que te passei e respeitando as normas da
// prefeitura (10m de altura o prédio) respeitando recuo de 5m da calçada para começar a construção».

import { metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";
import {
  calcularOutorga,
  linhaNumeros,
  linhasMedidas,
  type RegraOutorga,
} from "@/lib/projetos/outorga";

export { metros };

/*
 * Terreno (15/10). Fontes:
 * - matrícula 128.112 (3º RI, certidão de 15/10/2026): «40,00 metros de frente para a Estrada do Bispo
 *   [hoje Rua Cons. Moreira de Barros], por 50,00 metros da frente aos fundos, de ambos os lados, tendo
 *   nos fundos 26,00 metros», esquina do ramal abandonado do Tramway da Cantareira (hoje R. Ramal dos
 *   Menezes);
 * - IPTU 2026, SQL 071.127.0007-8: terreno 1.650 m², testada 40,00 m;
 * - GeoSampa, camada lote_cidadao: o mesmo lote desenhado com o lado da Ramal quase em esquadro e o
 *   do vizinho inclinado (~12 m de deslocamento), 46,4 m de fundo e 1.492 m².
 * O estudo usa a matrícula, que fecha com o IPTU: frente 40, fundo 50 medido na perpendicular dos
 * dois lados, fundos 26 → trapézio de (40 + 26) ÷ 2 × 50 = 1.650 m². O lado da Ramal fica em
 * esquadro e o do vizinho inclinado, como no GeoSampa.
 * ⚠️ O desenho do GeoSampa dá 158 m² a menos — só um levantamento planialtimétrico resolve. Com 1.492 m²
 * a TO de 0,70 cairia para 1.044 m² e o térreo de 1.155 não caberia.
 * x cresce da ponta baixa da testada (junto do vizinho) para a esquina; y, para o fundo.
 * ⚠️ Este sistema é espelhado em relação ao real: quem olha o lote da Moreira vê a esquina à
 * ESQUERDA (conferido nas fotos do Street View do Gustavo, 15/10). As contas daqui não mudam com
 * isso; quem desenha (a cena, o DXF) espelha o eixo x.
 */
export const LOTE: Pt[] = [
  [0, 0],
  [40, 0],
  [40, 50],
  [14, 50],
];
/** Inclinação da divisa do vizinho: 14 m de deslocamento em 50 m de fundo. */
export const INCL = 14 / 50;
/** x da divisa do vizinho na profundidade y. */
export const divisaEsquerda = (y: number) => INCL * y;

/*
 * Relevo — reconferido em 27/11 pelas curvas do GeoSampa (curva_mestra e curva_intermediaria 1:1.000,
 * WFS), postas no sistema do lote pela georreferência do «Entorno real» (GEO_SANTANA; o lote_cidadao
 * cai no lugar, a ~1,3 m da testada). Onde cada curva cruza a calçada do lote na Moreira:
 *   742 em x −5,2 · 743 em 2,5 · 744 em 11,4 · 745 em 18,1 · 746 em 25,1 · 747 em 30,4 · 748 em 35,9.
 * A Moreira sobe 6,0 m nos 40 m da testada (742,7 → 748,75): 15% em média (8,5°), mais suave na ponta
 * baixa (11%) e mais forte perto da esquina (18–19%). A cota da esquina (748,75) é a reta do último
 * trecho prolongada 4 m; a Ramal fica entre 749 e 750 (plana, ~3%).
 * ⚠️ O plano de 15/10 (743 + 0,145 x) ficava 0,4–0,65 m ACIMA da calçada no meio da testada e punha a
 * entrada do subsolo 4 m mais para a ponta baixa. Dentro do lote continua o plano de 15/10 na
 * profundidade (+0,03 por metro); o fundo esquerdo do lote é até ~3 m mais baixo que isso nas curvas —
 * só o levantamento planialtimétrico fecha.
 */
/** ±0,00 do estudo: o piso do térreo, no nível da Ramal dos Menezes e da esquina. */
export const COTA_ZERO = 749.3;
/** Perfil da calçada da Moreira no alinhamento: [x, cota] onde cada curva do GeoSampa cruza. */
export const PERFIL_MOREIRA: Pt[] = [
  [-5.2, 742],
  [2.5, 743],
  [11.4, 744],
  [18.1, 745],
  [25.1, 746],
  [30.4, 747],
  [35.9, 748],
  [40, 748.75],
];
/** Cota absoluta da calçada da Moreira em x (interpolada entre as curvas; fora delas, a reta da ponta). */
export function cotaMoreira(x: number): number {
  const P = PERFIL_MOREIRA;
  if (x <= P[0][0]) return P[0][1] + ((P[1][1] - P[0][1]) / (P[1][0] - P[0][0])) * (x - P[0][0]);
  for (let i = 1; i < P.length; i++)
    if (x <= P[i][0]) {
      const [x0, z0] = P[i - 1],
        [x1, z1] = P[i];
      return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0);
    }
  return P[P.length - 1][1];
}
/** O x em que a calçada da Moreira passa na cota absoluta `z` (o perfil invertido, por bisseção). */
export function xDaCota(z: number): number {
  let lo = -60,
    hi = 40;
  if (z >= cotaMoreira(hi)) return hi;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (cotaMoreira(m) < z) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** Inclinação média da Moreira na testada (0 → 40), em %. */
export const INCLINACAO_MOREIRA = ((cotaMoreira(40) - cotaMoreira(0)) / 40) * 100;
/** Cota do chão natural (relativa ao ±0,00) no ponto (x, y). */
export const terreno = (x: number, y: number) =>
  cotaMoreira(Math.min(x, 40)) + 0.02 * Math.max(0, x - 40) + 0.03 * y - COTA_ZERO;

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
 * Zoneamento (GeoSampa, SQL 071.127.0007-8, R. Cons. Moreira de Barros 2841, 14/10/2026): ZC,
 * Lei 18.177/2024; PA 8; Macroárea de Qualificação da Urbanização (MQU).
 * CA mín. 0,30 · básico 1 · máx. 2 · TO 0,70 (lote ≥ 500 m²) · gabarito 48 m · recuo frontal 5 m
 * (facultativo pelos arts. 67/69) · laterais e fundos: não se aplica até 10 m de altura, 3 m acima
 * (dispensável pelo art. 66) · permeabilidade 0,20 (lote > 500 m²) · QA mín. 0,48 (1.000 a
 * 2.500 m²). Moreira de Barros: via estrutural N3; Ramal dos Menezes: local.
 */
export const ZONA = {
  sigla: "ZC",
  caBasico: 1,
  caMaximo: 2,
  to: 0.7,
  gabarito: 48,
  recuoFrente: 5,
  recuoLateral: 3,
  /** até esta altura o prédio não precisa dos recuos laterais e de fundo */
  alturaSemRecuo: 10,
  permeabilidade: 0.2,
  qaMinimo: 0.48,
} as const;

/*
 * Trânsito (27/11, malha do OpenStreetMap carregada no estudo de ponto, tabela regiao_via): a Moreira de
 * Barros tem DUAS pistas de mão única em frente ao lote. A do lado do lote sobe da ponta baixa para a
 * esquina (+x); a de lá desce. A Ramal dos Menezes é de mão dupla e corta o canteiro na esquina.
 * Então: quem sobe a Moreira entra no subsolo virando à direita, sem cruzar ninguém, e sai virando à
 * direita para a esquina (dali segue a Moreira ou vira na Ramal). Quem desce a Moreira chega pela
 * travessia da Ramal. ⚠️ OSM não é a CET: semáforo, conversões proibidas e a abertura do canteiro
 * precisam de confirmação (CET / visita).
 */
export const TRANSITO = {
  moreiraLadoDoLote: "mão única, subindo para a esquina",
  moreiraLadoDeLa: "mão única, descendo",
  ramal: "mão dupla",
  fonte: "OpenStreetMap (regiao_via do estudo de ponto), 27/11/2026",
} as const;

/* ---------- programa ---------- */

/** O que o Gustavo passou (27/11). */
export const AREA_TERREO_PEDIDA = 1155;
export const AREA_MEZANINO_PEDIDA = 525;
export const AREA_RECEPCAO = 80;

const r2 = (v: number) => Math.round(v * 100) / 100;

/*
 * O prédio começa a 5,00 m das duas calçadas (lote de esquina, as duas são frente) e encosta no vizinho e
 * nos fundos: com 10,00 m de altura não precisa dos recuos laterais e de fundo (LPUOS: «não se aplica até
 * 10 m»). A quina da esquina é cortada a 45° (3 × 3) e é a porta da academia, no nível da esquina e da
 * Ramal. O fundo para numa reta paralela à rua onde o térreo fecha os 1.155 m² — exatamente a TO de 0,70
 * do lote da matrícula. A faixa que sobra até a divisa dos fundos (em cima do subsolo) é área técnica
 * descoberta (condensadoras, reservatório).
 */
export const FRENTE = 5;
export const X_RAMAL = 35;
export const CHANFRO = 3;
/** Área do contorno do prédio de y0 até y1 (entre a divisa do vizinho e a fachada da Ramal), sem a quina. */
const faixaArea = (y0: number, y1: number) => X_RAMAL * (y1 - y0) - (INCL / 2) * (y1 * y1 - y0 * y0);
/** y em que `faixaArea(y0, y)` (ou `faixaArea(y, y1)`) chega a `alvo` (bisseção). */
function resolverY(alvo: number, ancora: number, paraFrente: boolean): number {
  let lo = paraFrente ? ancora : FRENTE,
    hi = paraFrente ? 50 : ancora;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const a = paraFrente ? faixaArea(ancora, m) : faixaArea(m, ancora);
    if ((a < alvo) === paraFrente) lo = m;
    else hi = m;
  }
  return r2((lo + hi) / 2);
}
/** O fundo do prédio: onde o térreo fecha 1.155 m². */
export const FUNDOS = resolverY(AREA_TERREO_PEDIDA + (CHANFRO * CHANFRO) / 2, FRENTE, true);
export const PROJECAO: Pt[] = [
  [r2(divisaEsquerda(FRENTE)), FRENTE],
  [X_RAMAL - CHANFRO, FRENTE],
  [X_RAMAL, FRENTE + CHANFRO],
  [X_RAMAL, FUNDOS],
  [r2(divisaEsquerda(FUNDOS)), FUNDOS],
];
export const AREA_TERREO = area(PROJECAO);
/** Largura da fachada da Moreira de Barros (até a quina). */
export const FACHADA = PROJECAO[1][0] - PROJECAO[0][0];
/** Largura da fachada da Ramal dos Menezes (da quina até o fundo). */
export const FACHADA_RAMAL = FUNDOS - FRENTE - CHANFRO;
/** A quina cortada (a hipotenusa) — a porta. */
export const QUINA = Math.hypot(CHANFRO, CHANFRO);

/*
 * Mezanino: uma faixa nos fundos, de parede a parede, até fechar 525 m² (45% do térreo); a frente dele
 * fica aberta para o pé-direito duplo das duas fachadas de vidro, com guarda-corpo de vidro.
 */
export const Y_MEZANINO = resolverY(AREA_MEZANINO_PEDIDA, FUNDOS, false);
export const MEZANINO: Pt[] = [
  [r2(divisaEsquerda(Y_MEZANINO)), Y_MEZANINO],
  [X_RAMAL, Y_MEZANINO],
  [X_RAMAL, FUNDOS],
  [r2(divisaEsquerda(FUNDOS)), FUNDOS],
];
export const AREA_MEZANINO = area(MEZANINO);

/*
 * Alturas (pedido: prédio de 10 m). Térreo ±0,00; mezanino com piso em +4,50 (laje de 0,30, 4,20 livres
 * embaixo); telhado em +9,00 (pé-direito duplo de 9 m na frente; ~4 m livres no mezanino, descontada a
 * estrutura do telhado); platibanda até +10,00, que esconde o telhado e as placas solares.
 */
export const Z_MEZANINO = 4.5;
export const LAJE_MEZANINO = 0.3;
export const Z_TELHADO = 9;
export const ALTURA_TOTAL = 10;

/** O contorno permitido: 5 m nas duas ruas; vizinho e fundos sem recuo porque o prédio tem até 10 m. */
export const RECUOS: Pt[] = [
  [r2(divisaEsquerda(5)), 5],
  [35, 5],
  [35, 50],
  [14, 50],
];
/** O contorno que os recuos permitiriam para um prédio acima de 10 m (3 m do vizinho e dos fundos). */
const K3 = 3 * Math.hypot(1, INCL);
export const RECUOS_ACIMA_10M: Pt[] = [
  [r2(INCL * 5 + K3), 5],
  [35, 5],
  [35, 47],
  [r2(INCL * 47 + K3), 47],
];

const e = (
  type: Elemento["type"],
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Elemento => ({ type, kind, x, y, w, h });
const pilar = (x: number, y: number) => e("pilar", "", x - 0.15, y - 0.15, 0.3, 0.3);
const sobrepoe = (a: Elemento, b: Elemento) =>
  a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

/* ---------- subsolo ---------- */

/*
 * Subsolo (21/10, entrada refeita em 27/11 com o perfil novo). A Moreira desce da esquina para o vizinho,
 * então em algum ponto da testada a calçada passa exatamente na cota do piso do subsolo: a entrada fica
 * ali, sem rampa — é o declive trabalhando a favor. Com o piso em −3,20 (749,30 − 3,20 = 746,10; laje de
 * 0,30 e 2,90 livres, acima dos 2,30 do COE), esse ponto fica a 25,6 m da ponta baixa da testada.
 * O subsolo ocupa tudo o que os recuos deixam: começa a 5,00 m do alinhamento da Moreira E da Ramal
 * (as duas são frente — LPUOS, art. 65; o art. 68 só dispensa as laterais e o fundo) e vai até a divisa do
 * vizinho e a dos fundos. Paredes de 0,20.
 * Na ponta baixa o chão natural fica abaixo do piso (a calçada está ~3,7 m mais baixa no canto do
 * vizinho): ali o subsolo fica acima da calçada e a parede da frente pode ter aberturas de ventilação.
 */
export const Z_SUBSOLO = -3.2;
export const LAJE_SUBSOLO = 0.3;
export const PE_DIREITO_SUBSOLO = r2(-Z_SUBSOLO - LAJE_SUBSOLO);
export const RECUO_SUBSOLO = 5;
const PAREDE_SUB = 0.2;
/** Contorno de fora do subsolo: 5 m das duas ruas, encostado no vizinho e nos fundos. */
export const SUBSOLO: Pt[] = [
  [divisaEsquerda(RECUO_SUBSOLO), RECUO_SUBSOLO],
  [40 - RECUO_SUBSOLO, RECUO_SUBSOLO],
  [40 - RECUO_SUBSOLO, 50],
  [14, 50],
];
export const AREA_SUBSOLO = area(SUBSOLO);
const X_SUB1 = 40 - RECUO_SUBSOLO - PAREDE_SUB;
const Y_SUB0 = RECUO_SUBSOLO + PAREDE_SUB;
const Y_SUB1 = 50 - PAREDE_SUB;
/** x da face de dentro da parede do vizinho na profundidade y. */
const xSub0 = (y: number) => divisaEsquerda(y) + PAREDE_SUB;

/** A entrada: 5,50 m (mão dupla, mais de 30 vagas — COE 8.D), centrada onde a calçada passa em −3,20. */
export const LARGURA_ENTRADA = 5.5;
/** x em que a calçada da Moreira passa na cota do piso do subsolo (bisseção no perfil). */
export const X_ENTRADA_EIXO = r2(xDaCota(COTA_ZERO + Z_SUBSOLO));
export const ENTRADA_SUBSOLO: [number, number] = [
  r2(X_ENTRADA_EIXO - LARGURA_ENTRADA / 2),
  r2(X_ENTRADA_EIXO + LARGURA_ENTRADA / 2),
];
/** Altura livre da entrada (a viga da porta embaixo da laje do térreo). */
export const LIVRE_ENTRADA = 2.5;

/*
 * Arranjo: uma fileira de vagas encostada na parede da frente (de frente para o fundo), o corredor C0
 * atravessando o subsolo atrás dela, e dois corredores de 5,00 no sentido do fundo (A1 e A2), com
 * fileiras de vagas deitadas (4,50 em x) dos dois lados — R1 na parede da Ramal, R2 e R3 de costas uma
 * para a outra, R4 junto do vizinho, onde a divisa inclinada deixa. Nenhuma travada.
 * Pilares nas colunas x 9,05 · 20,80 · 32,55 e nas linhas y 14,85 · 21,75 · 28,65 · 35,55 · 42,45; os do
 * prédio descem pelos mesmos eixos.
 * O núcleo (escada e elevador) fica no começo da fileira R1, embaixo da recepção da esquina: quem
 * estaciona sobe direto para a catraca.
 */
const PROF = 4.5;
const LARG = 2.2;
const CORREDOR = 5;
const Y_FILA_FRENTE = Y_SUB0;
const Y_C0 = r2(Y_FILA_FRENTE + PROF);
const Y_FILEIRAS = r2(Y_C0 + CORREDOR + 0.3);
export const COLUNAS_SUBSOLO = [9.05, 20.8, 32.55];
/** Face da esquerda de cada fileira e dos dois corredores (de dentro para fora: R1, A1, R2, R3, A2, R4). */
const X_R1 = r2(X_SUB1 - PROF),
  X_A1 = r2(X_R1 - CORREDOR),
  X_R2 = r2(X_A1 - PROF),
  X_R3 = r2(X_R2 - PROF),
  X_A2 = r2(X_R3 - CORREDOR),
  X_R4 = r2(X_A2 - PROF);
/** Grupos de três vagas com um vão de 30 cm para o pilar, até a parede dos fundos. */
const GRUPOS_SUB: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let y = Y_FILEIRAS; y + LARG <= Y_SUB1 + 1e-6; y = r2(y + 3 * LARG + 0.3)) {
    const n = Math.min(3, Math.floor((Y_SUB1 - y + 1e-6) / LARG));
    out.push([y, n]);
  }
  return out;
})();
export const LINHAS_SUBSOLO = [
  r2(Y_FILEIRAS - 0.15),
  ...GRUPOS_SUB.slice(1).map(([y]) => r2(y - 0.15)),
];

/** O núcleo: escada em U e elevador, um atrás do outro (4,50 × 6,60), no lugar do primeiro grupo de R1. */
const NUCLEO = e("ambiente", "nucleo", X_R1, Y_FILEIRAS, PROF, 6.6);

/** Cabe inteira no subsolo, por dentro das paredes. */
const cabeSub = (v: Elemento) =>
  v.x >= xSub0(v.y + v.h) - 1e-6 && v.x + v.w <= X_SUB1 + 1e-6 && v.y >= Y_SUB0 - 1e-6 && v.y + v.h <= Y_SUB1 + 1e-6;

const ACESSO_SUB = e(
  "acesso",
  "",
  ENTRADA_SUBSOLO[0],
  Y_SUB0,
  r2(ENTRADA_SUBSOLO[1] - ENTRADA_SUBSOLO[0]),
  r2(Y_C0 - Y_SUB0),
);
const C0 = e("corredor", "", r2(xSub0(Y_C0 + CORREDOR)), Y_C0, r2(X_SUB1 - xSub0(Y_C0 + CORREDOR)), CORREDOR);

/** Faixa de 30 cm em volta de cada coluna de pilar: vaga da fileira da frente não cai nela. */
const naColuna = (x0: number, x1: number) => COLUNAS_SUBSOLO.some((c) => x0 < c + 0.15 && x1 > c - 0.15);

const FILA_FRENTE: Elemento[] = (() => {
  const out: Elemento[] = [];
  let x = Math.ceil(xSub0(Y_C0) * 100) / 100;
  while (x + LARG <= X_SUB1 + 1e-6) {
    const v = e("vaga", "comum", r2(x), Y_FILA_FRENTE, LARG, PROF);
    const bate = naColuna(v.x, v.x + v.w) || sobrepoe(v, ACESSO_SUB);
    if (!bate && cabeSub(v)) {
      out.push(v);
      x += LARG;
    } else x += 0.05;
  }
  return out;
})();

/** Vagas deitadas de uma fileira, só as que cabem, não batem no núcleo e têm o corredor inteiro na frente. */
function fileiraSub(x: number, corredorX0: number): Elemento[] {
  return GRUPOS_SUB.flatMap(([y0, n]) =>
    Array.from({ length: n }, (_, i) => e("vaga", "comum", x, r2(y0 + LARG * i), PROF, LARG)),
  ).filter((v) => cabeSub(v) && !sobrepoe(v, NUCLEO) && xSub0(v.y + v.h) <= corredorX0 + 1e-6);
}
const R1 = fileiraSub(X_R1, X_A1);
const R2 = fileiraSub(X_R2, X_A1);
const R3 = fileiraSub(X_R3, X_A2);
const R4 = fileiraSub(X_R4, X_A2);
const fimDe = (vs: Elemento[]) => Math.max(...vs.map((v) => v.y + v.h));
const A1 = e("corredor", "", X_A1, r2(Y_C0 + CORREDOR), CORREDOR, r2(fimDe([...R1, ...R2]) - Y_C0 - CORREDOR));
const A2 = e("corredor", "", X_A2, r2(Y_C0 + CORREDOR), CORREDOR, r2(fimDe([...R3, ...R4]) - Y_C0 - CORREDOR));

const VAGAS_SUBSOLO: Elemento[] = [...FILA_FRENTE, ...R1, ...R2, ...R3, ...R4];
const CIRCULACAO_SUB: Elemento[] = [ACESSO_SUB, C0, A1, A2];

const PILARES_SUB: Elemento[] = (() => {
  const ocupa = [...VAGAS_SUBSOLO, ...CIRCULACAO_SUB, NUCLEO];
  return [FRENTE + 0.35, ...LINHAS_SUBSOLO].flatMap((y) =>
    COLUNAS_SUBSOLO.map((x) => pilar(x, y)).filter(
      (p) => cabeSub(p) && !ocupa.some((o) => sobrepoe(p, o)),
    ),
  );
})();

export const ELEMENTOS_SUBSOLO: Elemento[] = [
  ...CIRCULACAO_SUB,
  NUCLEO,
  ...VAGAS_SUBSOLO,
  ...PILARES_SUB,
];

/* ---------- térreo ---------- */

/*
 * Térreo (±0,00), no nível da esquina e da Ramal (a academia fica no nível da rua):
 * - a porta na quina cortada, virada para o cruzamento; pedestres chegam pela faixa zebrada de 1,50 m
 *   que sai da esquina (40; 0) e sobe a praça até ela (a esquina está em 748,75, 0,55 m abaixo do
 *   térreo; a rampa vai da calçada até a linha dos 5 m, ~7,1 m: ~7,8%, a NBR 9050 aceita até 8,33%);
 * - recepção de 80 m² na esquina (8,45 m pela Moreira × 10 m pela Ramal, menos a quina), com a escada e
 *   o elevador do subsolo logo atrás dela;
 * - o resto é salão de academia, com pé-direito duplo na frente e o mezanino nos fundos.
 * Pilares: os eixos do subsolo que caem dentro do prédio e não batem na circulação de baixo.
 */
const PROF_REC = 10;
const LARG_REC = r2((AREA_RECEPCAO + (CHANFRO * CHANFRO) / 2) / PROF_REC);
const REC = e("ambiente", "recepcao", r2(X_RAMAL - LARG_REC), FRENTE, LARG_REC, PROF_REC);
/** O núcleo no térreo: o mesmo do subsolo, que sobe até o mezanino. */
const NUCLEO_T = e("ambiente", "nucleo", NUCLEO.x, NUCLEO.y, NUCLEO.w, NUCLEO.h);
export const PORTA: Pt = [X_RAMAL - CHANFRO / 2, FRENTE + CHANFRO / 2];
/** A faixa de pedestres da esquina até a porta: [início na calçada, porta]. */
export const FAIXA_ESQUINA: [Pt, Pt] = [[40, 0], PORTA];
/** A rampa da praça: da calçada da esquina até a linha dos 5 m, no eixo da faixa — comprimento e inclinação (%). */
export const RAMPA_PRACA = (() => {
  const [a, b] = FAIXA_ESQUINA;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const comp = (5 - a[1]) / ((b[1] - a[1]) / L);
  return { comp, pct: (-terreno(a[0], a[1]) / comp) * 100 };
})();

/** x das laterais do prédio em y: [esquerda, direita]. */
export const lateraisEm = (y: number): [number, number] => [divisaEsquerda(y), X_RAMAL];

export const LINHAS_PILARES = [FRENTE + 0.35, ...LINHAS_SUBSOLO.filter((y) => y < FUNDOS)];
const PILARES: Elemento[] = (() => {
  const ocupa = [REC, NUCLEO_T, ...VAGAS_SUBSOLO, ...CIRCULACAO_SUB];
  return LINHAS_PILARES.flatMap((y) =>
    COLUNAS_SUBSOLO.map((x) => pilar(x, y))
      .filter((p) => dentro([p.x + 0.15, p.y + 0.15], PROJECAO))
      .filter((p) => p.x >= lateraisEm(p.y + 0.3)[0] + 0.05)
      .filter((p) => !ocupa.some((o) => sobrepoe(p, o))),
  );
})();

export const ELEMENTOS: Elemento[] = [REC, NUCLEO_T, ...PILARES];

/*
 * Versão «vagas na Ramal» (pedido do Gustavo, 27/11: «nessa rua reta deixe asfaltado e com vagas frontais»
 * → «faça a versão alternativa com as 11 vagas» → «por que não fez as vagas até o final?»). A Ramal é
 * plana: as vagas ficam de frente para ela, no recuo de 5 m, no nível da calçada, de 2 m depois do patamar
 * da porta até a divisa dos fundos. Eu tinha parado em 11 pelos 50% de guia rebaixada do Decreto 57.776
 * (8.C); o Gustavo: «isso não se aplica em nenhum projeto. pode fazer» — decisão dele, fica a nota. ⚠️ Pavimentá-las tira 121 m² do permeável:
 * a versão só fecha os 20% se o piso drenante contar como permeável — a proposta de alteração do Quadro 3B
 * da Lei 16.402 diz que semipermeável NÃO conta na taxa (só na Quota Ambiental). A validar com a arquiteta;
 * a manobra de ré na Ramal (local, mão dupla), com a CET.
 */
export type VersaoSantana = "padrao" | "ramal";
// 27/11 («por que ficou esses espaços verdes?»): as vagas começam colado no patamar da porta, sem a folga de 2 m
export const Y_VAGAS_RAMAL = FRENTE + CHANFRO;
export const N_VAGAS_RAMAL = Math.floor((50 - Y_VAGAS_RAMAL) / LARG + 1e-9);
export const VAGAS_RAMAL: Elemento[] = Array.from({ length: N_VAGAS_RAMAL }, (_, i) =>
  e("vaga", i === 0 ? "idoso" : "comum", X_RAMAL, r2(Y_VAGAS_RAMAL + LARG * i), 40 - X_RAMAL, LARG),
);
/*
 * E na descida da Moreira («nesse de descida não cabe?», 27/11): vagas de frente para a rua no recuo de
 * 5 m, cada uma num patamar no nível da calçada em frente a ela — a rua sobe 11–19% ali, então os patamares
 * sobem em degraus. 27/11 («por que ficou esses espaços verdes?»): sem sobra de grama — do vizinho até a
 * entrada do subsolo as vagas se repartem o trecho inteiro (2,36 m cada), e entre a entrada e a praça da
 * esquina (3,62 m) entra mais uma, larga. ⚠️ A Moreira é via estrutural: a saída de ré na pista que sobe
 * depende da CET.
 */
const vagasNoTrecho = (a: number, b: number): Elemento[] => {
  const n = Math.floor((b - a) / LARG + 1e-9);
  const w = (b - a) / n;
  return Array.from({ length: n }, (_, i) => e("vaga", "comum", r2(a + w * i), 0, r2(a + w * (i + 1)) - r2(a + w * i), RECUO_SUBSOLO));
};
const X_VAGAS_MOREIRA = r2(divisaEsquerda(RECUO_SUBSOLO) + 0.2);
export const VAGAS_MOREIRA: Elemento[] = [
  ...vagasNoTrecho(X_VAGAS_MOREIRA, ENTRADA_SUBSOLO[0]),
  ...vagasNoTrecho(ENTRADA_SUBSOLO[1], X_RAMAL - CHANFRO),
];
export const N_VAGAS_MOREIRA = VAGAS_MOREIRA.length;
/** Os elementos do térreo de cada versão. */
export const elementosDe = (v: VersaoSantana = "padrao"): Elemento[] =>
  v === "ramal" ? [...ELEMENTOS, ...VAGAS_RAMAL, ...VAGAS_MOREIRA] : ELEMENTOS;

/** O piso do subsolo fica acima do chão natural na ponta baixa: quanto, no canto do vizinho. */
export const SUBSOLO_ACIMA_DO_CHAO = Z_SUBSOLO - terreno(divisaEsquerda(5), 5);
/** Do térreo até a calçada no canto baixo (o «afloramento» do subsolo, a validar pelo art. 68). */
export const AFLORAMENTO_MAXIMO = -terreno(0, 0);
/** A escavação mais funda, do chão natural até o fundo da laje de piso do subsolo (canto dos fundos com a Ramal). */
export const ESCAVACAO_MAXIMA = terreno(40 - RECUO_SUBSOLO, 50) - Z_SUBSOLO + 0.2;

/* ---------- placas solares ---------- */

/*
 * Telhado com placas solares (pedido: «economizar toda conta de energia pelo tamanho do telhado»). Placas
 * de ~600 Wp (2,28 × 1,13 m, padrão de mercado em 2026), em fileiras de duas com corredor de 0,60 m para
 * manutenção, a 1,00 m da platibanda. A geração depende da conta de luz de uma unidade parecida — aqui só
 * a potência instalada.
 */
export const PLACA = { x: 2.28, y: 1.13, wp: 600 } as const;
export const PLACAS: [number, number][] = (() => {
  const out: [number, number][] = [];
  const borda = 1;
  const y0 = FRENTE + borda,
    y1 = FUNDOS - borda;
  let fila = 0;
  for (let y = y0; y + PLACA.y <= y1 + 1e-6; fila++) {
    for (let x = 0; x <= X_RAMAL; x += PLACA.x) {
      const xs = x,
        xe = x + PLACA.x;
      if (xe > X_RAMAL - borda + 1e-6) break;
      // dentro da divisa do vizinho (com a borda) e fora da quina cortada
      if (xs < divisaEsquerda(y + PLACA.y) + borda) continue;
      if (xe - y > X_RAMAL - CHANFRO - FRENTE - borda * Math.SQRT2) continue;
      out.push([r2(xs), r2(y)]);
    }
    y = r2(y + PLACA.y + (fila % 2 === 1 ? 0.6 : 0));
  }
  return out;
})();
export const KWP = (PLACAS.length * PLACA.wp) / 1000;

/* ---------- vagas e números ---------- */

/** Travada é a que só sai se outro carro sair antes — nenhuma aqui. */
export function contarVagas(v: VersaoSantana = "padrao") {
  const sub = ELEMENTOS_SUBSOLO.filter((x) => x.type === "vaga");
  const rua = elementosDe(v).filter((x) => x.type === "vaga");
  const vagas = [...sub, ...rua];
  const ramal = rua.filter((x) => x.x === X_RAMAL).length;
  const travadas = vagas.filter((x) => x.kind === "presa").length;
  return {
    total: vagas.length,
    livres: vagas.length - travadas,
    travadas,
    academia: vagas.length - travadas,
    subsolo: sub.length,
    ramal,
    moreira: rua.length - ramal,
  };
}

const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
export const AREA_TERRENO = area(LOTE);
export const AREA_GEOSAMPA = 1492;
export const areaRecepcao = () => REC.w * REC.h - (CHANFRO * CHANFRO) / 2;
/** Área computável estimada: térreo e mezanino (a garagem do subsolo não computa). */
export const AREA_CONSTRUIDA = AREA_TERREO + AREA_MEZANINO;
/** A faixa descoberta nos fundos, entre o prédio e a divisa, em cima do subsolo. */
export const AREA_TECNICA = faixaArea(FUNDOS, 50);
/** Projeção: o térreo inteiro. */
export const PROJECAO_TOTAL = AREA_TERREO;
/**
 * O que fica pavimentado nos recuos: a entrada do subsolo, a praça da esquina (de XQ até a esquina, 5 m
 * de fundo) e o patamar na frente da porta no recuo da Ramal (até o fim da quina).
 */
export const XQ = X_RAMAL - CHANFRO;
export const AREA_PAVIMENTO_RECUO =
  LARGURA_ENTRADA * RECUO_SUBSOLO + (40 - XQ) * RECUO_SUBSOLO + (40 - X_RAMAL) * CHANFRO;
/** O chão natural sem nada em cima nem embaixo: os recuos (fora do subsolo) menos o que é pavimento. */
export const AREA_JARDIM = AREA_TERRENO - AREA_SUBSOLO - AREA_PAVIMENTO_RECUO;
/** O permeável de cada versão: na «ramal», as vagas saem do jardim (sem contar o piso drenante). */
export const permeavelDe = (v: VersaoSantana = "padrao") =>
  AREA_JARDIM - (v === "ramal" ? [...VAGAS_RAMAL, ...VAGAS_MOREIRA].reduce((s, x) => s + x.w * x.h, 0) : 0);

/*
 * Outorga onerosa (fora de operação urbana): V do Quadro 14 da face 071.127 da Moreira de Barros
 * (codlog 142425), aba «v» da planilha oficial da SMUL (oodc-prot-v1.1.0.xlsm), data-base
 * 01/01/2026: R$ 1.898,11/m². A face da Ramal dos Menezes (168483) vale R$ 1.637,39 — o endereço
 * do lote é a Moreira. Fp nR 0,5 da MQU, como no Mercês.
 */
export const OUTORGA: RegraOutorga = {
  tipo: "oodc",
  v: 1898.11,
  vFonte:
    "Quadro 14, face 071.127 · R. Cons. Moreira de Barros, data-base 01/01/2026 (a face da Ramal dos Menezes vale R$ 1.637,39)",
  fs: 1,
  fp: 0.5,
  fpFonte: "Fp nR 0,5 da Macroárea de Qualificação da Urbanização (Quadro 6)",
};
export const CONTRAPARTIDA = calcularOutorga(AREA_TERRENO, AREA_CONSTRUIDA, ZONA.caBasico, OUTORGA);

const cotaAbs = (z: number) => metros(z + COTA_ZERO);
const pct = (v: number) => v.toFixed(1).replace(".", ",") + "%";
const kwp = () => Math.round(KWP).toLocaleString("pt-BR") + " kWp";

export function numeros(v: VersaoSantana = "padrao"): [string, string][] {
  const n = contarVagas(v);
  return [
    ["Terreno", m2(AREA_TERRENO)],
    ["Academia (térreo)", m2(AREA_TERREO)],
    ["· recepção", m2(areaRecepcao())],
    ["Mezanino", m2(AREA_MEZANINO)],
    ["Academia total", m2(AREA_CONSTRUIDA)],
    ["Subsolo (garagem)", m2(AREA_SUBSOLO)],
    ["Vagas", String(n.total)],
    ...(v === "ramal"
      ? ([
          ["· no subsolo", String(n.subsolo)],
          ["· de frente na Ramal", String(n.ramal)],
          ["· de frente na Moreira", String(n.moreira)],
          ["Permeável", `${m2(permeavelDe(v))} de 330`],
        ] as [string, string][])
      : []),
    linhaNumeros(CONTRAPARTIDA, OUTORGA),
    ["Altura", "10,00 m"],
    ["Placas solares", `${PLACAS.length} · ${kwp()}`],
    ["Declive da Moreira", pct(INCLINACAO_MOREIRA)],
  ];
}

export type CotaSantana = "terreno" | "recuos" | "alturas" | "cs" | "ct" | "cm" | "est";
export type Medidas = Record<CotaSantana, [string, [string, string, string][]]>;

export function medidas(v: VersaoSantana = "padrao"): Medidas {
  const n = contarVagas(v);
  const ca = AREA_CONSTRUIDA / AREA_TERRENO;
  const permeavel = permeavelDe(v);
  const exigida = ZONA.permeabilidade * AREA_TERRENO;
  const graus = (Math.atan(INCLINACAO_MOREIRA / 100) * 180) / Math.PI;
  return {
    terreno: [
      "Terreno",
      [
        ["Testada", "40,00 m", "R. Cons. Moreira de Barros (via estrutural N3)"],
        ["Lateral", "50,00 m", "R. Ramal dos Menezes (local, plana), em esquadro"],
        ["Fundos", "26,00 m", "a divisa do vizinho fica inclinada, 14 m mais para dentro no fundo"],
        [
          "Área",
          m2(AREA_TERRENO),
          `matrícula 128.112 e IPTU · ⚠️ o GeoSampa desenha ${m2(AREA_GEOSAMPA)} (46,4 m de fundo) — com ele a TO cairia para ${m2(ZONA.to * AREA_GEOSAMPA)}: confirmar com levantamento`,
        ],
        [
          "Declive",
          `${pct(INCLINACAO_MOREIRA)} · ${graus.toFixed(1).replace(".", ",")}°`,
          `a Moreira sobe ${metros(cotaMoreira(40) - cotaMoreira(0))} m na testada: ${metros(cotaMoreira(0))} no começo, ${metros(cotaMoreira(40))} na esquina; 11% na ponta baixa, 18–19% perto da esquina (curvas do GeoSampa, reconferidas em 27/11) · Ramal 749–750, plana`,
        ],
        [
          "Subsolo",
          `${cotaAbs(Z_SUBSOLO)}`,
          `piso em −3,20, na cota da calçada da Moreira a ${metros(X_ENTRADA_EIXO)} m da ponta baixa · escavação até ${metros(ESCAVACAO_MAXIMA)} m (fundos, junto da Ramal) · na ponta baixa o piso fica ${metros(SUBSOLO_ACIMA_DO_CHAO)} m acima do chão — custo a orçar`,
        ],
        ["Zona", "ZC", "PA 8 · Macroárea de Qualificação da Urbanização · SQL 071.127.0007-8"],
      ],
    ],
    recuos: [
      "Recuos e índices",
      [
        ["Frontal", "5,00 m", "nas duas ruas (lote de esquina): o prédio e o subsolo começam a 5,00 m das duas calçadas"],
        ["Lateral e fundos", "0", "o prédio tem 10,00 m: até 10 m a lei não pede recuo do vizinho nem dos fundos"],
        [
          "Taxa de ocupação",
          (PROJECAO_TOTAL / AREA_TERRENO).toFixed(2).replace(".", ","),
          `${m2(PROJECAO_TOTAL)} de projeção · máx. 0,70 (${m2(ZONA.to * AREA_TERRENO)})`,
        ],
        [
          "Coef. de aproveitamento",
          ca.toFixed(2).replace(".", ","),
          `${m2(AREA_CONSTRUIDA)} computáveis (térreo + mezanino; a garagem do subsolo não computa) · básico 1 (${m2(AREA_TERRENO)}) · máx. 2`,
        ],
        ...linhasMedidas(AREA_TERRENO, AREA_CONSTRUIDA, ZONA.caBasico, OUTORGA),
        [
          "Permeabilidade",
          m2(permeavel),
          `20% exigidos (${m2(exigida)}) · os recuos das duas ruas em jardim, menos a entrada do subsolo e a praça da esquina${v === "ramal" ? ` e as vagas de frente (${N_VAGAS_RAMAL} na Ramal, ${N_VAGAS_MOREIRA} na Moreira)` : ""}${permeavel < exigida ? ` · ⚠️ faltam ${m2(exigida - permeavel)}: só fecha se o piso drenante das vagas contar como permeável (a proposta de alteração do Quadro 3B diz que semipermeável não conta) — validar com a arquiteta` : ""}`,
        ],
        [
          "Afloramento",
          `${metros(AFLORAMENTO_MAXIMO)} m`,
          "do térreo até a calçada no canto baixo da testada (o subsolo fica à vista ali) · o art. 68 pede os recuos do vizinho onde o subsolo aflora mais de 6 m — validar com a arquiteta",
        ],
        ["Linha tracejada", "", "contorno que os recuos permitem (5 m das duas ruas)"],
      ],
    ],
    alturas: [
      "Alturas",
      [
        ["Subsolo", "3,20 m", `piso em −3,20 = ${cotaAbs(Z_SUBSOLO)} · livre 2,90 (COE: 2,30) · laje do térreo 0,30`],
        ["Térreo", "4,50 m", `±0,00 = 749,30, no nível da esquina e da Ramal · ${metros(Z_MEZANINO - LAJE_MEZANINO)} livres embaixo do mezanino`],
        ["Mezanino", "4,50 m", "piso em +4,50 · ~4,00 livres até a estrutura do telhado"],
        ["Pé-direito duplo", "9,00 m", "na frente, atrás das duas fachadas de vidro"],
        ["Platibanda", "1,00 m", "telhado em +9,00, escondido com as placas"],
        ["Altura total", "10,00 m", "do térreo · até 10 m não há recuo do vizinho e dos fundos · gabarito da zona: 48 m"],
      ],
    ],
    cs: [
      "Construção · subsolo",
      [
        ["Subsolo", m2(AREA_SUBSOLO), "a 5,00 m das duas ruas, encostado no vizinho e nos fundos · garagem, não computa"],
        [
          "Entrada",
          `${metros(LARGURA_ENTRADA)} m`,
          `pela Moreira, sem rampa: o eixo fica a ${metros(X_ENTRADA_EIXO)} m da ponta baixa, onde a calçada passa em −3,20 · ${metros(40 - ENTRADA_SUBSOLO[1])} m da esquina · livre ${metros(LIVRE_ENTRADA)} na porta`,
        ],
        ["Pé-direito", `${metros(PE_DIREITO_SUBSOLO)} m`, "do piso (−3,20) ao fundo da laje do térreo (−0,30)"],
        ["Núcleo", `${metros(NUCLEO.w)} × ${metros(NUCLEO.h)} m`, "escada e elevador, no começo da fileira da Ramal, embaixo da recepção"],
        [
          "Fachada da Moreira",
          "",
          `na ponta baixa o piso fica ${metros(SUBSOLO_ACIMA_DO_CHAO)} m acima da calçada: a parede pode ter aberturas de ventilação natural`,
        ],
      ],
    ],
    ct: [
      "Construção · térreo",
      [
        [
          "Academia",
          m2(AREA_TERREO),
          `${metros(FACHADA)} m na Moreira + quina de ${metros(QUINA)} m + ${metros(FACHADA_RAMAL)} m na Ramal; encosta no vizinho e para em y ${metros(FUNDOS)}, onde fecha a TO de 0,70`,
        ],
        ["Porta", `${metros(QUINA)} m`, "na quina cortada a 45°, virada para o cruzamento, no nível da esquina e da Ramal"],
        ["Recepção", `${metros(REC.w)} × ${metros(REC.h)} m`, `${m2(areaRecepcao())} na esquina, com a escada e o elevador do subsolo logo atrás`],
        ["Vidro", "", "na Moreira, na quina e na Ramal, do piso ao telhado; vizinho e fundos em parede"],
        ["Área técnica", m2(AREA_TECNICA), "faixa descoberta nos fundos, em cima do subsolo (condensadoras, reservatório)"],
      ],
    ],
    cm: [
      "Construção · mezanino",
      [
        ["Mezanino", m2(AREA_MEZANINO), `nos fundos, de parede a parede, ${metros(FUNDOS - Y_MEZANINO)} m de fundo · ${Math.round((100 * AREA_MEZANINO) / AREA_TERREO)}% do térreo`],
        ["Guarda-corpo", "vidro", "na borda aberta para o pé-direito duplo da frente"],
        ["Acesso", "", "pelo núcleo (escada e elevador) e por uma escada no salão"],
        ["Placas solares", `${PLACAS.length} placas`, `${kwp()} no telhado (placas de ~600 Wp) · a geração se estima com a conta de luz de uma unidade parecida`],
      ],
    ],
    est: [
      "Estacionamento",
      [
        [
          "Vagas",
          String(n.total),
          v === "ramal"
            ? `${n.subsolo} no subsolo + ${n.ramal} de frente na Ramal + ${n.moreira} de frente na Moreira · nenhuma travada`
            : "todas no subsolo, todas livres (nenhuma travada)",
        ],
        [
          "Subsolo",
          String(n.subsolo),
          "uma fileira na parede da frente, o corredor C0 atravessando e dois corredores no sentido do fundo, com as fileiras R1 a R4",
        ],
        v === "ramal"
          ? [
              "Na Ramal",
              String(n.ramal),
              `de frente para a rua, no recuo de 5 m, no nível da calçada, em piso drenante · ${metros(N_VAGAS_RAMAL * LARG)} m de guia rebaixada (${Math.round((N_VAGAS_RAMAL * LARG * 100) / 50)}% dos 50 m da testada; o Decreto 57.776, 8.C, fala em até 50% — conferir com a arquiteta) · do patamar da porta até os fundos · saída de ré na Ramal (local, mão dupla): aval da CET`,
            ]
          : ["Recuos", "jardim", "nenhuma vaga nos recuos: eles são a área permeável exigida"],
        ...(v === "ramal"
          ? ([
              [
                "Na Moreira",
                String(n.moreira),
                `de frente para a rua, no recuo da descida, do vizinho até a praça da esquina (dos dois lados da entrada do subsolo) · cada vaga num patamar no nível da calçada (a rua sobe 11–19%: degraus entre elas), piso drenante · via estrutural: saída de ré na pista que sobe depende da CET`,
              ],
            ] as [string, string, string][])
          : []),
        ["Corredores", "5,00 m", "o C0, atrás da fileira da frente, e o A1 e o A2 no sentido do fundo"],
        [
          "Entrada",
          `${metros(LARGURA_ENTRADA)} m`,
          "pela Moreira, no nível da calçada, mão dupla (COE: 5,50 acima de 30 vagas) · acumulação de 3% e controle de acesso a desenhar",
        ],
        [
          "Trânsito",
          "",
          `Moreira com duas pistas de mão única: a do lado do lote SOBE para a esquina — entra e sai virando à direita; quem desce a Moreira vem pela Ramal (${TRANSITO.ramal}) · fonte: OpenStreetMap; confirmar com a CET`,
        ],
        ["Vaga", "2,20 × 4,50 m", "a medida da Vila Prudente"],
        [
          "Pedestres",
          "acesso",
          `faixa zebrada de 1,50 m da esquina até a porta na quina: rampa de ${metros(RAMPA_PRACA.comp)} m a ${RAMPA_PRACA.pct.toFixed(1).replace(".", ",")}% (NBR 9050: até 8,33%) · do subsolo, pelo núcleo até a recepção`,
        ],
      ],
    ],
  };
}

/* ---------- só o terreno (a página para a arquiteta) ---------- */

/*
 * /projetos/santana-terreno: o lote vazio, para a arquiteta desenhar em cima (pedido do Gustavo,
 * 15/10: «um link do terreno sem construção em cima»). Números e medidas só do terreno e da zona —
 * nada do estudo (sem prédio, vagas, aterro nem outorga calculada sobre um projeto).
 */
export function numerosTerreno(): [string, string][] {
  return [
    ["Terreno", m2(AREA_TERRENO)],
    ["Testada (Moreira)", "40,00 m"],
    ["Lateral (Ramal)", "50,00 m"],
    ["Fundos", "26,00 m"],
    ["Desnível na testada", `${metros(cotaMoreira(40) - cotaMoreira(0))} m`],
    ["Zona", "ZC"],
    ["CA básico · máx.", `1 · 2`],
    ["Área computável máx.", m2(ZONA.caMaximo * AREA_TERRENO)],
    ["Taxa de ocupação máx.", "0,70"],
    ["Projeção máx.", m2(ZONA.to * AREA_TERRENO)],
    ["Gabarito", "48 m"],
    ["Permeável mín.", m2(ZONA.permeabilidade * AREA_TERRENO)],
  ];
}

export type CotaTerreno = "terreno" | "recuos";

export function medidasTerreno(): Record<CotaTerreno, [string, [string, string, string][]]> {
  const { terreno } = medidas();
  return {
    terreno: ["Terreno", terreno[1].filter(([a]) => a !== "Subsolo")],
    recuos: [
      "Recuos e índices da zona",
      [
        ["Frontal", "5,00 m", "nas duas ruas (lote de esquina) · facultativo pelos arts. 67/69 da Lei 16.402"],
        ["Laterais e fundos", "3,00 m", "só acima de 10 m de altura (dispensável pelo art. 66); até 10 m, não se aplica"],
        ["Coef. de aproveitamento", "1 · 2", `básico ${m2(AREA_TERRENO)} · máximo ${m2(ZONA.caMaximo * AREA_TERRENO)} (acima do básico, outorga onerosa)`],
        ["Taxa de ocupação", "0,70", `${m2(ZONA.to * AREA_TERRENO)} de projeção (lote ≥ 500 m²)`],
        ["Gabarito", "48 m", ""],
        ["Permeabilidade", "20%", `${m2(ZONA.permeabilidade * AREA_TERRENO)} · QA mín. 0,48`],
        [
          "Outorga onerosa",
          "R$ 1.898,11/m²",
          "V do Quadro 14 da face da Moreira (data-base 01/01/2026) · C = (At ÷ Ac) × V × Fs (1) × Fp (0,5)",
        ],
        ["Linha tracejada", "", "contorno que os recuos permitem para o que passar de 10 m de altura"],
      ],
    ],
  };
}

/* ---------- camadas, cotas e vistas ---------- */

export type Camada = "sub" | "lojas" | "mez" | "cob" | "vagas" | "carros" | "rua" | "grama" | "vizinhos";
export type Chave = Camada | CotaSantana;

export const GRUPOS_CAMADAS: { titulo: string; itens: { k: Camada; nome: string }[] }[] = [
  {
    titulo: "Pavimentos · de baixo para cima",
    itens: [
      { k: "sub", nome: `Subsolo — garagem ${m2(AREA_SUBSOLO)}` },
      { k: "lojas", nome: `Térreo — academia ${m2(AREA_TERREO)}` },
      { k: "mez", nome: `Mezanino — ${m2(AREA_MEZANINO)}` },
      { k: "cob", nome: "Cobertura: telhado e placas solares" },
    ],
  },
  {
    titulo: "Estacionamento",
    itens: [{ k: "vagas", nome: "Vagas, faixas e corredores" }],
  },
  {
    titulo: "Contexto",
    itens: [
      { k: "rua", nome: "Ruas" },
      { k: "grama", nome: "Terreno em volta" },
      { k: "vizinhos", nome: "Vizinhos" },
      { k: "carros", nome: "Carros" },
    ],
  },
];

export const COTAS: { k: CotaSantana; nome: string; sub?: boolean }[] = [
  { k: "terreno", nome: "Terreno" },
  { k: "recuos", nome: "Recuos" },
  { k: "alturas", nome: "Alturas" },
  { k: "cs", nome: "Subsolo — garagem", sub: true },
  { k: "ct", nome: "Térreo — academia e recepção", sub: true },
  { k: "cm", nome: "Mezanino", sub: true },
  { k: "est", nome: "Estacionamento" },
];

/** Cotas de construção: uma por vez, e o que está por cima some. */
export const COTAS_CONSTRUCAO = ["cs", "ct", "cm"] as const;
const PAVIMENTOS = ["sub", "lojas", "mez", "cob"] as const;
/** [subsolo, térreo, mezanino, cobertura] visíveis com cada cota de construção. */
const PAVIMENTOS_VISIVEIS: Record<(typeof COTAS_CONSTRUCAO)[number], boolean[]> = {
  cs: [true, false, false, false],
  ct: [true, true, false, false],
  cm: [true, true, true, false],
};

export type Vista = "frontal" | "tres" | "aerea" | "planta" | "subsolo";
export const VISTAS: { k: Vista; nome: string }[] = [
  { k: "frontal", nome: "Frontal" },
  { k: "tres", nome: "Três quartos" },
  { k: "aerea", nome: "Aérea" },
  { k: "planta", nome: "Planta" },
  { k: "subsolo", nome: "Subsolo" },
];
const PRESET_VISTA: Record<Vista, CotaSantana[]> = {
  frontal: ["alturas"],
  tres: [],
  aerea: ["terreno", "cm"],
  planta: ["terreno", "recuos", "ct", "est"],
  subsolo: ["cs", "est"],
};

export type Visibilidade = Record<Chave, boolean>;
export const VIS_INICIAL: Visibilidade = {
  sub: true,
  lojas: true,
  mez: true,
  cob: true,
  vagas: true,
  rua: true,
  grama: true,
  vizinhos: false,
  carros: false,
  terreno: false,
  recuos: false,
  alturas: false,
  cs: false,
  ct: false,
  cm: false,
  est: false,
};

const comPavimentos = (v: Visibilidade, vis: boolean[]): Visibilidade => {
  const n = { ...v };
  PAVIMENTOS.forEach((k, i) => (n[k] = vis[i]));
  return n;
};

/** Liga ou desliga uma chave, aplicando as travas entre cotas de construção e pavimentos. */
export function alternar(v: Visibilidade, k: Chave, ligado: boolean): Visibilidade {
  if ((COTAS_CONSTRUCAO as readonly string[]).includes(k)) {
    const c = k as (typeof COTAS_CONSTRUCAO)[number];
    if (!ligado) return comPavimentos({ ...v, [c]: false }, [true, true, true, true]);
    const n = { ...v, cs: false, ct: false, cm: false, [c]: true };
    return comPavimentos(n, PAVIMENTOS_VISIVEIS[c]);
  }
  const n = { ...v, [k]: ligado };
  // vizinho sem o terreno em volta flutua: os dois andam juntos
  if (k === "grama" && !ligado) n.vizinhos = false;
  if (k === "vizinhos" && ligado) n.grama = true;
  // religar um pavimento que cobre a cota ativa desliga essa cota
  const i = (PAVIMENTOS as readonly string[]).indexOf(k);
  if (ligado && i >= 0)
    for (const c of COTAS_CONSTRUCAO) if (n[c] && !PAVIMENTOS_VISIVEIS[c][i]) n[c] = false;
  return n;
}

/** Estado das camadas ao escolher uma vista pronta. */
export function aplicarVista(v: Visibilidade, vista: Vista): Visibilidade {
  let n: Visibilidade = { ...v, sub: true, lojas: true, mez: true, cob: true };
  for (const c of COTAS.map((x) => x.k)) n[c] = false;
  for (const c of PRESET_VISTA[vista]) n[c] = true;
  const construcao = COTAS_CONSTRUCAO.find((c) => n[c]);
  if (construcao) n = comPavimentos(n, PAVIMENTOS_VISIVEIS[construcao]);
  return n;
}
