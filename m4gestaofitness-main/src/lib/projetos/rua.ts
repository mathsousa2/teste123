// Padrão de rua dos projetos 3D (pedido do Gustavo, 15/10: «tire de todas as versões e projetos
// essa rua estreita e deixe essa nova que criamos como padrão de rua»). Vem da Moreira de Barros
// vista no Street View: quatro faixas de 3,30 m, duas em cada mão, linha dupla amarela no meio,
// sem canteiro, e calçada de 3 m de cada lado. Antes cada cena desenhava uma pista de 9 m com uma
// linha branca só.
//
// Medidas em metros, no sistema das cenas: o alinhamento do lote em y = 0 e a rua do lado de
// y < 0. Para ruas laterais ou inclinadas, os mesmos números valem como afastamento da divisa.

export const FAIXA = 3.3;
export const FAIXAS = 4;
export const CALCADA = 3;
/** Largura da pista: 4 × 3,30 = 13,20 m. */
export const PISTA = FAIXA * FAIXAS;

type Faixa = [number, number];

export const RUA = {
  /** a calçada do lado do lote */
  calcadaLote: [-CALCADA, 0] as Faixa,
  pista: [-CALCADA - PISTA, -CALCADA] as Faixa,
  /** a calçada do outro lado */
  calcadaOposta: [-2 * CALCADA - PISTA, -CALCADA - PISTA] as Faixa,
  /** onde a rua acaba do outro lado (dali começa o chão e os vizinhos de lá): −19,20 */
  fim: -2 * CALCADA - PISTA,
  /** eixo da pista, entre as duas mãos: a linha dupla amarela */
  meio: -CALCADA - PISTA / 2,
  /** as duas linhas amarelas, 10 cm de largura, 16 cm de vão entre elas */
  amarelas: [
    [-CALCADA - PISTA / 2 - 0.18, -CALCADA - PISTA / 2 - 0.08],
    [-CALCADA - PISTA / 2 + 0.08, -CALCADA - PISTA / 2 + 0.18],
  ] as Faixa[],
  /** os tracejados brancos entre as duas faixas de cada mão */
  tracejados: [-CALCADA - FAIXA, -CALCADA - 3 * FAIXA],
};

/** Cor da linha dupla amarela. */
export const COR_AMARELA = 0xe0b43a;
