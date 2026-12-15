// Petrópolis — terreno da academia no estacionamento do River Shopping (medidas em metros).
// Veio do DXF ~/Downloads/Petropolis.dxf (05/10): o contorno está na camada
// «ARQUITETURA_Caneta_No__1», com o rótulo «Área da Academia 1630m²» na planta do existente.
// A origem é o canto de baixo à esquerda do lote (x 1015,29; y 1917,04 no DXF); y cresce
// para a Av. Senador Darcí Ribeiro. A cena mora em src/components/projetos/petropolis/cena.ts.
// Por enquanto só o terreno: o programa (1 pavimento de ~1.630 m², pé-direito duplo de 8 a
// 10 m e mezanino de 200 a 250 m²) entra depois, quando o Gustavo decidir o volume.

export type Pt = [number, number];

/** Contorno do lote, anti-horário, em degraus: três faixas de 14,40, 22,00 e 46,65 m de largura. */
export const LOTE: Pt[] = [
  [0, 0],
  [14.4, 0],
  [14.4, 19.41],
  [22.0, 19.41],
  [22.0, 39.8],
  [46.65, 39.8],
  [46.65, 59.2],
  [0, 59.2],
];

/** Área pela fórmula do polígono (shoelace). */
export const area = (p: Pt[]) =>
  Math.abs(
    p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0),
  ) / 2;

export const perimetro = (p: Pt[]) =>
  p.reduce(
    (s, [x, y], i) => s + Math.hypot(p[(i + 1) % p.length][0] - x, p[(i + 1) % p.length][1] - y),
    0,
  );

/** Metros com 2 casas e vírgula. */
export const metros = (a: number) =>
  (Math.round(Math.round(a * 1000) / 10) / 100).toFixed(2).replace(".", ",");
const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";

/**
 * Norte: a seta do DXF aponta para (6,76; 5,01), 36,5° acima do eixo x da planta. Em graus,
 * a partir do eixo x, no sentido anti-horário.
 */
export const NORTE_GRAUS = (Math.atan2(5.01, 6.76) * 180) / Math.PI;

/**
 * O Carrefour (loja âncora 12, 7.321 m²), que o DXF não desenha — vem da planta comercial
 * (~/Downloads/PLANTA COMERCIAL COM EXPANSÃO.pdf, 05/10), com escala tirada da área da loja
 * (~102 × 72 m). A academia fica toda do lado de fora e encosta nele (Gustavo, 05/10: o
 * Carrefour não cede nada; entrada dos alunos por fora, a oeste): a parede oeste da loja é a
 * borda direita da faixa do meio (x 22,00), a parede norte é o topo dela (y 39,80), e o bloco
 * que avança para oeste é a borda direita da faixa de baixo (x 14,40). Volume APROXIMADO.
 */
export const CARREFOUR: Pt[] = [
  [22, 39.8],
  [124, 39.8],
  [124, -32],
  [22, -32],
  [22, -6.6],
  [14.4, -6.6],
  [14.4, 19.41],
  [22, 19.41],
];
export const ALTURA_CARREFOUR = 9;

/** Nomes do entorno, nas posições dos textos do DXF (só os que ajudam a se localizar). */
export const NOMES_ENTORNO: { x: number; y: number; nome: string }[] = [
  { x: 0, y: 90, nome: "Av. Senador Darcí Ribeiro" },
  { x: 0, y: 104, nome: "Av. do Centenário" },
  { x: -68.6, y: 63.5, nome: "Acesso ao River Shopping" },
  { x: -31.1, y: 47.5, nome: "Área verde" },
  { x: -50.7, y: 38.4, nome: "Bypass" },
  { x: 30.6, y: 66, nome: "Via de carga e descarga" },
  { x: -36, y: -18.8, nome: "Estacionamento" },
  { x: 76.3, y: 73.7, nome: "Carga e descarga" },
];

/*
 * A academia (pedido do Gustavo, 05/10: «um pavimento de 1630 com pé direito duplo de 8 a 10m
 * com 200 ou 250m2 de mezanino»; «agora faça a academia como te pedi»). Ocupa o terreno
 * inteiro, sem recuo (o lote é dentro do estacionamento do shopping). Escolhas minhas, a validar:
 * - fachada de vidro e entrada no lado esquerdo (59,20 m), o virado para o acesso ao shopping e
 *   para a área verde, o mais visível; os outros lados são parede;
 * - mezanino no canto do fundo à direita, contra a parede da via de carga e descarga e a lateral
 *   direita, na largura da faixa de cima depois do degrau (x 22,00–46,65, 24,65 m), olhando para
 *   o vidro por cima do pé-direito duplo; piso na metade da altura, escada encostada nele.
 * Pé-direito e mezanino vêm como faixa no pedido: a página deixa escolher.
 */
