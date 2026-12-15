// Onde cada projeto dos Projetos fica no mundo, para o «Entorno real (Google)» (entornoGoogle.ts).
//
// Método (23/11/2026): o lote do GeoSampa (camada lote_cidadao, pelo SQL do IPTU) e o contorno da planta
// são encaixados por giro + translação, sem escala, minimizando a distância entre os dois contornos nos
// dois sentidos; conferido sobre a ortofoto 2020 da Prefeitura, com a frente (y = 0) do lado da rua.
// Na Mercês o mesmo método deu 0,3 m e 0,6° da georreferência feita à mão pelos cantos.
// A altura do Google é acertada pelo raio na calçada (`nivel`); `cotaZero` só aproxima a partida.
import type { Georreferencia } from "@/lib/projetos/entornoGoogle";
import { LOTE as LOTE_JABAQUARA } from "@/lib/projetos/jabaquara";
import { COTA_ZERO, terreno } from "@/lib/projetos/mercesSubsolo";
import {
  COTA_ZERO as COTA_ZERO_SANTANA,
  LOTE as LOTE_SANTANA,
  terreno as terrenoSantana,
} from "@/lib/projetos/santana";
import { LOTE as LOTE_VILAPRUDENTE } from "@/lib/projetos/vilaprudente";

type Pt = [number, number];

/** O contorno afastado `m` metros para fora (fecho convexo, lados paralelos): o recorte leva junto o
 *  muro e a calçada do próprio lote, que o Google desenha um pouco fora da divisa. */
export function comMargem(contorno: Pt[], m: number): Pt[] {
  const p = [...contorno];
  // anti-horário
  const a = p.reduce(
    (s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y,
    0,
  );
  if (a < 0) p.reverse();
  const n = p.length;
  const linha = (i: number) => {
    const [x0, y0] = p[i];
    const [x1, y1] = p[(i + 1) % n];
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (y1 - y0) / l;
    const ny = -(x1 - x0) / l;
    return { x: x0 + nx * m, y: y0 + ny * m, dx: x1 - x0, dy: y1 - y0 };
  };
  return p.map((_, i) => {
    const A = linha((i - 1 + n) % n);
    const B = linha(i);
    const det = A.dx * B.dy - A.dy * B.dx;
    if (Math.abs(det) < 1e-9) return [B.x, B.y] as Pt;
    const t = ((B.x - A.x) * B.dy - (B.y - A.y) * B.dx) / det;
    return [A.x + A.dx * t, A.y + A.dy * t] as Pt;
  });
}

/** três pontos na calçada da frente (y −1,5), com a altura do chão da cena neles */
const calcada = (xs: number[], chao: (x: number, y: number) => number) =>
  xs.map((x): [number, number, number] => [x, -1.5, chao(x, -1.5)]);

/*
 * Mercês (Rua N. Sra. das Mercês, 839 / 847 / 851). Os três lotes do GeoSampa (SQL 049.115.0133, 0028 e
 * 0134; 1.554 m², lote_cidadao, 23/11/2026) dão 29,7 m de frente e ~52 m de fundo, como as matrículas, mas
 * com as divisas ~6° tortas em relação à planta (que desenha o lote como trapézio de laterais retas). A
 * planta foi encaixada nos 4 cantos do GeoSampa por mínimos quadrados (giro + translação, sem escala):
 * erro de 0,7 a 1,9 m nos cantos. A frente olha para o oeste: x da planta corre para o sul.
 */
export const GEO_MERCES: Georreferencia = {
  origem: { lat: -23.6248391, lon: -46.6069701 },
  giro: 2.96333,
  cotaZero: COTA_ZERO,
  geoide: -5.5,
  recorte: [
    [-0.8, -0.3],
    [30.8, -0.3],
    [30.8, 53.6],
    [-0.8, 53.6],
  ],
  nivel: calcada([3, 15, 27], terreno),
  rua: { lat: -23.624987, lon: -46.6070309, rumo: 79.8 },
  fonte: "posição pelo GeoSampa (erro de até ~2 m)",
};

/** Mercês sem subsolo (/projetos/merces2 e mercespharma): o mesmo lote, com o chão da cena plano. */
export const GEO_MERCES_PLANO: Georreferencia = {
  ...GEO_MERCES,
  nivel: calcada([3, 15, 27], () => 0.12),
};

/*
 * Jabaquara (Rua dos Marapés, esquina da Rua Guian). O GeoSampa tem a matrícula inteira num lote só
 * (SQL 091.334.0168, R. Guian 13, 2.058 m² no IPTU; desenhado com 1.860 m²): encaixado na remanescente +
 * a ofertada da planta, erro médio de 2,1 m. Frente para o oeste, na Marapés. Altura de partida: pontos
 * cotados do GeoSampa a 14–40 m da frente, 759–760 m.
 */
export const GEO_JABAQUARA: Georreferencia = {
  origem: { lat: -23.6540904, lon: -46.6482146 },
  giro: 3.00851,
  cotaZero: 760,
  geoide: -5.5,
  recorte: comMargem(LOTE_JABAQUARA, 0.6),
  nivel: calcada([5, 17, 29], () => 0.12),
  rua: { lat: -23.6542543, lon: -46.6482858, rumo: 82.4 },
  fonte: "posição pelo GeoSampa (erro de até ~3 m)",
};

/*
 * Santana (Rua Cons. Moreira de Barros 2841, esquina da Ramal dos Menezes; SQL 071.127.0007, 1.650 m² no
 * IPTU, desenhado com 1.489 m²). A cena é espelhada em x (santana.ts): a georreferência está no sistema da
 * cena (x = −x da lib), que é o real — a esquina à esquerda de quem olha da Moreira. Erro médio de 1,2 m.
 * Frente para o nordeste.
 */
const santanaCena = (x: number, y: number) => terrenoSantana(-x, y);
export const GEO_SANTANA: Georreferencia = {
  origem: { lat: -23.482985, lon: -46.6462099 },
  giro: -0.88685,
  cotaZero: COTA_ZERO_SANTANA,
  geoide: -5.5,
  recorte: comMargem(
    LOTE_SANTANA.map(([x, y]): Pt => [-x, y]),
    0.6,
  ),
  nivel: calcada([-8, -20, -32], santanaCena),
  rua: { lat: -23.4830319, lon: -46.6459986, rumo: 219.2 },
  fonte: "posição pelo GeoSampa (erro de até ~2 m)",
};

/*
 * Vila Prudente (Rua Ibitirama 1.951; SQL 051.017.0065, 1.373 m² no IPTU — a área da planta —, desenhado
 * com 1.182 m²). O lote é quase um retângulo e o encaixe livre saía girado 180° (frente nos fundos):
 * o giro foi procurado perto do que põe a frente na rua, conferido na ortofoto. Erro médio de 2,8 m
 * (o desenho do GeoSampa é menor que a matrícula). Frente para o sudoeste. Nas versões com terreno a mais
 * (anexo 1.961, +8,5 m) a cena passa o próprio contorno para o recorte.
 */
export const GEO_VILAPRUDENTE: Georreferencia = {
  origem: { lat: -23.5962903, lon: -46.5774361 },
  giro: 2.68672,
  cotaZero: 750,
  geoide: -5.5,
  recorte: comMargem(LOTE_VILAPRUDENTE, 0.6),
  nivel: calcada([4, 15, 26], () => 0.12),
  rua: { lat: -23.5964504, lon: -46.577456, rumo: 63.9 },
  fonte: "posição pelo GeoSampa (erro de até ~3 m)",
};
