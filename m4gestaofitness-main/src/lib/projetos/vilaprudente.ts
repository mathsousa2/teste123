// Vila Prudente — versão F do estudo volumétrico (medidas em metros).
// Veio do artifact claude.ai/artifact/UiLD4e4KV3EGNm7dwibEbp; o desenho da cena
// mora em src/components/projetos/vilaprudente/cena.ts.

export type Pt = [number, number];

export type Elemento = {
  type: "acesso" | "corredor" | "ambiente" | "vaga" | "moto" | "pilar" | "pedestre";
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export const LOTE: Pt[] = [
  [0, 0],
  [30, 0],
  [30, 48.35],
  [8.7, 48.35],
  [8.7, 39.86],
  [0, 39.86],
];
// fundos a 3 m da divisa (48,35 − 3), como o recuo permite; no estudo o prédio parava
// em 42,45, a 5,90 m (pedido do Gustavo, 25/09: +44 m² por andar)
export const FUNDOS = 45.35;
/** Terreno com `extra` metros a mais de testada, do lado direito (simulação de 26/09). */
export const loteDe = (extra = 0, anexo?: Anexo): Pt[] =>
  anexo
    ? [
        [0, 0],
        [30 + extra, 0],
        [30 + extra, anexo.fundoDireita],
        [30, anexo.fundoEsquerda],
        ...LOTE.slice(2),
      ]
    : LOTE.map(([x, y]) => [x === 30 ? 30 + extra : x, y]);
/**
 * Terreno anexo com a medida da matrícula, em vez da faixa com o fundo inteiro do lote:
 * fundo na divisa com o lote atual e na divisa nova, e a área registrada.
 */
export type Anexo = { fundoEsquerda: number; fundoDireita: number; area: number };
// Rua Ibitirama, 1.961 (matrícula, 30/09): 10,00 m de frente; 45,17 m na divisa com o
// nº 1951 (o lote atual, à esquerda) e 45,00 m na divisa com o nº 1971; fundos 6,72 + 3,28 m
// com os nº 184 e 182 da Rua das Heras; 450,78 m². Com 90° em 2, 3 e 5 as laterais teriam
// que ser iguais: o desenho põe a diferença de 17 cm nos fundos, em linha reta.
export const ANEXO_1961: Anexo = { fundoEsquerda: 45.17, fundoDireita: 45.0, area: 450.78 };
/** Projeção dos andares com o terreno alargado: o recuo lateral de 3 m acompanha a divisa. */
export const projecaoDe = (extra = 0, fundos = FUNDOS): Pt[] =>
  PROJECAO.map(([x, y]) => [x === 27 ? 27 + extra : x, y === FUNDOS ? fundos : y]);
export const PROJECAO: Pt[] = [
  [3, 5],
  [27, 5],
  [27, FUNDOS],
  [11.7, FUNDOS],
  [11.7, 36.85],
  [3, 36.85],
];

const e = (
  type: Elemento["type"],
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Elemento => ({ type, kind, x, y, w, h });
const vaga = (kind: string, x: number, y: number, h = 4.5) => e("vaga", kind, x, y, 2.2, h);
const pilar = (x: number, y: number) => e("pilar", "", x, y, 0.3, 0.3);
const moto = (x: number, y: number) => e("moto", "", x, y, 1, 2);

export const ELEMENTOS: Elemento[] = [
  e("acesso", "", 25, 0, 5, 43.85),
  e("corredor", "", 0, 24.85, 25, 5),
  e("corredor", "", 8.7, 38.85, 16.3, 5),
  e("ambiente", "recepcao", 3, 5, 8.97, 8.92),
  e("ambiente", "farmacia", 11.97, 5, 13.03, 15.35),
  vaga("comum", 0.8, 0),
  vaga("presa", 0.8, 4.5),
  vaga("presa", 0.8, 9),
  vaga("presa", 0.8, 15.85),
  vaga("presa", 3, 15.85),
  vaga("presa", 5.2, 15.85),
  vaga("presa", 7.4, 15.85),
  vaga("presa", 9.6, 15.85),
  vaga("comum", 0.8, 20.35),
  vaga("comum", 0.8, 29.85),
  vaga("presa", 0.8, 34.35),
  vaga("comum", 3.3, 20.35),
  vaga("comum", 3.3, 29.85),
  vaga("presa", 3.3, 34.35),
  vaga("comum", 5.5, 20.35),
  vaga("comum", 5.5, 29.85),
  vaga("presa", 5.5, 34.35),
  vaga("comum", 7.7, 20.35),
  vaga("comum", 7.7, 29.85),
  vaga("presa", 7.7, 34.35),
  vaga("comum", 9.9, 20.35),
  vaga("comum", 9.9, 29.85),
  vaga("comum", 9.9, 34.35),
  vaga("comum", 12.1, 20.35),
  vaga("comum", 12.1, 29.85),
  vaga("comum", 12.1, 34.35),
  vaga("comum", 14.6, 20.35),
  vaga("comum", 14.6, 29.85),
  vaga("comum", 14.6, 34.35),
  vaga("comum", 16.8, 20.35),
  vaga("comum", 16.8, 29.85),
  vaga("comum", 16.8, 34.35),
  vaga("comum", 19, 20.35),
  vaga("comum", 19, 29.85),
  vaga("comum", 19, 34.35),
  vaga("comum", 21.2, 20.35),
  vaga("comum", 21.2, 29.85),
  vaga("comum", 21.2, 34.35),
  vaga("comum", 8.8, 43.85),
  vaga("comum", 11, 43.85),
  vaga("comum", 13.2, 43.85),
  vaga("comum", 15.4, 43.85),
  vaga("comum", 17.6, 43.85),
  vaga("comum", 19.8, 43.85),
  vaga("comum", 22, 43.85),
  vaga("comum", 24.2, 43.85),
  vaga("comum", 26.4, 43.85),
  moto(23.5, 22.85),
  moto(23.5, 29.85),
  moto(23.5, 36.85),
  moto(28.7, 43.85),
  pilar(14.3, 5.05),
  pilar(24.7, 5.05),
  pilar(14.3, 12.45),
  pilar(24.7, 12.45),
  pilar(14.3, 20.05),
  pilar(24.7, 20.05),
  pilar(3, 5.05),
  pilar(3, 12.45),
  pilar(3, 14.85),
  pilar(3, 24.55),
  pilar(14.3, 24.55),
  pilar(24.7, 24.55),
  pilar(3, 29.85),
  pilar(14.3, 29.85),
  pilar(24.7, 29.85),
  pilar(3, 34.2),
  pilar(14.3, 34.2),
  pilar(24.7, 34.2),
  pilar(3, 36.55),
  pilar(14.3, 38.55),
  pilar(24.7, 38.55),
  // o fundo novo em 45,35 deixaria 6,8 m de balanço depois dos pilares de 38,55: dois
  // pilares no fundo, na divisa entre duas vagas (15,4 e 24,2), comendo 15 cm de cada
  // uma no pé da vaga. Saem do eixo 14,3 / 24,7 — transição estrutural a validar.
  pilar(15.25, 45.05),
  pilar(24.05, 45.05),
  vaga("idoso", 3.4, 0, 5),
  vaga("idoso", 5.6, 0, 5),
  vaga("comum", 7.8, 0, 5),
  vaga("comum", 10, 0, 5),
  vaga("comum", 12.2, 0, 5),
  vaga("idoso", 14.4, 0, 5),
  vaga("comum", 16.6, 0, 5),
  vaga("comum", 18.8, 0, 5),
  vaga("comum", 21, 0, 5),
];

/* ---------- versões ---------- */

export type Versao =
  | "com-farmacia"
  | "trocada"
  | "esquina-falsa"
  | "esquina-alinhada"
  | "esquina-invertida"
  | "esquina-toda"
  | "esquina-meia-junto"
  | "esquina-toda-junto"
  | "portal-a"
  | "portal-b"
  | "portal-c"
  | "portal-b-meio"
  | "terreno-mais85"
  | "farmacia-200"
  | "farmacia-250"
  | "terreno-1961"
  | "vp2-1961"
  | "anexo-farmacia-250"
  | "anexo-farmacia-200"
  | "sem-corredor"
  | "sem-farmacia-800"
  | "sem-farmacia-frente";

// o vão da farmácia (x 11,97–25, y 5–20,35) vira estacionamento; a recepção fica onde está
const semFarmacia = ELEMENTOS.filter((x) => x.kind !== "farmacia");
const colunasVao = [12.1, 14.6, 16.8, 19, 21.2];

// farmácia e recepção trocam de lado, mesmas medidas: farmácia à esquerda
// (x 3–16,03, até y 20,35), recepção à direita, colada na entrada (x 16,03–25).
// A farmácia engole as 4 vagas travadas atrás da recepção antiga (y 15,85); atrás
// da recepção nova sobra um bolsão de 9,0 × 6,4 m que só cabe 2 vagas deitadas,
// entrando direto pela faixa de acesso — livres.
const trocada: Elemento[] = [
  ...ELEMENTOS.flatMap((x): Elemento[] => {
    if (x.kind === "farmacia") return [{ ...x, x: 3 }];
    if (x.kind === "recepcao") return [{ ...x, x: 3 + 13.03 }];
    if (x.type === "vaga" && x.y === 15.85 && x.x >= 3) return [];
    return [x];
  }),
  e("vaga", "comum", 20.5, 14.05, 4.5, 2.2),
  e("vaga", "comum", 20.5, 16.25, 4.5, 2.2),
];

// estudo atual com acesso de pedestres pela rua (pedido do Gustavo, 26/09): a vaga da
// quina esquerda (x 0,8) dá lugar ao totem e à faixa de pedestres junto da divisa; as duas
// vagas travadas atrás dela, que ficariam no caminho, saem; a frente da recepção e a da
// farmácia recuam 1,50 m (y 5 → 6,5) e viram galeria coberta pela academia, com a faixa
// pela frente inteira das lojas (portas no centro das vitrines, a confirmar). A recepção mantém os 80 m² indo
// até y 15,42 (antes da fileira de y 15,85); a farmácia fica com 13,03 × 13,85 m. A fileira
// da rua é refeita com 10 vagas de x 3,0 até a entrada. Os pilares de y 5,05 ficam na
// galeria, na borda da faixa.
export const FILEIRA_RUA: Elemento[] = (
  [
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
  ] as const
).map((k, i) => vaga(k, 3 + 2.2 * i, 0, 5));
const comFarmacia: Elemento[] = [
  ...ELEMENTOS.flatMap((x): Elemento[] => {
    if (x.kind === "recepcao" || x.kind === "farmacia")
      return [{ ...x, y: x.y + 1.5, h: x.kind === "farmacia" ? x.h - 1.5 : x.h }];
    if (x.type === "vaga" && x.y === 0) return [];
    if (x.type === "vaga" && x.x === 0.8 && (x.y === 4.5 || x.y === 9)) return [];
    // entrada de pedestres pelos fundos da recepção (pedido do Gustavo, 26/09): entre ela
    // e o corredor dos fundos (y 24,85) há duas fileiras; sai uma vaga de cada, alinhadas
    // (travada de x 5,2 e livre de x 5,5), e fica uma passagem de 2,20 m até a recepção
    if (x.type === "vaga" && ((x.y === 15.85 && x.x === 5.2) || (x.y === 20.35 && x.x === 5.5)))
      return [
        e(
          "pedestre",
          "",
          x.x,
          x.y === 15.85 ? 15.42 : x.y,
          x.w,
          x.y === 15.85 ? 20.35 - 15.42 : x.h,
        ),
      ];
    return [x];
  }),
  ...FILEIRA_RUA,
  e("pedestre", "", 0.15, 0, 1.5, 5),
  // a faixa corre a frente inteira das lojas, até a quina da farmácia (x 25)
  e("pedestre", "", 0.15, 5, 25 - 0.15, 1.5),
];

const recepcaoDe = (els: Elemento[]) => els.find((x) => x.kind === "recepcao")!;

/** Área de um andar da academia com a fachada em y = `frente` (o recorte dos fundos não muda). */
export const areaAndar = (frente = 5, extra = 0, fundos = FUNDOS) =>
  (24 + extra) * (fundos - frente) - 8.7 * (fundos - 36.85);
const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
/** Metros com 2 casas, arredondando 7,675 para 7,68 (toFixed dá 7,67 pelo erro de ponto flutuante). */
export const metros = (a: number) =>
  (Math.round(Math.round(a * 1000) / 10) / 100).toFixed(2).replace(".", ",");

type VersaoDef = {
  k: Versao;
  nome: string;
  nota: string;
  elementos: Elemento[];
  /** complemento do título */
  sufixo?: string;
  esquinaFalsa?: boolean;
  /** y da fachada dos andares da academia; 5 = no recuo frontal, como no estudo */
  frente?: number;
  /** y dos fundos dos andares, quando recuam para segurar a área (padrão FUNDOS, 45,35) */
  fundos?: number;
  /** metros de terreno a mais do lado direito (simulação); fora do seletor do estudo */
  extra?: number;
  /** o terreno a mais com a medida da matrícula (fundo e área próprios) */
  anexo?: Anexo;
  /** quanto os andares alargam com o terreno; sem ele, alargam o `extra` inteiro */
  extraAndar?: number;
  /** totem fora da esquina falsa: na quina esquerda, junto da faixa de pedestres */
  totem?: "esquerda";
  /** como o pedestre chega, para a caixa de medidas */
  pedestres?: string;
  /** portal da entrada de carros (sugestões de 26/09); fora do seletor do estudo */
  portal?: "a" | "b" | "c";
  /** x da face esquerda do totem, quando sai do lugar padrão */
  totemX?: number;
  /** farmácia com vidro só na fachada da rua: as laterais são parede (com letreiro) */
  farmaciaSoFrente?: boolean;
};

export const VERSOES: VersaoDef[] = [
  {
    k: "com-farmacia",
    nome: "Com farmácia",
    nota: "estudo atual",
    elementos: comFarmacia,
    // academia recuada junto com as lojas (pedido do Gustavo, 26/09): a fachada vai a
    // y 6,5, no alinhamento da recepção e da farmácia; a galeria vira calçada descoberta
    frente: 6.5,
    totem: "esquerda",
    pedestres:
      "pela rua: faixa zebrada de 1,50 m junto da divisa esquerda, ao lado do totem, e pela calçada de 1,50 m na frente da recepção e da farmácia, de ponta a ponta · pelos fundos: passagem de 2,20 m do corredor até os fundos da recepção, no lugar de 2 vagas",
  },
  {
    k: "trocada",
    nome: "Farmácia ↔ recepção",
    sufixo: " · farmácia ↔ recepção",
    nota: "farmácia à esquerda, recepção junto da entrada",
    elementos: trocada,
  },
  {
    // pedido de uma rede de farmácia (25/09): só entra com «esquina falsa» — a farmácia
    // avança até a frente e o que está ao lado recua, deixando a lateral dela exposta
    // para a rua como se fosse esquina. Parte da troca: farmácia à esquerda até o
    // recuo frontal; a recepção recua 6,43 m (y 11,43–20,35, fundos alinhados com a
    // farmácia). A fileira de vagas da rua segue inteira, alinhada com a frente da
    // farmácia, e o pátio na frente da recepção fica livre, sem vagas (pedido do Gustavo, 25/09).
    // A lateral da farmácia fica à vista nesses 6,43 m: parede cega com letreiro.
    k: "esquina-falsa",
    nome: "Esquina falsa",
    sufixo: " · esquina falsa",
    nota: "farmácia à frente, recepção recuada 6,4 m; lateral da farmácia vira fachada",
    elementos: [
      ...trocada
        .filter((x) => !(x.type === "vaga" && x.w > x.h))
        .map((x) => (x.kind === "recepcao" ? { ...x, y: 20.35 - x.h } : x)),
    ],
    esquinaFalsa: true,
  },
  {
    k: "sem-corredor",
    nome: "Sem farmácia · corredor novo",
    sufixo: " · sem farmácia",
    // duas fileiras de 5 com um corredor de 6,35 m entre elas, saindo da entrada
    // lateral: todas livres. Os dois pilares do meio do vão (y 12,45) cairiam no
    // corredor e descem para y 9,2, no vão entre as vagas — vão estrutural a validar.
    nota: "10 vagas novas, todas livres; 2 pilares mudam de lugar",
    elementos: [
      ...semFarmacia.map((x) =>
        x.type === "pilar" && x.y === 12.45 && (x.x === 14.3 || x.x === 24.7)
          ? { ...x, y: 9.2 }
          : x,
      ),
      e("corredor", "", 11.97, 9.5, 13.03, 6.35),
      ...colunasVao.flatMap((x) => [vaga("comum", x, 5), vaga("comum", x, 15.85)]),
    ],
  },
];

// esquina falsa com a academia recuada: a farmácia vira volume de um andar só, na
// frente do prédio, como na referência da rede (25/09). Planta do térreo igual à da
// esquina falsa; só a fachada dos dois andares da academia (e da cobertura) recua.
{
  const base = VERSOES.find((v) => v.k === "esquina-falsa")!;
  const i = VERSOES.indexOf(base);
  const far = ELEMENTOS.find((x) => x.kind === "farmacia")!;
  const rec = base.elementos.find((x) => x.kind === "recepcao")!;
  const recuada = (k: Versao, nome: string, recuo: number): VersaoDef => ({
    ...base,
    k,
    nome: `Esquina falsa · ${nome}`,
    sufixo: ` · esquina falsa, academia recuada ${metros(recuo)} m`,
    nota: `fachada da academia ${metros(recuo)} m para trás; cada andar fica com ${m2(areaAndar(5 + recuo))}`,
    frente: 5 + recuo,
  });
  VERSOES.splice(
    i + 1,
    0,
    // fachada da academia no alinhamento da recepção (pedido do Gustavo, 25/09): a
    // recepção fica toda debaixo da academia e só a farmácia avança, 6,43 m
    recuada("esquina-alinhada", "academia alinhada à recepção", rec.y - 5),
    recuada("esquina-toda", "academia recua a farmácia toda", far.h),
  );

  // a meia esquina com farmácia e recepção de volta aos lados do estudo (pedido do
  // Gustavo, 26/09): farmácia à direita, junto da entrada (x 11,97–25), avançando até
  // o recuo frontal; recepção à esquerda (x 3–11,97) recuada os mesmos 6,43 m, fundos
  // em 20,35, com a academia alinhada a ela. A lateral exposta da farmácia passa a ser
  // a esquerda. A recepção come as 5 vagas travadas de y 15,85 atrás dela; o pátio da
  // frente fica livre, como na esquina falsa.
  const alinhada = VERSOES.find((v) => v.k === "esquina-alinhada")!;
  const recInv = ELEMENTOS.find((x) => x.kind === "recepcao")!;
  VERSOES.splice(VERSOES.indexOf(alinhada) + 1, 0, {
    ...alinhada,
    k: "esquina-invertida",
    nome: "Esquina falsa · farmácia junto da entrada",
    pedestres:
      "pela rua: faixa zebrada de 1,50 m junto da divisa esquerda, com um ramo até a porta da recepção e outro pela frente recuada inteira da farmácia · pelos fundos: passagem de 2,20 m do corredor até a recepção",
    sufixo: ` · esquina falsa, farmácia junto da entrada, academia recuada ${metros(rec.y - 5)} m`,
    nota: `farmácia à direita, recepção à esquerda recuada ${metros(rec.y - 5)} m; cada andar fica com ${m2(areaAndar(alinhada.frente))}`,
    // fileira da rua refeita (pedido do Gustavo, 26/09): o totem fica na quina esquerda,
    // no lugar da vaga de x 0,8, e dali até a entrada (x 25) cabem 10 vagas de 2,20 m
    // a partir de x 3,0 — a mesma conta de antes (10 na rua), agora em sequência.
    elementos: [
      ...ELEMENTOS.flatMap((x): Elemento[] => {
        if (x.kind === "recepcao") return [{ ...x, y: 20.35 - recInv.h }];
        // acesso de pedestres pela rua (pedido do Gustavo, 26/09): a frente da farmácia
        // recua 1,50 m (y 5 → 6,5) e abre uma calçada na frente dela, atrás da fileira de
        // vagas da rua, ligada ao pátio da recepção e à faixa junto da divisa; 15,35 →
        // 13,85 m de fundo, 200 → 180 m²
        if (x.kind === "farmacia") return [{ ...x, y: x.y + 1.5, h: x.h - 1.5 }];
        if (x.type === "vaga" && x.y === 15.85 && x.x >= 3) return [];
        if (x.type === "vaga" && x.y === 0) return [];
        // passagem de pedestre do estacionamento dos fundos até a recepção (pedidos do
        // Gustavo, 26/09): entre os pilares de x 3,0 e 14,3 cabem 5 vagas de 2,20; o vão
        // ocupa o encaixe de x 5,5, 0,89 m fora do centro da recepção (x 7,485) — no centro
        // exato sobrariam 0,89 e 1,31 m perdidos e sairia mais uma vaga. 1 vaga a menos.
        if (x.type === "vaga" && x.y === 20.35 && x.x === 5.5)
          return [e("pedestre", "", x.x, x.y, x.w, x.h)];
        // entrada de pedestre pela frente (pedido do Gustavo, 26/09): as duas vagas
        // travadas junto da divisa (y 4,5 e 9), que o totem já bloqueava, saem
        if (x.type === "vaga" && x.x === 0.8 && (x.y === 4.5 || x.y === 9)) return [];
        // só vagas de carro (pedido do Gustavo, 26/09): as 4 de moto ficavam nas sobras
        // de 1,0–1,4 m no fim das fileiras, onde carro (2,20) não cabe
        if (x.type === "moto") return [];
        return [x];
      }),
      // faixa de pedestre da frente, em L: da calçada, junto da divisa (x 0,15–1,65, ao
      // lado do totem), até y 9; vira no pátio e chega à porta da recepção, no centro dela
      e("pedestre", "", 0.15, 0, 1.5, 9),
      e("pedestre", "", 1.65, 7.5, recInv.x + recInv.w / 2 - 0.75 - 1.65, 1.5),
      e("pedestre", "", recInv.x + recInv.w / 2 - 0.75, 7.5, 1.5, 20.35 - recInv.h - 7.5),
      // faixa zebrada também até a farmácia (pedidos do Gustavo, 26/09): sai da faixa da
      // divisa em y 5–6,5, atravessa o pátio e segue pela frente recuada inteira da
      // farmácia, até a quina junto da entrada de carros (x 25)
      e("pedestre", "", 1.65, 5, far.x + far.w - 1.65, 1.5),
      ...(
        [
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
        ] as const
      ).map((k, i) => vaga(k, 3 + 2.2 * i, 0, 5)),
    ],
  });

  // recepção e academia recuam juntas (pedido do Gustavo, 25/09: «eu falei pra recuar
  // até metade da farmácia»). A recepção segue alinhada à fachada da academia.
  const meio = 5 + far.h / 2; // y 12,675
  const junto = (k: Versao, nome: string, recuo: number, elementos: Elemento[]): VersaoDef => ({
    ...recuada(k, nome, recuo),
    sufixo: ` · esquina falsa, recepção e academia recuadas ${metros(recuo)} m`,
    nota: `recepção e academia ${metros(recuo)} m para trás; andar com ${m2(areaAndar(5 + recuo))}, recepção com ${m2(recepcaoDe(elementos).w * recepcaoDe(elementos).h)}`,
    elementos,
  });
  VERSOES.splice(
    VERSOES.findIndex((v) => v.k === "esquina-toda") + 1,
    0,
    // meia farmácia (7,675 m): a recepção vai para y 12,675 com os fundos em 20,35,
    // onde começa a fileira de vagas — fica com 7,675 m de fundo (69 m² em vez de 80).
    // O pilar (24,7; 12,45) cairia 22 cm na frente da fachada e desce para 12,7.
    junto(
      "esquina-meia-junto",
      "recepção e academia recuam meia farmácia",
      far.h / 2,
      base.elementos.map((x) =>
        x.kind === "recepcao"
          ? { ...x, y: meio, h: 20.35 - meio }
          : x.type === "pilar" && x.x === 24.7 && x.y === 12.45
            ? { ...x, y: 12.7 }
            : x,
      ),
    ),
    // a farmácia toda (15,35 m): a recepção tem de ficar debaixo da academia (y ≥ 20,35)
    // para a escada e os elevadores subirem; o único lugar sem fechar o corredor de
    // 24,85 é a fileira de vagas atrás dela — 4,5 m de fundo, 40 m², e 4 vagas a menos.
    // O pátio da frente (15,35 m de fundo) vira estacionamento como na versão sem
    // farmácia: corredor de 6,35 m saindo da entrada e duas fileiras de 4, todas livres.
    // Pilares de 24,7 em y 5,05 e 12,45 somem (nada em cima); o de 20,05 vai para 20,4.
    junto("esquina-toda-junto", "recepção e academia recuam a farmácia toda", far.h, [
      ...base.elementos
        .filter((x) => !(x.type === "vaga" && x.y === 20.35 && x.x + x.w > 16.03 && x.x < 25))
        .filter((x) => !(x.type === "pilar" && x.x === 24.7 && (x.y === 5.05 || x.y === 12.45)))
        .map((x) =>
          x.kind === "recepcao"
            ? { ...x, y: 20.35, h: 4.5 }
            : x.type === "pilar" && x.x === 24.7 && x.y === 20.05
              ? { ...x, y: 20.4 }
              : x,
        ),
      e("corredor", "", 16.03, 9.5, 8.97, 6.35),
      ...[16.2, 18.4, 20.6, 22.8].flatMap((x) => [vaga("comum", x, 5), vaga("comum", x, 15.85)]),
    ]),
  );
}

// portal da entrada de carros (pedido do Gustavo, 26/09): três sugestões sobre a meia
// esquina invertida — sinalizam o estacionamento da academia e que as vagas da farmácia
// são as da frente. Página própria (/projetos/vilaprudenteportal), fora do seletor.
{
  const inv = VERSOES.find((v) => v.k === "esquina-invertida")!;
  const portal = (k: Versao, p: "a" | "b" | "c", nome: string, nota: string): VersaoDef => ({
    ...inv,
    k,
    nome: `Portal ${p.toUpperCase()} · ${nome}`,
    sufixo: ` · portal ${p.toUpperCase()}, ${nome}`,
    nota,
    portal: p,
  });
  VERSOES.push(
    portal(
      "portal-a",
      "a",
      "pórtico",
      "dois pilares e travessa com «Academia · estacionamento»; placa da farmácia pendurada do lado das vagas da frente",
    ),
    portal(
      "portal-b",
      "b",
      "bandeira",
      "poste só do lado da divisa, braço sobre a pista com duas placas: academia em cima, farmácia embaixo",
    ),
    portal(
      "portal-c",
      "c",
      "pórtico dividido",
      "travessa meio farmácia (← na frente), meio academia; «ACADEMIA» e seta pintados no piso da entrada",
    ),
  );
}

{
  // portal B com a faixa de pedestres no meio (pedido do Gustavo, 26/09): a faixa da
  // divisa esquerda sai e a travessia passa entre as vagas, perto da junção
  // recepção/farmácia (x 11,97). Da divisa à entrada (x 25) são 25 m: 10 vagas (22,0) +
  // faixa (1,5) + totem (0,4) deixam 1,1 m. Colado na divisa o totem grudava no vizinho;
  // a sobra de 85 cm junto da entrada passou para o lado dele (pedido do Gustavo, 26/09):
  // totem em x 1,00–1,40 (1,0 m da divisa, antes 1,70), 5 vagas de 1,50 a 12,50, faixa
  // de 12,50 a 14,00 (centro 1,28 m à direita da junção, na frente da farmácia), 5 vagas
  // até 25,00, encostadas na entrada. Dentro, a faixa encontra a calçada da frente da
  // farmácia (y 5–6,5), que se estende à esquerda até o ramo da porta da recepção; a
  // porta da farmácia fica no centro da fachada (x ≈ 18,5).
  const b = VERSOES.find((v) => v.k === "portal-b")!;
  const recB = recepcaoDe(b.elementos);
  const xPortaRec = recB.x + recB.w / 2 - 0.75;
  const tipos = b.elementos.filter((x) => x.type === "vaga" && x.y === 0).map((x) => x.kind);
  VERSOES.push({
    ...b,
    k: "portal-b-meio",
    // vidro da farmácia só na fachada da rua (pedido do Gustavo, 03/10): a lateral direita,
    // que dava vidro até a metade, vira parede. Vale também para o terreno +8,5 m e as
    // farmácias de 200/250 m² (/projetos/vilaprudente2), que herdam desta versão.
    farmaciaSoFrente: true,
    nome: "Portal B · faixa no meio",
    sufixo: " · portal B, faixa de pedestres no meio das vagas",
    nota: "travessia entre as vagas, junto da junção recepção/farmácia; totem a 1,0 m da divisa; 10 vagas mantidas",
    pedestres: `pela rua: faixa zebrada de 1,50 m no meio da fileira de vagas, junto da junção recepção/farmácia (1,50 × 5,00 m), até a calçada da frente da farmácia (1,50 × ${metros(25 - xPortaRec)} m); dali, à esquerda até a porta da recepção (1,50 × ${metros(recB.y - 6.5)} m) e à direita até a porta da farmácia, no centro da fachada · pelos fundos: passagem de 2,20 m do corredor até a recepção`,
    totemX: 1.0,
    elementos: [
      ...b.elementos.filter(
        (x) => !(x.type === "vaga" && x.y === 0) && !(x.type === "pedestre" && x.y < 10),
      ),
      e("pedestre", "", 12.5, 0, 1.5, 5),
      e("pedestre", "", xPortaRec, 5, 25 - xPortaRec, 1.5),
      e("pedestre", "", xPortaRec, 6.5, 1.5, recB.y - 6.5),
      ...tipos.map((k, i) => vaga(k, i < 5 ? 1.5 + 2.2 * i : 14.0 + 2.2 * (i - 5), 0, 5)),
    ],
  });
}

// terreno com 8,5 m a mais de frente (38,50 m), para mais vagas (pedido do Gustavo, 29/09):
// a versão publicada inteira (portal B, faixa no meio, totem), com o prédio igual — os
// andares NÃO alargam. A faixa nova (x 30–38,5) vira uma fileira de vagas de 5,00 m ao
// longo da pista de entrada (x 25–30), de y 5 até 43,85, onde começa a fileira dos fundos:
// 17 vagas; e 3 vagas a mais na frente, direto da rua (x 30,2–36,8). Sobram 3,50 m junto da
// divisa nova, que cobrem o recuo lateral de 3 m.
{
  const b = VERSOES.find((v) => v.k === "portal-b-meio")!;
  const lado: Elemento[] = [];
  for (let y = 5; y + 2.2 <= 43.85; y += 2.2) lado.push(e("vaga", "comum", 30, y, 5, 2.2));
  const elementos = [
    ...b.elementos,
    ...lado,
    ...[30.2, 32.4, 34.6].map((x) => vaga("comum", x, 0, 5)),
  ];
  // conta direto: contarVagas é declarada mais abaixo e ainda não existe aqui
  const nVagas = (els: Elemento[]) => els.filter((x) => x.type === "vaga").length;
  const n0 = nVagas(b.elementos),
    n1 = nVagas(elementos);
  VERSOES.push({
    ...b,
    k: "terreno-mais85",
    nome: "Terreno +8,5 m · mais vagas",
    sufixo: " · terreno +8,5 m, mais vagas",
    nota: `testada de 38,50 m; prédio igual; ${n1 - n0} vagas a mais (${n0} → ${n1})`,
    extra: 8.5,
    extraAndar: 0,
    elementos,
  });
}

// farmácia de 200 ou 250 m² no terreno de +8,5 m (pedido do Gustavo, 29/09): os 3,50 m
// que sobravam junto da divisa nova eram espaço perdido. A farmácia só cresce para a
// direita (atrás dela está a fileira de vagas; na frente, as vagas da rua), então a pista
// de entrada anda Δ para a direita, com o portal, e a fileira lateral de vagas vai junto.
// Corredores continuam com 5 m. A farmácia fica com a mesma frente (y 6,5):
// - 200 m²: 14,44 × 13,85 m, Δ = 1,41; sobram 2,09 m junto da divisa;
// - 250 m²: a pista anda os 3,50 m inteiros (16,53 m de largura) e a farmácia aprofunda
//   para 15,12 m (fundos em y 21,62), o que tira as 6 vagas atrás dela (a de x 9,90
//   invadiria 13 cm).
// A faixa que a pista liberou (x 25 a 25 + Δ) recebe vagas nas fileiras onde couber 2,20 m;
// a fileira dos fundos (y 43,85) segue até o fim da pista nova.
{
  const b = VERSOES.find((v) => v.k === "terreno-mais85")!;
  const FAR_Y = 6.5,
    FAR_X = 11.97,
    DIVISA = 38.5;
  const maior = (k: Versao, area: number, delta: number): VersaoDef => {
    const w = 13.03 + delta,
      h = Math.max(13.85, area / w),
      funda = h > 13.85 + 0.01,
      fim = 25 + delta; // começo da pista nova
    const els: Elemento[] = b.elementos.flatMap((x): Elemento[] => {
      if (x.kind === "farmacia") return [{ ...x, x: FAR_X, y: FAR_Y, w, h }];
      if (x.type === "acesso") return [{ ...x, x: fim }];
      // o que está à direita da pista (fileira lateral, vagas da frente depois do portal) anda Δ
      if (x.x >= 29.9) return x.x + delta + x.w <= DIVISA + 0.01 ? [{ ...x, x: x.x + delta }] : [];
      // corredores e a calçada da frente das lojas vão até a pista nova
      if ((x.type === "corredor" || x.type === "pedestre") && Math.abs(x.x + x.w - 25) < 0.01)
        return [{ ...x, w: x.w + delta }];
      // farmácia funda: as vagas atrás dela ficariam curtas demais
      if (funda && x.type === "vaga" && x.y === 20.35 && x.x + x.w > FAR_X + 0.01) return [];
      return [x];
    });
    const novas: Elemento[] = [];
    const encher = (y: number, x0: number, x1: number, fundo: number) => {
      for (let x = x0; x + 2.2 <= x1 + 0.001; x += 2.2) novas.push(vaga("comum", x, y, fundo));
    };
    encher(0, 25, fim, 5); // frente, diante da farmácia
    encher(29.85, 25, fim, 4.5);
    encher(34.35, 25, fim, 4.5);
    if (!funda) encher(20.35, 25, fim, 4.5);
    encher(43.85, 28.6, fim + 5, 4.5); // fundos, até o fim da pista
    const elementos = [...els, ...novas];
    const nVagas = (e: Elemento[]) => e.filter((x) => x.type === "vaga").length;
    const n0 = nVagas(b.elementos),
      n1 = nVagas(elementos);
    return {
      ...b,
      k,
      nome: `Farmácia ${area} m² · terreno +8,5 m`,
      sufixo: ` · terreno +8,5 m, farmácia ${area} m²`,
      nota: `farmácia ${metros(w)} × ${metros(h)} m; entrada ${metros(delta)} m para a direita; vagas ${n0} → ${n1}`,
      elementos,
    };
  };
  // na de 250 m² a academia alarga 1,50 m e fica rente à lateral direita da farmácia
  // (x 28,50), sobre a borda da pista nova (pedido do Gustavo, 29/09): 740 → 791 m² por andar
  const f250 = maior("farmacia-250", 250, 3.5);
  // vagas de moto (1,00 × 2,00 m) nos dois espaços que sobravam na de 250 m² (pedido do
  // Gustavo, 29/09): a faixa de 3,23 m atrás da farmácia (fundos em y 21,62), com as motos
  // de frente para o corredor de y 24,85 e desviando dos pilares; e o canto dos fundos à
  // direita (x 33,5–38,5, depois da última vaga lateral), em duas fileiras com 1,95 m entre elas
  const pilares = f250.elementos.filter((x) => x.type === "pilar");
  const livre = (x: number, y: number) =>
    !pilares.some((p) => x < p.x + p.w && x + 1 > p.x && y < p.y + p.h && y + 2.3 > p.y); // +30 cm: pilar na boca da vaga também tranca
  const motos: Elemento[] = [];
  for (let x = 12.0; x + 1 <= 28.5; x += 1) if (livre(x, 22.55)) motos.push(moto(x, 22.55));
  // no canto, a moto da ponta da primeira fileira (x 33,50) sai: ela fechava a entrada da
  // pista para o espaço entre as fileiras de motos (pedido do Gustavo, 29/09)
  for (let x = 33.5; x + 1 <= 38.5; x += 1) {
    if (x > 33.6) motos.push(moto(x, 42.4));
    motos.push(moto(x, 46.35));
  }
  VERSOES.push(maior("farmacia-200", 200, 200 / 13.85 - 13.03), {
    ...f250,
    extraAndar: 1.5,
    nota: `farmácia 16,53 × 15,12 m; entrada 3,50 m para a direita; academia rente à lateral da farmácia; ${motos.length} vagas de moto`,
    elementos: [...f250.elementos, ...motos],
  });
}

// o Vila Prudente (portal B, faixa no meio) com o terreno da Rua Ibitirama, 1.961 somado à
// direita, na medida da matrícula: 10,00 m de frente e ~45,1 m de fundo, 450,78 m² (pedido
// do Gustavo, 30/09 — o +8,5 m do Vila Prudente 2 somava 8,5 × 48,35 = 411 m²). O prédio fica
// igual. Com 10 m a pista de entrada anda para o meio da faixa nova (x 30–35) e ganha vagas
// dos dois lados: a antiga pista (x 25–30) vira fileira, cortada pelos corredores, que vão até
// a pista nova; do outro lado, de 35 até a divisa (40), outra fileira até o fundo do anexo.
// Na frente, 2 vagas de cada lado do portal, direto da rua.
{
  const b = VERSOES.find((v) => v.k === "portal-b-meio")!;
  const PISTA = 30,
    FIM = PISTA + 5,
    DIVISA = 40,
    fundo = Math.min(ANEXO_1961.fundoEsquerda, ANEXO_1961.fundoDireita);
  const deitada = (x: number, y: number) => e("vaga", "comum", x, y, 5, 2.2);
  const fileira = (x: number, y0: number, y1: number) => {
    const r: Elemento[] = [];
    for (let y = y0; y + 2.2 <= y1 + 0.001; y += 2.2) r.push(deitada(x, y));
    return r;
  };
  const elementos: Elemento[] = [
    ...b.elementos.flatMap((x): Elemento[] => {
      if (x.type === "acesso") return [{ ...x, x: PISTA, h: fundo }];
      if (x.type === "corredor" && Math.abs(x.x + x.w - 25) < 0.01)
        return [{ ...x, w: x.w + PISTA - 25 }];
      return [x];
    }),
    // antiga pista: entre a calçada das lojas e o corredor, e entre os dois corredores
    ...fileira(25, 5, 24.85),
    ...fileira(25, 29.85, 38.85),
    // lado da divisa nova, do recuo frontal até o fundo do anexo
    ...fileira(FIM, 5, fundo),
    // frente, direto da rua
    ...[25.3, 27.5, FIM + 0.3, FIM + 2.5].map((x) => vaga("comum", x, 0, 5)),
  ];
  const nVagas = (els: Elemento[]) => els.filter((x) => x.type === "vaga").length;
  VERSOES.push({
    ...b,
    k: "terreno-1961",
    nome: "Terreno + Ibitirama 1.961",
    sufixo: " · terreno + Ibitirama 1.961",
    nota: `testada de ${metros(DIVISA)} m; anexo de ${metros(ANEXO_1961.area)} m² da matrícula; prédio igual; entrada ${metros(PISTA - 25)} m para a direita; vagas ${nVagas(b.elementos)} → ${nVagas(elementos)}`,
    extra: DIVISA - 30,
    extraAndar: 0,
    anexo: ANEXO_1961,
    elementos,
  });
}

// farmácia de 250 m² no terreno com o anexo (pedido do Gustavo, 30/09): «tire 20m2 de
// recepção» do lado da farmácia e a farmácia cresce para onde perder menos vagas da
// academia. Pela lateral direita ela comeria 7 vagas da fileira da antiga pista e passaria
// da borda do prédio (x 27); pelo fundo, como no VP2, come a fileira atrás dela. Fica pelo
// fundo: frente igual (y 6,5), fundos em y 22,85, deixando 2,00 m até o corredor (y 24,85)
// para motos; largura 250 / 16,35 = 15,29 m, então a junção vai de x 11,97 para 9,71 e a
// recepção fica com 6,71 × 8,92 m (60 m²). A vaga de x 7,7 atrás da recepção invadiria a
// farmácia em 19 cm: a passagem de pedestres dos fundos vai de 2,20 para 2,00 m (x 5,5–7,5)
// e a vaga fica em 7,5–9,7. Porta da farmácia no centro da fachada nova, x ≈ 17,36
// (Gustavo, 30/09); a calçada da frente e o ramo até a porta da recepção seguem o centro dela.
{
  const b = VERSOES.find((v) => v.k === "terreno-1961")!;
  const FUNDO_FAR = 22.85,
    FAR_H = FUNDO_FAR - 6.5,
    FAR_W = 250 / FAR_H,
    JUNCAO = 25 - FAR_W,
    rec0 = recepcaoDe(b.elementos),
    rec = { ...rec0, w: JUNCAO - rec0.x },
    xPortaRec = rec.x + rec.w / 2 - 0.75,
    PASSAGEM = 2.0;
  const pilares = b.elementos.filter((x) => x.type === "pilar");
  // +30 cm: pilar na boca da vaga também tranca (a mesma regra do VP2)
  const livre = (x: number, y: number) =>
    !pilares.some((p) => x < p.x + p.w && x + 1 > p.x && y < p.y + p.h && y + 2.3 > p.y);
  const motos: Elemento[] = [];
  for (let x = Math.ceil(JUNCAO * 10) / 10; x + 1 <= 25 + 0.001; ) {
    if (livre(x, FUNDO_FAR)) {
      motos.push(moto(x, FUNDO_FAR));
      x += 1;
    } else x = Math.round((x + 0.1) * 10) / 10;
  }
  const elementos: Elemento[] = [
    ...b.elementos.flatMap((x): Elemento[] => {
      if (x.kind === "recepcao") return [rec];
      if (x.kind === "farmacia") return [{ ...x, x: JUNCAO, w: FAR_W, h: FAR_H }];
      // calçada da frente e ramo até a porta da recepção, refeitos pelo centro novo
      if (x.type === "pedestre" && x.y === 5) return [{ ...x, x: xPortaRec, w: 25 - xPortaRec }];
      if (x.type === "pedestre" && x.y === 6.5) return [{ ...x, x: xPortaRec }];
      if (x.type === "pedestre" && x.y === 20.35) return [{ ...x, w: PASSAGEM }];
      if (x.type === "vaga" && x.y === 20.35 && x.x === 7.7) return [{ ...x, x: 5.5 + PASSAGEM }];
      if (x.type === "vaga" && x.y === 20.35 && x.x + x.w > JUNCAO) return [];
      return [x];
    }),
    ...motos,
  ];
  // conta direto: contarVagas usa constantes declaradas mais abaixo, que ainda não existem aqui
  const daAcademia = (els: Elemento[]) =>
    els.filter((x) => x.type === "vaga" && x.kind !== "presa" && !(x.y === 0 && x.x < 30)).length;
  const n0 = { academia: daAcademia(b.elementos) },
    n1 = { academia: daAcademia(elementos) };
  VERSOES.push({
    ...b,
    k: "anexo-farmacia-250",
    nome: "Terreno + Ibitirama 1.961 · farmácia 250 m²",
    sufixo: " · terreno + Ibitirama 1.961, farmácia 250 m²",
    nota: `farmácia ${metros(FAR_W)} × ${metros(FAR_H)} m, pelo fundo; recepção ${metros(rec.w)} × ${metros(rec.h)} m; vagas da academia ${n0.academia} → ${n1.academia}; ${motos.length} vagas de moto`,
    pedestres: `pela rua: faixa zebrada de 1,50 m no meio da fileira de vagas (1,50 × 5,00 m), até a calçada da frente da farmácia (1,50 × ${metros(25 - xPortaRec)} m); dali, à esquerda até a porta da recepção (1,50 × ${metros(rec.y - 6.5)} m) e à direita até a porta da farmácia, no centro da fachada nova (x ≈ ${metros(JUNCAO + FAR_W / 2)}) · pelos fundos: passagem de ${metros(PASSAGEM)} m do corredor até a recepção`,
    elementos,
  });
}

// o Vila Prudente com o anexo 1.961 e a farmácia com +20 m² (pedidos do Gustavo, 05/10): ela
// cresce para a direita, olhando da rua, só até onde ainda cabe carro ao lado dela, e o resto
// sai da recepção («tire da recepção da academia»). Da quina da farmácia à divisa (x 40) são
// precisos 14,00 m: fileira de 4,50 + pista de 5,00 + fileira de 4,50. Então a farmácia vai
// até x 26,00 (+1,00 m × 13,85 = 13,85 m²), a pista anda de x 30 para 30,50 e as duas
// fileiras ao lado dela passam de 5,00 para 4,50 m de fundo, com as mesmas vagas. O que
// falta sai do lado da recepção, com a farmácia inteira avançando 0,44 m para a esquerda,
// frente junto («você esqueceu de fazer a parte frontal acompanhar»): retângulo de
// 14,47 × 13,85 m, x 11,53–26,00, e a recepção fica com 8,53 × 8,92 m (76 m²). Porta da
// farmácia no centro da fachada da rua (Gustavo, 05/10), x ≈ 18,76; a porta da recepção acompanha o
// centro dela, e a calçada da frente vai até a quina nova.
{
  const b = VERSOES.find((v) => v.k === "terreno-1961")!;
  const DIVISA = 40,
    FILA = 4.5,
    PISTA = DIVISA - FILA - 5,
    far0 = b.elementos.find((x) => x.kind === "farmacia")!,
    BORDA = PISTA - FILA,
    FAR_W = (far0.w * far0.h + 20) / far0.h,
    FAR_X = BORDA - FAR_W,
    rec0 = recepcaoDe(b.elementos),
    rec = { ...rec0, w: FAR_X - rec0.x },
    xPortaRec = rec.x + rec.w / 2 - 0.75;
  // fileira da rua, até a pista: 6 vagas | faixa de pedestre | 6 vagas (pedido do Gustavo,
  // 05/10: «nao ficaria melhor deixar 6/6 vagas?»). Antes eram 5 | faixa | 7. Do totem
  // (x 1,50) à pista (30,50) são 29,00 m; 12 vagas + faixa usam 27,90 e sobra 1,10 m junto
  // da pista. A faixa vai para x 14,70–16,20, na frente da farmácia, mais perto da porta.
  const daRua = b.elementos
    .filter((x) => x.type === "vaga" && x.y === 0 && x.x < 30)
    .sort((a, z) => a.x - z.x);
  const RUA_X0 = 1.5,
    FAIXA_X = RUA_X0 + 6 * 2.2;
  const xDaRua = (i: number) => (i < 6 ? RUA_X0 + 2.2 * i : FAIXA_X + 1.5 + 2.2 * (i - 6));
  const elementos: Elemento[] = b.elementos.flatMap((x): Elemento[] => {
    if (x.type === "vaga" && x.y === 0 && x.x < 30) return [{ ...x, x: xDaRua(daRua.indexOf(x)) }];
    if (x.type === "pedestre" && x.y === 0) return [{ ...x, x: FAIXA_X }];
    if (x.kind === "farmacia") return [{ ...x, x: FAR_X, w: FAR_W }];
    if (x.kind === "recepcao") return [rec];
    if (x.type === "acesso") return [{ ...x, x: PISTA }];
    // corredores até a pista nova
    if (x.type === "corredor" && Math.abs(x.x + x.w - 30) < 0.01) return [{ ...x, w: PISTA - x.x }];
    // calçada da frente, da porta da recepção até a quina nova, e o ramo até a porta
    if (x.type === "pedestre" && x.y === 5) return [{ ...x, x: xPortaRec, w: BORDA - xPortaRec }];
    if (x.type === "pedestre" && x.y === 6.5 && x.w === 1.5) return [{ ...x, x: xPortaRec }];
    // fileiras deitadas dos dois lados da pista, com 4,50 m de fundo
    if (x.type === "vaga" && x.w === 5 && x.x === 25) return [{ ...x, x: PISTA - FILA, w: FILA }];
    if (x.type === "vaga" && x.w === 5 && x.x === 35) return [{ ...x, x: PISTA + 5, w: FILA }];
    // frente, depois do portal: 2 vagas entre a pista e a divisa
    if (x.type === "vaga" && x.y === 0 && x.x > 35) return [{ ...x, x: x.x + PISTA - 30 - 0.25 }];
    return [x];
  });
  const nVagas = (els: Elemento[]) => els.filter((x) => x.type === "vaga").length;
  VERSOES.push({
    ...b,
    k: "anexo-farmacia-200",
    nome: "Terreno + Ibitirama 1.961 · farmácia +20 m²",
    sufixo: " · terreno + Ibitirama 1.961, farmácia +20 m²",
    nota: `farmácia ${metros(FAR_W)} × ${metros(far0.h)} m (${metros(BORDA - far0.x - far0.w)} m à direita, ${metros(far0.x - FAR_X)} m à esquerda); recepção ${metros(rec.w)} × ${metros(rec.h)} m (${m2(rec.w * rec.h)}); entrada ${metros(PISTA - 30)} m para a direita; vagas ${nVagas(b.elementos)} → ${nVagas(elementos)}`,
    pedestres: `pela rua: faixa zebrada de 1,50 m no meio da fileira de vagas (1,50 × 5,00 m), até a calçada da frente das lojas (1,50 × ${metros(BORDA - xPortaRec)} m); dali, à esquerda até a porta da recepção, no centro dela, e à direita até a porta da farmácia, no centro da fachada (x ≈ ${metros(FAR_X + FAR_W / 2)}) · pelos fundos: passagem de 2,20 m do corredor até a recepção`,
    elementos,
  });
}

// Vila Prudente sem farmácia (pedido do Gustavo, 26/11): sai a farmácia do portal B com a
// faixa no meio, e a fachada da academia vem para a frente até cada andar dar 800 m²:
// 24 × (45,35 − y) − 8,70 × 8,50 = 800 → y = 8,935 (era 11,43, 740 m²).
// - Recepção na linha da academia (2º pedido, 26/11), com os mesmos 80 m² (8,97 × 8,92 m):
//   y 8,935–17,855. Atrás dela sobram 2,50 m até a fileira de y 20,35; a passagem de pedestre
//   dos fundos (x 5,50) se estende até a parede dos fundos da recepção.
// - Entrada/saída de carros com 5,50 m (2º pedido, 26/11): a pista vai de x 24,50 a 30,00
//   (divisa). Os pilares do eixo x 24,7 cairiam dentro dela e passam para x 24,2 (face em
//   24,50, a validar com o estrutural); os corredores param em 24,50. Na frente, a fileira da
//   rua anda 0,50 m para a esquerda para manter as 10 vagas: vagas 1,00–12,00 e 13,50–24,50,
//   faixa de pedestre 12,00–13,50, totem em x 0,55–0,95 (55 cm da divisa; era 1,00 m).
// - O vão da farmácia (x 11,97–24,50, y 5–20,35) vira estacionamento como na versão «sem
//   farmácia · corredor novo»: corredor de 6,35 m saindo da pista, fileira de frente (y 5) a
//   partir de x 14,60 (até 13,50 é a calçada que liga a faixa à porta da recepção) e fileira de
//   fundo (y 15,85). Pilares de y 5,05 ficariam fora do prédio e os de y 12,45 no corredor
//   novo; a linha da fachada passa para y 8,935 — vão de ~11 m até y 20,05, a validar.
// - Totem e portal ficam só com a academia; o portal acompanha a borda da pista, na divisa.
{
  const b = VERSOES.find((v) => v.k === "portal-b-meio")!;
  const recB = recepcaoDe(b.elementos);
  const frente = FUNDOS - (800 + 8.7 * (FUNDOS - 36.85)) / 24; // 8,935
  const ENTRADA = 30 - 5.5; // 24,50
  const rec: Elemento = { ...recB, y: frente };
  const xPortaRec = rec.x + rec.w / 2 - 0.75;
  const tipos = b.elementos.filter((x) => x.type === "vaga" && x.y === 0).map((x) => x.kind);
  const elementos: Elemento[] = [
    ...b.elementos.flatMap((x): Elemento[] => {
      if (x.kind === "farmacia") return [];
      if (x.kind === "recepcao") return [rec];
      if (x.type === "acesso") return [{ ...x, x: ENTRADA, w: 5.5 }];
      if (x.type === "corredor" && Math.abs(x.x + x.w - 25) < 0.01)
        return [{ ...x, w: ENTRADA - x.x }];
      // a fileira da rua, a faixa da rua e o ramo até a porta da recepção são refeitos abaixo
      if (x.type === "vaga" && x.y === 0) return [];
      if (x.type === "pedestre" && x.y < 10) return [];
      if (x.type === "pilar" && (x.y === 5.05 || (x.y === 12.45 && x.x > 12))) return [];
      if (x.type === "pilar" && x.x === 24.7) return [{ ...x, x: 24.2 }];
      // passagem dos fundos: começa na parede dos fundos da recepção
      if (x.type === "pedestre" && x.x === 5.5 && x.y === 20.35)
        return [{ ...x, y: rec.y + rec.h, h: x.y + x.h - (rec.y + rec.h) }];
      return [x];
    }),
    ...tipos.map((k, i) => vaga(k, i < 5 ? 1.0 + 2.2 * i : 13.5 + 2.2 * (i - 5), 0, 5)),
    e("pedestre", "", 12.0, 0, 1.5, 5),
    e("pedestre", "", xPortaRec, 5, 13.5 - xPortaRec, 1.5),
    e("pedestre", "", xPortaRec, 6.5, 1.5, rec.y - 6.5),
    pilar(3, frente),
    pilar(14.3, frente),
    pilar(24.2, frente),
    e("corredor", "", 11.97, 9.5, ENTRADA - 11.97, 6.35),
    ...[14.6, 16.8, 19, 21.2].map((x) => vaga("comum", x, 5)),
    ...colunasVao.map((x) => vaga("comum", x, 15.85)),
  ];
  const nVagas = (els: Elemento[]) => els.filter((x) => x.type === "vaga").length;
  VERSOES.push({
    ...b,
    k: "sem-farmacia-800",
    nome: "Sem farmácia · academia 800 m²",
    sufixo: " · sem farmácia, academia de 800 m² por andar",
    nota: `farmácia sai; academia e recepção em y ${metros(frente)} (eram ${metros(b.frente ?? 5)}); recepção de 80 m²; entrada de carros 5,50 m; vagas ${nVagas(b.elementos)} → ${nVagas(elementos)}`,
    esquinaFalsa: false,
    farmaciaSoFrente: false,
    totem: "esquerda",
    totemX: 0.55,
    frente,
    pedestres: `pela rua: faixa zebrada de 1,50 m no meio da fileira de vagas (1,50 × 5,00 m), até a calçada da frente (1,50 × ${metros(13.5 - xPortaRec)} m), e dali até a porta da recepção (1,50 × ${metros(rec.y - 6.5)} m) · pelos fundos: passagem de 2,20 m do corredor até os fundos da recepção (2,20 × ${metros(24.85 - rec.y - rec.h)} m)`,
    elementos,
  });
}

// Variante da sem farmácia com academia e recepção começando logo atrás das vagas da rua, com uma
// faixa livre de 1,50 m entre elas e o prédio, como na Mercês (y 6,50) — pedidos do Gustavo, 26/11.
// Os fundos vêm para y 41,53 e cada andar fica com 800 m². Recepção 80 m² (8,97 × 8,92 m) em
// y 6,50–15,42, com a porta para a faixa livre; o pedestre chega pela faixa zebrada da rua
// (x 12,00–13,50) e anda pela faixa livre até ela. A fileira de frente do pátio (4 vagas em y 5)
// ocupava a faixa livre e sai: 58 → 54 vagas. Pilares: a linha da fachada em y 6,55
// (x 3,0 / 14,3 / 24,2) e a do meio em y 9,20 (vãos de 2,65 e 10,85 m até y 20,05, a validar).
{
  const b = VERSOES.find((v) => v.k === "sem-farmacia-800")!;
  const recB = recepcaoDe(b.elementos);
  // faixa livre de 1,50 m entre as vagas da rua e o prédio, como na Mercês (pedido do Gustavo,
  // 26/11): academia e recepção começam em y 6,50
  const FRENTE = 6.5;
  const rec: Elemento = { ...recB, y: FRENTE };
  const yf = b.frente ?? 5;
  // 800 m² (pedido do Gustavo, 26/11: «apenas 800 m² por andar»): os fundos vêm para a frente.
  // 24 × (F − 6,50) − 8,70 × (F − 36,85) = 800 → F = 41,53 (era 45,35)
  const fundos = (800 + 24 * FRENTE - 8.7 * 36.85) / (24 - 8.7);
  const elementos: Elemento[] = [
    ...b.elementos.flatMap((x): Elemento[] => {
      if (x.kind === "recepcao") return [rec];
      // calçada da frente e ramo até a porta antiga saem; a porta da recepção dá para a faixa livre
      if (x.type === "pedestre" && x.y >= 5 && x.y < 10) return [];
      if (x.type === "pedestre" && x.x === 5.5 && x.y > 10)
        return [{ ...x, y: rec.y + rec.h, h: 24.85 - (rec.y + rec.h) }];
      // a fileira de frente do pátio (y 5) ocupava a faixa livre: sai
      if (x.type === "vaga" && x.y === 5) return [];
      if (x.type === "pilar" && Math.abs(x.y - yf) < 0.01)
        return [{ ...x, y: FRENTE + 0.05 }, ...(x.x > 12 ? [{ ...x, y: 9.2 }] : [])];
      // os dois pilares do fundo antigo (y 45,05) ficam fora do prédio
      if (x.type === "pilar" && x.y > fundos) return [];
      return [x];
    }),
  ];
  VERSOES.push({
    ...b,
    k: "sem-farmacia-frente",
    nome: "Sem farmácia · academia a partir das vagas",
    sufixo: " · sem farmácia, academia e recepção a partir das vagas da rua",
    nota: `academia e recepção em y ${metros(FRENTE)}, com faixa livre de 1,50 m depois das vagas da rua (como na Mercês); fundos em y ${metros(fundos)}; ${m2(areaAndar(FRENTE, 0, fundos))} por andar; recepção de 80 m²`,
    frente: FRENTE,
    fundos,
    pedestres:
      "pela rua: faixa zebrada de 1,50 m no meio da fileira de vagas (1,50 × 5,00 m) até a faixa livre de 1,50 m entre as vagas e o prédio, e por ela até a porta da recepção · pelos fundos: passagem de 2,20 m do corredor até os fundos da recepção",
    elementos,
  });
}

export const versao = (k: Versao) => VERSOES.find((v) => v.k === k) ?? VERSOES[0];

/**
 * Vagas da farmácia: as da fileira da rua (y 0) antes da entrada de carros (x 25 no
 * estudo; `limite` quando a entrada anda), quando a versão tem farmácia — sinalizadas no
 * piso com a cruz verde (pedido do Gustavo, 26/09).
 */
export const ehVagaDaFarmacia = (x: Elemento, comFarmacia: boolean, limite = 25) =>
  comFarmacia && x.type === "vaga" && x.y === 0 && x.x + x.w <= limite + 0.01;

/** x onde começa a entrada de carros da versão (a faixa «acesso»); 25 no estudo */
export const entradaDe = (els: Elemento[]) => els.find((x) => x.type === "acesso")?.x ?? 25;

/**
 * Vagas de carro: travada é a que só sai se outro carro sair antes. `farmacia` são as da
 * frente, dela; `academia` são as livres que sobram; total = farmácia + academia + travadas.
 */
export function contarVagas(els: Elemento[]) {
  const vagas = els.filter((x) => x.type === "vaga");
  const travadas = vagas.filter((x) => x.kind === "presa").length;
  const comFarmacia = els.some((x) => x.kind === "farmacia");
  const farmacia = vagas.filter((x) => ehVagaDaFarmacia(x, comFarmacia, entradaDe(els))).length;
  return {
    total: vagas.length,
    livres: vagas.length - travadas,
    travadas,
    farmacia,
    academia: vagas.length - travadas - farmacia,
    rua: vagas.filter((x) => x.y === 0).length,
    idoso: vagas.filter((x) => x.kind === "idoso").length,
  };
}

/* ---------- camadas e cotas ---------- */

export type Camada =
  | "lojas"
  | "l1"
  | "l2"
  | "cob"
  | "vagas"
  | "travadas"
  | "carros"
  | "rua"
  | "grama"
  | "vizinhos";
export type Cota = "terreno" | "recuos" | "alturas" | "ct" | "c1" | "c2" | "est";
export type Chave = Camada | Cota;

export const GRUPOS_CAMADAS: { titulo: string; itens: { k: Camada; nome: string }[] }[] = [
  {
    titulo: "Pavimentos · de baixo para cima",
    itens: [
      { k: "lojas", nome: "Térreo — farmácia, recepção e pilares" },
      { k: "l1", nome: "1º andar — academia {area}" },
      { k: "l2", nome: "2º andar — academia {area}" },
      { k: "cob", nome: "Cobertura: telhado e letreiro" },
    ],
  },
  {
    titulo: "Estacionamento",
    itens: [
      { k: "vagas", nome: "Vagas, faixas e corredores" },
      // travadas só aparecem (em laranja) com esta ligada (pedido do Gustavo, 25/09)
      { k: "travadas", nome: "Vagas travadas" },
    ],
  },
  {
    titulo: "Contexto",
    itens: [
      { k: "rua", nome: "Rua" },
      { k: "grama", nome: "Grama" },
      { k: "vizinhos", nome: "Vizinhos" },
      { k: "carros", nome: "Carros e motos" },
    ],
  },
];

export const COTAS: { k: Cota; nome: string; sub?: boolean }[] = [
  { k: "terreno", nome: "Terreno" },
  { k: "recuos", nome: "Recuos" },
  { k: "alturas", nome: "Alturas" },
  { k: "ct", nome: "Térreo — farmácia e recepção", sub: true },
  { k: "c1", nome: "1º andar", sub: true },
  { k: "c2", nome: "2º andar", sub: true },
  { k: "est", nome: "Estacionamento" },
];

/** Cotas de construção: uma por vez, e o que está por cima some. */
export const COTAS_CONSTRUCAO = ["ct", "c1", "c2"] as const;
export const ANDARES_VISIVEIS: Record<
  (typeof COTAS_CONSTRUCAO)[number],
  [boolean, boolean, boolean]
> = {
  ct: [false, false, false],
  c1: [true, false, false],
  c2: [true, true, false],
};

export type Vista = "frontal" | "tres" | "aerea" | "planta";
export const VISTAS: { k: Vista; nome: string }[] = [
  { k: "frontal", nome: "Frontal" },
  { k: "tres", nome: "Três quartos" },
  { k: "aerea", nome: "Aérea" },
  { k: "planta", nome: "Planta" },
];
export const PRESET_VISTA: Record<Vista, Cota[]> = {
  frontal: ["alturas"],
  tres: [],
  aerea: ["terreno", "c2"],
  planta: ["terreno", "recuos", "ct", "est"],
};

export const NUMEROS: [string, string][] = [
  ["Terreno", "1.375 m²"],
  ["Farmácia", "200 m²"],
  ["Recepção", "{recepcao}"],
  ["Academia (2 andares)", "{area}"],
  ["Piso a piso", "4,50 m"],
  ["Pé-direito livre", "4,00 / 4,00 / 4,50 m"],
  ["Térreo (piso a laje)", "4,50 m"],
  ["Laje 1º / 2º andar", "+4,50 / +9,00"],
  ["Cobertura / platibanda", "+13,50 / +14,60"],
  ["Vagas de carro", "56"],
  ["Vagas de moto", "4"],
];

/** Caixa de medidas das cotas ligadas: [rótulo, valor, observação]. */
export const MEDIDAS: Record<Cota, [string, [string, string, string][]]> = {
  terreno: [
    "Terreno",
    [
      ["Testada", "30,00 m", "frente para a rua"],
      ["Divisa direita", "48,35 m", ""],
      ["Divisa esquerda", "39,86 m", ""],
      ["Recorte do vizinho", "8,70 × 8,49 m", "canto dos fundos à esquerda, fora do lote"],
      ["Área", "1.375 m²", "conforme matrícula"],
    ],
  ],
  recuos: [
    "Recuos",
    [
      ["Frontal", "5,00 m", "obrigatório; as vagas da frente ficam nessa faixa"],
      ["Laterais", "3,00 m", "exigido porque o prédio passa de 10 m de altura"],
      ["Fundos", "3,00 m", "medido a partir da divisa"],
      ["Linha tracejada", "", "contorno permitido para os andares da academia"],
    ],
  ],
  alturas: [
    "Alturas",
    [
      ["Térreo", "4,50 m", "piso a piso · pé-direito livre 4,00 (laje de 50 cm)"],
      ["1º andar", "4,50 m", "piso em +4,50 · pé-direito livre 4,00"],
      ["2º andar", "4,50 m", "piso em +9,00 · pé-direito livre 4,50, até a cobertura"],
      ["Platibanda", "1,10 m", "cobertura em +13,50"],
      [
        "Telhado",
        "zinco, 4%",
        "duas águas sobre a laje, cumeeira em +14,50, escondido pela platibanda",
      ],
      ["Altura total", "14,60 m", ""],
      ["Largura da fachada", "24,00 m", ""],
    ],
  ],
  ct: [
    "Construção · térreo",
    [
      ["Farmácia", "13,03 × 15,35 m", "200 m², vitrine voltada para a rua"],
      ["Recepção da academia", "{recepcao}", "com escada e elevadores"],
    ],
  ],
  c1: [
    "Construção · 1º andar",
    [
      ["Laje", "24,00 × 37,45 m", "academia"],
      ["Recorte", "8,70 × 5,60 m", "acompanha o recorte do vizinho"],
      ["Área", "850 m²", ""],
    ],
  ],
  c2: [
    "Construção · 2º andar",
    [
      ["Laje", "24,00 × 37,45 m", "academia"],
      ["Recorte", "8,70 × 5,60 m", "acompanha o recorte do vizinho"],
      ["Área", "850 m²", ""],
    ],
  ],
  est: [
    "Estacionamento",
    [
      ["Vagas de carro", "56", "10 com entrada direta pela rua, 11 presas"],
      ["Vaga", "2,20 × 4,50 m", "5,00 m de comprimento nas vagas da frente"],
      ["Corredores", "5,00 m", "dois, paralelos à rua"],
      ["Entrada e saída", "5,00 m", "na lateral direita"],
      ["Motos", "4", ""],
    ],
  ],
};

/* ---------- textos por versão ---------- */

const temFarmacia = (k: Versao) => versao(k).elementos.some((x) => x.kind === "farmacia");

/** Nome de camada ou cota sem a farmácia, nas versões que não a têm. */
export const nomeNaVersao = (k: Versao, nome: string) =>
  (temFarmacia(k) ? nome : nome.replace("farmácia, ", "").replace("farmácia e ", "")).replace(
    "{area}",
    m2(areaAndar(versao(k).frente, extraDoAndar(k), versao(k).fundos)),
  );

// o Vila Prudente 2 (recepção 80 m², farmácia de 250 m², academia de 791 m² por andar) no
// terreno da Rua Ibitirama 1.961 na medida da matrícula (pedido do Gustavo, 03/10): o VP2 foi
// desenhado sobre «+8,5 m» com o fundo inteiro de 48,35 m (411 m²); o anexo real tem 10,00 m de
// frente e 45,17/45,00 m de fundo (450,78 m²). O prédio fica igual; o que estava do lado direito
// (pista de entrada, fileira de vagas da lateral, vagas da frente depois da pista, motos do canto)
// anda 1,50 m para a direita e encosta na divisa nova (x 40); os dois corredores esticam até a
// pista; o que cairia além do fundo do anexo (y 45,00) sai. Entre a farmácia/academia (x 28,50)
// e a pista (x 30,00) sobra uma faixa livre de 1,50 m.
{
  const b = VERSOES.find((v) => v.k === "farmacia-250")!;
  const DESLOCA = 1.5,
    BORDA = 28.5, // lateral direita da farmácia e da academia no VP2
    FUNDO_ANEXO = Math.min(ANEXO_1961.fundoEsquerda, ANEXO_1961.fundoDireita);
  const elementos = b.elementos
    .flatMap((x): Elemento[] => {
      if (x.type === "corredor" && Math.abs(x.x + x.w - BORDA) < 0.01)
        return [{ ...x, w: x.w + DESLOCA }];
      if (
        x.type !== "pilar" &&
        x.type !== "ambiente" &&
        x.type !== "pedestre" &&
        x.x >= BORDA - 0.01
      )
        return [{ ...x, x: x.x + DESLOCA }];
      return [x];
    })
    // fora do anexo: tudo que passa de x 30 e de y 45,00
    .filter((x) => !(x.x + x.w > 30.01 && x.y + x.h > FUNDO_ANEXO + 0.01));
  // na frente, a pista andou 1,50 m e abriu 2,80 m (x 27,20–30,00) ao lado do portal: mais uma
  // vaga direto da rua (pedido do Gustavo, 03/10: «estamos no número máximo de vagas?»)
  elementos.push(vaga("comum", 27.4, 0, 5));
  const nVagas = (els: Elemento[]) => els.filter((x) => x.type === "vaga").length;
  const nMotos = (els: Elemento[]) => els.filter((x) => x.type === "moto").length;
  VERSOES.push({
    ...b,
    k: "vp2-1961",
    nome: "Vila Prudente 2 · terreno Ibitirama 1.961",
    sufixo: " · VP2 no terreno + Ibitirama 1.961",
    nota: `testada de 40,00 m; anexo de ${metros(ANEXO_1961.area)} m² da matrícula; farmácia de 250 m²; vagas ${nVagas(b.elementos)} → ${nVagas(elementos)}, motos ${nMotos(b.elementos)} → ${nMotos(elementos)}`,
    extra: 10,
    extraAndar: 1.5,
    anexo: ANEXO_1961,
    elementos,
  });
}

/** Área do terreno: 1.375 m² da matrícula + o anexo (a dele) ou a faixa de fundo inteiro. */
const areaTerreno = (k: Versao) => {
  const v = versao(k);
  return 1375 + (v.anexo ? v.anexo.area : (v.extra ?? 0) * 48.35);
};

/** largura a mais dos andares: `extraAndar`, ou o terreno a mais inteiro */
const extraDoAndar = (k: Versao) => versao(k).extraAndar ?? versao(k).extra ?? 0;

const farmaciaDe = (k: Versao) => versao(k).elementos.find((x) => x.kind === "farmacia")!;

/** Área da farmácia, com o pedaço em L quando a recepção cede parte dela. */
export const areaFarmacia = (els: Elemento[]) =>
  els
    .filter((x) => x.kind === "farmacia" || x.kind === "farmacia-anexo")
    .reduce((a, x) => a + x.w * x.h, 0);

/** Vagas de moto da versão (a meia esquina invertida não tem nenhuma). */
const motosDe = (k: Versao) => versao(k).elementos.filter((x) => x.type === "moto").length;

export function numerosDe(k: Versao): [string, string][] {
  const n = contarVagas(versao(k).elementos);
  const extra = versao(k).extra ?? 0;
  const area = areaAndar(versao(k).frente, extraDoAndar(k), versao(k).fundos);
  const rec = recepcaoDe(versao(k).elementos);
  return NUMEROS.filter(
    ([a]) => (temFarmacia(k) || a !== "Farmácia") && (a !== "Vagas de moto" || motosDe(k) > 0),
  ).flatMap(([a, v]): [string, string][] =>
    a === "Vagas de moto"
      ? [[a, String(motosDe(k))]]
      : a === "Vagas de carro"
        ? [
            ["Vagas totais", String(n.total)],
            ...(n.farmacia ? ([["· farmácia", String(n.farmacia)]] as [string, string][]) : []),
            [n.farmacia ? "· academia" : "· livres", String(n.farmacia ? n.academia : n.livres)],
            ["· travadas", String(n.travadas)],
          ]
        : a === "Academia (2 andares)"
          ? [[a, m2(2 * Math.round(area))]]
          : a === "Recepção"
            ? [
                [a, m2(rec.w * rec.h)],
                // a exigência da academia (26/09): no mínimo 1.500 m² com a recepção
                ["Academia + recepção", m2(2 * Math.round(area) + rec.w * rec.h)],
              ]
            : a === "Farmácia"
              ? [[a, m2(areaFarmacia(versao(k).elementos))]]
              : a === "Terreno" && extra
                ? [[a, m2(areaTerreno(k))]]
                : [[a, v]],
  );
}

/** A linha «Largura da fachada» com o terreno alargado (24 m + a faixa nova). */
const larguraNaFachada = (
  extra: number,
  [t, linhas]: (typeof MEDIDAS)["alturas"],
): (typeof MEDIDAS)["alturas"] => [
  t,
  linhas.map(([a, v, d]): [string, string, string] =>
    a === "Largura da fachada" && extra ? [a, metros(24 + extra) + " m", d] : [a, v, d],
  ),
];

export function medidasDe(k: Versao): typeof MEDIDAS {
  const n = contarVagas(versao(k).elementos);
  const [tEst, est] = MEDIDAS.est;
  const [tCt, ct] = MEDIDAS.ct;
  const frente = versao(k).frente ?? 5;
  const fundos = versao(k).fundos ?? FUNDOS;
  const extra = versao(k).extra ?? 0,
    anexo = versao(k).anexo,
    xa = extraDoAndar(k);
  const andar = ([t, linhas]: (typeof MEDIDAS)["c1"]): (typeof MEDIDAS)["c1"] => [
    t,
    linhas.map(([a, v, d]): [string, string, string] =>
      a === "Laje"
        ? [
            a,
            `${metros(24 + xa)} × ${metros(fundos - frente)} m`,
            frente > 5 ? `academia · fachada ${metros(frente - 5)} m atrás do recuo` : d,
          ]
        : a === "Recorte"
          ? [a, `8,70 × ${metros(fundos - 36.85)} m`, d]
          : a === "Área"
            ? [
                a,
                m2(areaAndar(frente, xa, fundos)),
                fundos < FUNDOS - 0.01
                  ? `fundos ${metros(FUNDOS - fundos)} m para a frente (em y ${metros(fundos)}) para ficar em 800 m²; no limite dos 3 m seriam ${m2(areaAndar(frente, xa))}`
                  : frente > 5
                    ? `com a fachada no recuo seriam ${m2(areaAndar(5, xa))}; perde ${m2(areaAndar(5, xa) - areaAndar(frente, xa))}`
                    : `fundos a 3 m da divisa; o estudo, com 5,90 m, tinha 850 m²`,
              ]
            : [a, v, d],
    ),
  ];
  return {
    ...MEDIDAS,
    // simulação de terreno alargado: testada e área crescem, a divisa direita não
    terreno: extra
      ? [
          MEDIDAS.terreno[0],
          MEDIDAS.terreno[1].map(([a, v, d]): [string, string, string] =>
            a === "Testada"
              ? [
                  a,
                  metros(30 + extra) + " m",
                  anexo
                    ? `frente para a rua · ${metros(extra)} m do anexo, Rua Ibitirama 1.961`
                    : `frente para a rua · ${metros(extra)} m a mais (simulação)`,
                ]
              : a === "Área"
                ? [
                    a,
                    m2(areaTerreno(k)),
                    anexo
                      ? `1.375 m² + ${metros(anexo.area)} m² do anexo (matrícula)`
                      : "simulação: 1.375 m² + a faixa nova",
                  ]
                : a === "Divisa direita" && anexo
                  ? [
                      a,
                      metros(anexo.fundoDireita) + " m",
                      `divisa nova · o lote atual segue até 48,35 m em x 30,00, ${metros(48.35 - anexo.fundoEsquerda)} m além do anexo`,
                    ]
                  : [a, v, d],
          ),
        ]
      : MEDIDAS.terreno,
    // academia recuada: a farmácia é volume de um andar, laje em +4,30 e platibanda até +4,75
    alturas: larguraNaFachada(
      xa,
      temFarmacia(k) && farmaciaDe(k).y < frente - 0.01
        ? [
            MEDIDAS.alturas[0],
            [
              ...MEDIDAS.alturas[1].slice(0, 4),
              ["Farmácia", "4,75 m", "um andar só, laje em +4,30 e platibanda até +4,75"],
              ...MEDIDAS.alturas[1].slice(4),
            ],
          ]
        : MEDIDAS.alturas,
    ),
    c1: andar(MEDIDAS.c1),
    c2: andar(MEDIDAS.c2),
    ct: [
      tCt,
      [
        ...ct
          .filter(([a]) => temFarmacia(k) || a !== "Farmácia")
          .map(([a, v, d]): [string, string, string] => {
            if (a === "Farmácia") {
              const f = farmaciaDe(k);
              const anexo = versao(k).elementos.find((x) => x.kind === "farmacia-anexo");
              const medida = anexo
                ? `${metros(f.w)} × ${metros(f.h)} m + ${metros(anexo.w)} × ${metros(anexo.h)} m (em L)`
                : `${metros(f.w)} × ${metros(f.h)} m`;
              return [a, medida, d.replace("200 m²", m2(areaFarmacia(versao(k).elementos)))];
            }
            if (v !== "{recepcao}") return [a, v, d];
            const r = recepcaoDe(versao(k).elementos);
            return [a, `${metros(r.w)} × ${metros(r.h)} m`, `${m2(r.w * r.h)}, ${d}`];
          }),
        ...(versao(k).esquinaFalsa
          ? ([
              [
                "Recuo da recepção",
                metros(recepcaoDe(versao(k).elementos).y - 5) + " m",
                "atrás do alinhamento da farmácia",
              ],
              [
                "Lateral exposta",
                metros(recepcaoDe(versao(k).elementos).y - farmaciaDe(k).y) + " m",
                "esquina falsa: parede cega com letreiro da farmácia, virada para o pátio",
              ],
              [
                "Totem",
                "1,60 × 7,00 m",
                `farmácia embaixo, academia em cima · no recuo frontal, ${
                  recepcaoDe(versao(k).elementos).x < 5
                    ? "na quina esquerda, a 1,70 m da divisa, antes da fileira de vagas da rua"
                    : "junto da entrada"
                } · a validar na prefeitura`,
              ],
            ] as [string, string, string][])
          : []),
      ],
    ],
    est: [
      tEst,
      [
        [
          "Vagas totais",
          String(n.total),
          `${n.rua} com entrada direta pela rua, ${n.idoso} de idoso`,
        ],
        ...(n.farmacia
          ? ([
              [
                "Farmácia",
                String(n.farmacia),
                "as da frente, com entrada pela rua · cruz verde no piso",
              ],
              ["Academia", String(n.academia), "livres: saem sem mexer em outro carro"],
            ] as [string, string, string][])
          : ([["Livres", String(n.livres), "saem sem mexer em outro carro"]] as [
              string,
              string,
              string,
            ][])),
        [
          "Travadas",
          String(n.travadas),
          "só saem se outro carro sair antes · ligue «Vagas travadas» para ver em laranja",
        ],
        ...est
          .filter(([a]) => a !== "Vagas de carro" && (a !== "Motos" || motosDe(k) > 0))
          .map(([a, v, d]): [string, string, string] =>
            a === "Entrada e saída"
              ? [a, metros(versao(k).elementos.find((x) => x.type === "acesso")?.w ?? 5) + " m", d]
              : a === "Corredores" && k === "sem-corredor"
                ? [a, v, "três, paralelos à rua; o novo tem 6,35 m"]
                : a === "Motos" // a contagem da versão, não os 4 do estudo antigo
                  ? [a, String(motosDe(k)), d]
                  : [a, v, d],
          ),
        ...(versao(k).elementos.some((x) => x.type === "pedestre")
          ? ([["Pedestres", "acesso", versao(k).pedestres ?? ""]] as [string, string, string][])
          : []),
      ],
    ],
  };
}

/* ---------- regras de visibilidade (puras) ---------- */

export type Visibilidade = Record<Chave, boolean>;

export const VIS_INICIAL: Visibilidade = {
  lojas: true,
  l1: true,
  l2: true,
  cob: true,
  vagas: true,
  travadas: false,
  // abre com rua e grama, sem vizinhos e sem carros e motos (pedidos do Gustavo, 23/09)
  rua: true,
  grama: true,
  vizinhos: false,
  carros: false,
  terreno: false,
  recuos: false,
  alturas: false,
  ct: false,
  c1: false,
  c2: false,
  est: false,
};

const ANDARES = ["l1", "l2", "cob"] as const;
const comAndares = (v: Visibilidade, [l1, l2, cob]: [boolean, boolean, boolean]): Visibilidade => ({
  ...v,
  l1,
  l2,
  cob,
});

/** Liga ou desliga uma chave, aplicando as travas entre cotas de construção e andares. */
export function alternar(v: Visibilidade, k: Chave, ligado: boolean): Visibilidade {
  if ((COTAS_CONSTRUCAO as readonly string[]).includes(k)) {
    const c = k as (typeof COTAS_CONSTRUCAO)[number];
    if (!ligado) return comAndares({ ...v, [c]: false }, [true, true, true]);
    return comAndares({ ...v, ct: false, c1: false, c2: false, [c]: true }, ANDARES_VISIVEIS[c]);
  }
  const n = { ...v, [k]: ligado };
  // vizinho sem grama flutua sobre o céu: tirar a grama leva os vizinhos junto,
  // e ligar os vizinhos traz a grama de volta
  if (k === "grama" && !ligado) n.vizinhos = false;
  if (k === "vizinhos" && ligado) n.grama = true;
  // religar um andar que cobre a cota ativa desliga essa cota
  if (ligado && (ANDARES as readonly string[]).includes(k)) {
    if (n.ct) n.ct = false;
    if (n.c1 && (k === "l2" || k === "cob")) n.c1 = false;
    if (n.c2 && k === "cob") n.c2 = false;
  }
  return n;
}

/** Estado das camadas ao escolher uma vista pronta. */
export function aplicarVista(v: Visibilidade, vista: Vista): Visibilidade {
  let n: Visibilidade = { ...v, l1: true, l2: true, cob: true };
  for (const c of COTAS.map((x) => x.k)) n[c] = false;
  for (const c of PRESET_VISTA[vista]) n[c] = true;
  const construcao = COTAS_CONSTRUCAO.find((c) => n[c]);
  if (construcao) n = comAndares(n, ANDARES_VISIVEIS[construcao]);
  return n;
}