export const ALTURAS = [8, 9, 10] as const;
// 150 m² entrou depois (pedido do Gustavo, 05/10: «faça também uma versao de 150m2 de mezanino»)
export const MEZANINOS = [150, 200, 250] as const;
export type Altura = (typeof ALTURAS)[number];
export type AreaMezanino = (typeof MEZANINOS)[number];
export const ALTURA_INICIAL: Altura = 9;
export const MEZANINO_INICIAL: AreaMezanino = 250;

/*
 * Onde fica o mezanino (pergunta do Gustavo, 05/10: «essa é a melhor posiçao para o mezanino?»).
 * - «sul» (recomendada): na ponta estreita de baixo (14,40 m de largura, até 19,41 m de fundo),
 *   contra a parede sul e a do Carrefour, com o vidro da fachada oeste. Embaixo dele cabem os
 *   vestiários e o apoio, perto da recepção (que não pedem pé-direito alto), e a faixa grande de
 *   cima (46,65 × 19,40 m), o melhor salão, fica inteira em pé-direito duplo para o treino. Os
 *   250 m² cabem: 14,40 × 17,36 m. Escada encostada na parede do Carrefour (x 14,40), descendo
 *   para o norte.
 * - «fundo» (a primeira, de 05/10): no canto do fundo da faixa grande, contra a parede do pátio
 *   e a lateral direita, na largura depois do degrau (x 22,00–46,65); come parte do salão, fica
 *   longe da entrada e sem luz (só a fachada oeste tem vidro).
 */
export type PosicaoMezanino = "sul" | "fundo";
/**
 * Mezanino fora do desenho por enquanto (pedido do Gustavo, 05/10: «pode excluir o mezanino por
 * enquanto»). O código fica; com `true` voltam a laje, a escada, os seletores e os números.
 */
export const COM_MEZANINO = false;
export const POSICOES: { k: PosicaoMezanino; nome: string }[] = [
  { k: "sul", nome: "Ponta sul" },
  { k: "fundo", nome: "Fundo" },
];
export const POSICAO_INICIAL: PosicaoMezanino = "sul";

/** Retângulo do mezanino e o lado da frente (o que dá para o vão duplo). */
export const mezanino = (a: number, pos: PosicaoMezanino = "fundo") => {
  if (pos === "sul") {
    const x0 = 0,
      x1 = 14.4,
      fundo = a / (x1 - x0);
    return { x0, x1, y0: 0, y1: fundo, w: x1 - x0, h: fundo, frente: "norte" as const };
  }
  const x0 = 22,
    x1 = 46.65,
    fundo = a / (x1 - x0);
  return { x0, x1, y0: 59.2 - fundo, y1: 59.2, w: x1 - x0, h: fundo, frente: "sul" as const };
};
/** O piso do mezanino na metade do pé-direito (o pé-direito duplo). */
export const pisoMezanino = (h: number) => h / 2;

export type Chave = "academia" | "cobertura" | "mezanino" | "entorno" | "nomes" | "cotas" | "norte";
export type Visibilidade = Record<Chave, boolean>;
export const VIS_INICIAL: Visibilidade = {
  academia: true,
  cobertura: true,
  mezanino: true,
  entorno: true,
  nomes: true,
  // com a academia desenhada, as cotas do terreno brigam com o prédio: ligam pela lista
  cotas: false,
  norte: true,
};
export const CAMADAS: { k: Chave; nome: string }[] = [
  { k: "academia", nome: "Academia (paredes e vidro)" },
  { k: "cobertura", nome: "Cobertura (desligue para ver dentro)" },
  ...(COM_MEZANINO ? [{ k: "mezanino" as const, nome: "Mezanino e escada" }] : []),
  { k: "entorno", nome: "Entorno do shopping (DXF)" },
  { k: "nomes", nome: "Nomes das vias e áreas" },
  { k: "cotas", nome: "Cotas do terreno" },
  { k: "norte", nome: "Norte" },
];

export type Vista = "tres" | "aerea" | "planta";
export const VISTAS: { k: Vista; nome: string }[] = [
  { k: "tres", nome: "Três quartos" },
  { k: "aerea", nome: "Aérea" },
  { k: "planta", nome: "Planta" },
];

/** Lados do lote com o comprimento, na ordem do contorno. */
export const lados = (p: Pt[] = LOTE) =>
  p.map(([x, y], i) => {
    const [x1, y1] = p[(i + 1) % p.length];
    return { x0: x, y0: y, x1, y1, comp: Math.hypot(x1 - x, y1 - y) };
  });

export function numeros(h: Altura, mez: AreaMezanino, _pos?: PosicaoMezanino): [string, string][] {
  return [
    ["Terreno", m2(area(LOTE))],
    ["Academia (térreo)", m2(area(LOTE))],
    ...(COM_MEZANINO
      ? ([
          ["Mezanino", m2(mez)],
          ["Área construída", m2(area(LOTE) + mez)],
        ] as [string, string][])
      : []),
    ["Pé-direito", metros(h) + " m"],
    ["Perímetro", metros(perimetro(LOTE)) + " m"],
    ["Frente (topo)", metros(46.65) + " m"],
    ["Fundo (lado esquerdo)", metros(59.2) + " m"],
  ];
}

export function medidas(
  h: Altura,
  mez: AreaMezanino,
  pos: PosicaoMezanino = POSICAO_INICIAL,
): { titulo: string; linhas: [string, string, string][] }[] {
  const m = mezanino(mez, pos);
  return [
    {
      titulo: "Terreno",
      linhas: [
        ["Área", m2(area(LOTE)), "no DXF: «Área da Academia 1630m²»"],
        ["Perímetro", metros(perimetro(LOTE)) + " m", "8 lados, em degraus"],
        ["Faixa de cima", "46,65 × 19,40 m", "junto da via de carga e descarga"],
        ["Faixa do meio", "22,00 × 20,39 m", ""],
        ["Faixa de baixo", "14,40 × 19,41 m", "junto do estacionamento"],
      ],
    },
    {
      titulo: "Academia",
      linhas: [
        ["Térreo", m2(area(LOTE)), "um pavimento, o terreno inteiro, sem recuo"],
        [
          "Pé-direito",
          metros(h) + " m",
          COM_MEZANINO
            ? "duplo: piso a forro, com o mezanino no meio"
            : "do piso ao fundo da laje da cobertura",
        ],
        [
          "Fachada de vidro",
          "59,20 m",
          "lado esquerdo, virado para o acesso ao shopping; entrada no meio",
        ],
        ["Platibanda", "1,00 m", `cobertura plana em +${metros(h)}`],
      ],
    },
    ...(COM_MEZANINO
      ? [
          {
            titulo: "Mezanino",
            linhas: <[string, string, string][]>[
              ["Área", m2(mez), `${metros(m.w)} × ${metros(m.h)} m`],
              // do piso da academia; a laje do mezanino tem 30 cm (pergunta do Gustavo, 05/10:
              // «qual é a altura do chao até o mezanino?»)
              [
                "Piso do mezanino",
                "+" + metros(pisoMezanino(h)) + " m",
                "do piso da academia, na metade do pé-direito",
              ],
              [
                "Livre embaixo",
                metros(pisoMezanino(h) - 0.3) + " m",
                "do piso até o fundo da laje do mezanino (laje de 30 cm)",
              ],
              [
                "Livre em cima",
                metros(h - pisoMezanino(h)) + " m",
                "do piso do mezanino até a cobertura",
              ],
              ...((pos === "sul"
                ? [
                    [
                      "Posição",
                      "ponta sul",
                      "faixa estreita de 14,40 m, com o vidro oeste; embaixo, vestiários e apoio perto da recepção; a faixa grande fica inteira em pé-direito duplo",
                    ],
                    [
                      "Escada",
                      "1,20 m",
                      "reta, encostada na parede do Carrefour, descendo para o norte",
                    ],
                  ]
                : [
                    [
                      "Posição",
                      "fundo",
                      "canto do fundo da faixa grande, contra o pátio de serviço; come parte do salão de pé-direito duplo e fica longe da entrada e da luz",
                    ],
                    ["Escada", "1,20 m", "reta, encostada na lateral esquerda do mezanino"],
                  ]) as [string, string, string][]),
            ],
          },
        ]
      : []),
  ];
}
