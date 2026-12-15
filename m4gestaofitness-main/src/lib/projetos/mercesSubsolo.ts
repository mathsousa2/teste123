// Mercês com subsolo — o mesmo lote de src/lib/projetos/merces.ts (839/851 + 847, 1.554 m²), com o
// programa novo do Gustavo (15/10):
// - «quero o "térreo" 1087 m² de academia com 10 m de pé direito com 440 m² de mezanino em todos os
//   lados menos na frente (fachada)»;
// - o estacionamento desce para o subsolo (o térreo inteiro virou academia);
// - o relevo do GeoSampa: o lote cai ~5 m da rua para o fundo.
// A cena mora em src/components/projetos/merces/subsolo/cena.ts; a tela, em MercesSubsoloTela.tsx.
// Medidas em metros; x cresce para a direita de quem olha da rua, y para o fundo.

import { metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";
import { calcularOutorga, linhaNumeros, linhasMedidas } from "@/lib/projetos/outorga";
import { AREA_TERRENO, LOTE, OUTORGA, ZONA, area, fundoEm } from "@/lib/projetos/merces";

export { metros, LOTE, AREA_TERRENO, area, fundoEm, ZONA };

/*
 * Relevo (GeoSampa, curvas de nível 1:1.000, lidas no sistema do lote em 15/10): lotes fiscais
 * 049.115.0133 (nº 839), 0134 (851) e 0028 (847). 789 na testada, quase plana ao longo da rua;
 * 788 em y 8–13, 787 em y 19–25, 786 em y 23–36, 785 em y 33–51, 784 no fundo.
 * O plano abaixo é o ajuste por mínimos quadrados de 170 pontos das curvas dentro do lote
 * (788,93 + 0,0162 x − 0,1054 y; erro médio 0,54 m — as curvas ondulam de 1 em 1 m).
 */
/** ±0,00 do estudo: o piso do térreo, no nível da calçada (média das pontas da testada: 789,17). */
export const COTA_ZERO = 789.2;
/** Cota do chão natural (relativa ao ±0,00) no ponto (x, y). */
export const terreno = (x: number, y: number) => 788.93 + 0.0162 * x - 0.1054 * y - COTA_ZERO;

/* ---------- programa ---------- */

export const AREA_ACADEMIA_PEDIDA = 1087;
/**
 * Mezanino numa laje só no fundo da academia (Gustavo, 18/10: «ao invés de fazer um mezanino em U,
 * tire o buraco do meio e deixe ele no fundo da academia porém com 560m2»; depois «volte para
 * 450m2»). Com o programa de salas que ele mandou (cardio 160, fitness 140, vestiários 50 + 50,
 * recovery 30, copa 10, escritório 6, DML 6 = 452 m² + corredor de 2,00) não cabia em 450: ele
 * escolheu a opção 1, 525 m² (30,00 × 17,50), pagando a outorga do que passa do básico.
 * Antes: 440 (15/10), 460 em U (16/10).
 */
export const AREA_MEZANINO_PEDIDA = 525;
export const PE_DIREITO = 10;
/** Piso do mezanino: no meio do pé-direito (livre de 4,70 embaixo e 5,00 em cima). */
export const Z_MEZANINO = 5;
/** Cobertura: o fundo da estrutura em +10,00, telhado escondido pela platibanda até +11,80. */
export const Z_COBERTURA = PE_DIREITO;
export const Z_PLATIBANDA = 11.8;

/*
 * Paredes das salas (Gustavo, 18/10: «fitness, recovery, escritório, copa, DML podem ser drywall»):
 * vestiários em alvenaria acabada de 0,15 (área molhada, bloco de 9–11,5 + reboco); o resto em
 * drywall de 0,10 — na copa e no DML, placa resistente à umidade.
 */
export const ESPESSURA_PAREDE = { alvenaria: 0.15, drywall: 0.1 } as const;
/**
 * «-frente»: a simulação com o prédio 5 m mais perto da rua (Gustavo, 18/10: «quero uma simulação
 * desse projeto mais para frente (5 m para frente)»). Sem pátio de manobra: as 10 vagas da frente
 * entram direto da rua, e o fundo do prédio vem para a frente o que a área da academia deixa.
 */
export type VersaoEstacionamento = "atual" | "ampliado" | "atual-frente" | "ampliado-frente" | "ampliado-sem-dente" | "ampliado-d750" | "ampliado-d600" | "ampliado-d600-l";
/**
 * A escada do mezanino (Gustavo, 18/10: «quero [a em U com 1,50] e também faça junto uma outra opção
 * no 3d que ocupe menos espaço possível»): em U no meio da fachada, ou reta encostada na parede
 * esquerda — a de menor área.
 */
export type EscadaMezanino = "u" | "reta";
export const ESCADAS: { k: EscadaMezanino; nome: string }[] = [
  { k: "u", nome: "Em U" },
  { k: "reta", nome: "Reta" },
];
/*
 * As versões com o prédio mais perto da rua viraram as padrão (Gustavo, 18/10: «deixa esse com atual
 * e ampliado (padrão) e deixe a versão recuada embaixo como atual recuado/ampliado recuado»). As
 * chaves ficam as mesmas, para os links já enviados (?v=) continuarem abrindo a mesma planta.
 */
/*
 * O «dente 6,00» virou o padrão (Gustavo, 19/10: «quero a versão mezanino em L … como padrão, e a
 * mezanino retângulo como algo do tipo padrão + mezanino retângulo»). As chaves não mudam: os links
 * já enviados (?v=ampliado-d600…) continuam abrindo a mesma planta.
 */
/*
 * Só a «Padrão» ficou (Gustavo, 25/10: «deixe apenas a versão padrão, pode excluir as outras»): o
 * seletor saiu da tela e do croqui, e um link antigo com ?v= abre a Padrão.
 */
export const VERSOES: { k: VersaoEstacionamento; nome: string }[] = [{ k: "ampliado-d600-l", nome: "Padrão" }];
/** A versão que abre sem ?v=. */
export const VERSAO_PADRAO: VersaoEstacionamento = "ampliado-d600-l";
export type CotaMerces = "terreno" | "recuos" | "alturas" | "ct" | "cm" | "est";
export type Medidas = Record<CotaMerces, [string, [string, string, string][]]>;

const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
const virgula = (n: number, c = 2) => n.toFixed(c).replace(".", ",");
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Toda a planta (frente, rampa, academia, mezanino, subsolo, números) de uma versão do estacionamento. */
export function montar(versao: VersaoEstacionamento = "atual", escada: EscadaMezanino = "u") {
/*
 * O prédio vai encostado no fundo (pedido do Gustavo, 15/10: «se puxarmos a construção pra trás,
 * conseguiríamos usar a frente para vagas frontais» e «pode tirar essa área permeável»): os fundos
 * em y 50 (o canto de trás da divisa direita) e a fachada onde os 1.087 m² mandam, 12,25 m da rua.
 * Na frente ficam as 10 vagas de frente para a rua (y 0–5), a passagem até a porta, o jardim e o
 * patamar da rampa.
 */
const RECUO_FRONTAL = 5;
/** Os fundos do prédio nas versões publicadas: o canto de trás da divisa direita. */
const FUNDOS_BASE = 50;

/*
 * Rampa do subsolo: uma faixa de 3,50 m (mão única, com semáforo) na divisa direita. Começa na
 * linha da fachada, depois do patamar de 5 m do recuo, e desce 3,20 m em 16 m (20%). Até y 18 ela
 * fica a céu aberto: dali para trás o piso dela já está 2,80 m abaixo do térreo, e a laje (30 cm)
 * deixa ALTURA_LIVRE_RAMPA (2,50 m) livres por cima — por isso a academia tem um dente de
 * 5,00 × 14,00 na frente direita. Era 2,30 (13 m de dente); 2,50 a pedido do Gustavo, 16/10, para
 * folga de SUV com bagageiro. A fachada NÃO mudou: avançar 17 cm para manter os 1.087 m² deixava
 * o pátio de manobra da frente com 4,93 m (< 5) — então a academia perde a faixa de 5,00 × 1,00
 * sobre a rampa e fica com 1.082 m².
 */
const Z_SUBSOLO = -3.2;
/*
 * Lajes do térreo (sobre o subsolo) e do mezanino: protendidas, lisas, SEM VIGAS — 0,30, apoiadas
 * direto nos pilares (Gustavo, 18/10: «deixa registrado laje protendida sem vigas, depois vemos o que
 * fazemos»). É o que vale para os 2,90 livres do subsolo, os 4,70 embaixo do mezanino e os 2,50 da
 * entrada da rampa; com vigas comuns (~0,45 abaixo da laje, vãos de ~9 m) eles cairiam para
 * ~2,45, ~4,25 e ~2,05. ⚠️ A confirmar com o estrutural.
 */
const LAJE_TERREO = 0.3;
/** Altura livre na entrada do subsolo, debaixo do dente da academia. */
const ALTURA_LIVRE_RAMPA = 2.5;
// rampa de 5,00 m, mão dupla (Gustavo, 15/10: «arrume a largura da entrada do estacionamento»)
const RAMPA_X0_BASE = 25,
  RAMPA_COMP = 16,
  RAMPA_LIVRE = (ALTURA_LIVRE_RAMPA + LAJE_TERREO) / (-Z_SUBSOLO / RAMPA_COMP), // 14 m a céu aberto
  // a fachada fica onde o dente de 2,30 (13 m) a punha: a frente (pátio, vagas, calçada) não muda
  RAMPA_LIVRE_FACHADA = (2.3 + LAJE_TERREO) / (-Z_SUBSOLO / RAMPA_COMP);
/*
 * Versão «ampliado» (Gustavo, 15/10: «faça essas opções dentro do projeto» e «esquece a área
 * permeável»): o subsolo avança por baixo da frente até o alinhamento, e a rampa começa logo depois
 * de um patamar de 5 m na entrada — assim ela chega lá embaixo em y 21 e quase todo corredor liga
 * direto na pista. A academia fica igual (1.087 m²); o dente da rampa encolhe e a fachada recua.
 */
const AMPLIADO =
  versao === "ampliado" ||
  versao === "ampliado-frente" ||
  versao === "ampliado-sem-dente" ||
  versao === "ampliado-d750" ||
  versao === "ampliado-d600" ||
  versao === "ampliado-d600-l";
/*
 * Sem dente (Gustavo, 18/10: «por dentro a academia continua com o dente» e «esquece essa versão de
 * subir academia acima do nível da rua»): o piso fica em ±0,00 e a rampa começa no alinhamento, sem o
 * patamar de 5 m — ela passa os 2,50 livres em y 14, e a fachada vai para lá. A academia vira um
 * retângulo de 30,00 × 36,00 (1.080 m²) até os fundos em 50,00. ⚠️ Rampa começando na calçada, sem
 * área de espera, a confirmar no Código de Obras/CET.
 */
const SEM_DENTE = versao === "ampliado-sem-dente";
/*
 * Dente mínimo sem subir nem recuar a academia (Gustavo, 18/10: «qual o dente mínimo que conseguimos
 * chegar sem elevar a academia e sem recuá-la?» e «sim»): o Ampliado com a fachada em 6,50 e a rampa
 * começando no alinhamento, sem patamar.
 * - d750: mantém os 2,50 livres e a laje de 0,30 — dente de 7,50;
 * - d600: 2,30 livres e laje de 0,20 só sobre a rampa (vão de 5 m) — dente de 6,00, o mínimo com a
 *   rampa reta a 20%.
 * ⚠️ Rampa começando na calçada, sem área de espera, a confirmar no Código de Obras/CET.
 */
const D750 = versao === "ampliado-d750",
  // «em L» (Gustavo, 19/10: «faça uma versão do dente de 6,00 porém com mezanino em L igual estava»):
  // o mesmo dente e as mesmas 2 vagas do fim da pista, com o mezanino em L
  D600 = versao === "ampliado-d600" || versao === "ampliado-d600-l";
/*
 * Entrada de 5,50 m livres nas duas «Padrão» (Gustavo, 20/10: «aumentar a largura de entrada do
 * estacionamento para 5,50 livre» — o COE, Anexo I, 8.D, pede 2,75 por sentido, e mão dupla acima
 * de 30 vagas): a parede esquerda da rampa vai para x 24,30; com a parede da divisa (20 cm) ficam
 * 5,50 livres. A pista lá embaixo continua com 5,00 (x 25–30).
 */
const RAMPA_X0 = D600 ? 24.3 : RAMPA_X0_BASE;
const PATAMAR = SEM_DENTE || D750 || D600 ? 0 : 5;
/** Altura livre na entrada e laje do térreo sobre a rampa, nesta versão. */
const LIVRE_ENTRADA = D600 ? 2.3 : ALTURA_LIVRE_RAMPA;
const LAJE_RAMPA = D600 ? 0.2 : LAJE_TERREO;
/*
 * Simulação 5 m à frente (Gustavo, 18/10, aprovada como «confirmado»): a fachada anda 5 m para a
 * rua e a academia guarda a área das versões publicadas — os fundos vêm para a frente o que ela
 * deixa. No Atual o prédio anda inteiro (fundos em 45,00, a rampa anda junto). No Ampliado a rampa
 * fica onde está (começa depois do patamar de 5 m da entrada), o dente encurta e os fundos param
 * em 45,83. O subsolo acaba junto com o prédio: no Ampliado sai a fileira de travadas.
 */
const A_FRENTE = versao === "atual-frente" || versao === "ampliado-frente" || D750 || D600;
/*
 * Quanto a fachada anda: 5 m no Atual (11,60 → 6,60). No Ampliado ela vem até 6,50, onde cabem só as
 * vagas de 5,00 e a calçada de 1,50 — com 5 m (7,92) sobravam 2,92 de calçada (Gustavo, 18/10: «por
 * que esse recuo frontal ficou tão largo?» e «faça para eu ver como fica»).
 */
const FRENTE_AMPLIADO_A_FRENTE = 6.5;
/** Fachada das versões publicadas: a área pedida mais o dente da rampa, contados a partir dos fundos. */
const FRENTE_BASE = AMPLIADO
  ? (30 * FUNDOS_BASE - AREA_ACADEMIA_PEDIDA - (30 - RAMPA_X0_BASE) * (PATAMAR + RAMPA_LIVRE_FACHADA)) / RAMPA_X0_BASE
  : FUNDOS_BASE - (AREA_ACADEMIA_PEDIDA + (30 - RAMPA_X0_BASE) * RAMPA_LIVRE_FACHADA) / 30;
const AVANCO = !A_FRENTE ? 0 : AMPLIADO ? FRENTE_BASE - FRENTE_AMPLIADO_A_FRENTE : 5;
const FRENTE = SEM_DENTE ? r2(PATAMAR + RAMPA_LIVRE) : FRENTE_BASE - AVANCO;
/*
 * Início da rampa a 4,00 m do alinhamento nas duas «Padrão» (Gustavo, 20/10: «e os 4m da rampa de
 * descida?»): o COE, Anexo I, 8.3, manda a rampa de veículo começar a no mínimo 4,00 m do alinhamento
 * (8.3.1: o piso antes dela até 5%; aqui, em nível). Só muda onde ela começa: o PATAMAR das contas de
 * área continua 0, e a academia guarda a área porque os fundos andam (FUNDOS, abaixo).
 */
const INICIO_RAMPA_COE = 4;
const RAMPA_Y0 = AMPLIADO ? (D600 ? INICIO_RAMPA_COE : PATAMAR) : FRENTE;
const RAMPA = { x0: RAMPA_X0, x1: 30, y0: RAMPA_Y0, y1: RAMPA_Y0 + RAMPA_COMP };
const DECLIVIDADE_RAMPA = -Z_SUBSOLO / (RAMPA.y1 - RAMPA.y0);
/** Onde a rampa já passa 2,50 m livres debaixo da laje do térreo: dali para trás, academia por cima. */
const Y_DENTE = r2(RAMPA.y0 + (LIVRE_ENTRADA + LAJE_RAMPA) / DECLIVIDADE_RAMPA);
const TEM_DENTE = Y_DENTE > FRENTE + 1e-6;
/** Onde começa o braço do mezanino: na parede do dente ou, sem dente, onde ela fica no Ampliado recuado. */
const Y_BRACO = TEM_DENTE ? Y_DENTE : 5 + RAMPA_LIVRE;
/** A área da academia nas versões publicadas (o retângulo até o dente e a faixa atrás do dente). */
const AREA_BASE =
  RAMPA_X0_BASE * (FUNDOS_BASE - FRENTE_BASE) + (30 - RAMPA_X0_BASE) * (FUNDOS_BASE - ((AMPLIADO ? PATAMAR : FRENTE_BASE) + RAMPA_LIVRE));
/** Fundos do prédio: na simulação, onde a mesma área fecha com a fachada 5 m à frente. */
const FUNDOS = A_FRENTE ? r2((AREA_BASE + RAMPA_X0 * FRENTE + (30 - RAMPA_X0) * Y_DENTE) / 30) : FUNDOS_BASE;

/*
 * A academia ocupa as duas divisas laterais (x 0–30): com 10 m de pé-direito o prédio passa de 10 m
 * de altura e a zona pede 3 m de recuo lateral, mas o art. 66, II da Lei 16.402 (e o art. 7º do
 * Decreto 57.521) dispensam o recuo na extensão da divisa ocupada por edificação do vizinho — e o
 * cadastro de edificações do GeoSampa (2014) mostra construção encostada nas duas laterais e no
 * fundo — o mesmo vale para o fundo, onde o prédio agora encosta. ⚠️ Depende da análise da
 * Prefeitura, com fotos.
 */
const PROJECAO: Pt[] = TEM_DENTE
  ? [
      [0, FRENTE],
      [RAMPA.x0, FRENTE],
      [RAMPA.x0, Y_DENTE],
      [30, Y_DENTE],
      [30, FUNDOS],
      [0, FUNDOS],
    ]
  : [
      [0, FRENTE],
      [30, FRENTE],
      [30, FUNDOS],
      [0, FUNDOS],
    ];
const AREA_ACADEMIA = area(PROJECAO);

/*
 * Mezanino em L (Gustavo, 18/10: «se usarmos essa parte e mantermos o mesmo tamanho de área do
 * mezanino quanto recua em relação à fachada?» e «pode aplicar»): a parte principal de divisa a
 * divisa, do fundo até a borda da frente, e um braço de 5,00 m na faixa da rampa (x 25–30), da
 * parede do dente até a borda. Os 525 m² ficam: 30·(FUNDOS − yb) + 5·(yb − Y_DENTE) = 525, então a
 * borda recua — 1,38 m no Atual (y 33,88) e 2,70 m no Ampliado (y 35,20); nos dois a borda fica a
 * 22,28 m da fachada.
 */
/*
 * Sem o L no «dente 6,00» (Gustavo, 19/10: «esquece o L»): o mezanino volta a ser uma laje só de
 * divisa a divisa, 30,00 × 17,50 no fundo — a borda vem 2,71 m para a frente (y 26,07) e copa,
 * escritório e DML vão para o canto direito da faixa da frente, abrindo para o cardio.
 */
const MEZ_RETANGULO = versao === "ampliado-d600";
const Y_BORDA_FUNDO = MEZ_RETANGULO
  ? r2(FUNDOS - AREA_MEZANINO_PEDIDA / 30)
  : (30 * FUNDOS - AREA_MEZANINO_PEDIDA - (30 - RAMPA_X0) * Y_BRACO) / RAMPA_X0;
/** A parte principal (de divisa a divisa), do fundo até a borda da frente. */
const PROF_MEZANINO = FUNDOS - Y_BORDA_FUNDO;
const MEZANINO: Pt[] = MEZ_RETANGULO
  ? [
      [0, Y_BORDA_FUNDO],
      [30, Y_BORDA_FUNDO],
      [30, FUNDOS],
      [0, FUNDOS],
    ]
  : [
      [0, Y_BORDA_FUNDO],
      [RAMPA_X0, Y_BORDA_FUNDO],
      [RAMPA_X0, Y_BRACO],
      [30, Y_BRACO],
      [30, FUNDOS],
      [0, FUNDOS],
    ];
const AREA_MEZANINO = area(MEZANINO);
/*
 * Salas do mezanino (Gustavo, 18/10, a lista dele com as medidas):
 * - fundo, 8,00 m: fitness 17,50 × 8,00 deitada ao longo da largura e os dois vestiários de
 *   6,25 × 8,00 (50 m² cada) — 17,50 + 6,25 + 6,25 = 30,00;
 * - corredor de 2,00 m de divisa a divisa, onde abrem as portas;
 * - frente, olhando o vão: o cardio aberto, com a escada chegando nele, e o recovery 7,50 × 4,00 no
 *   canto esquerdo, abrindo no corredor;
 * - o braço sobre o dente (Gustavo: «a copa/dml/escritório nesse canto novo»): as três salas
 *   encostadas na divisa (x 27–30), uma atrás da outra a partir do dente — DML 3 × 2, escritório
 *   3 × 2 e copa 3,00 × 3,33 (os 4,00 × 2,50 dele não cabem com a passagem) — e a passagem de 2,00
 *   junto do guarda-corpo (x 25–27), onde abrem as portas delas.
 */
const Y_SALAS = FUNDOS - 8;
const Y_CORREDOR_MEZ = Y_SALAS - 2;
type SalaMez = {
  k: string;
  nome: string;
  x: number;
  y: number;
  w: number;
  h: number;
  porta: "corredor" | "passagem";
  parede: keyof typeof ESPESSURA_PAREDE;
};
const X_BRACO = RAMPA_X0 + 2;
const SALAS_MEZ: SalaMez[] = [
  // vestiários à esquerda e fitness à direita (Gustavo, 18/10: «troca o lado dos vestiários com a
  // sala fitness no 3d pra eu ver se aprovo»); antes, fitness em x 0–17,50
  { k: "vest_f", nome: "Vestiário feminino", x: 0, y: Y_SALAS, w: 6.25, h: 8, porta: "corredor", parede: "alvenaria" },
  { k: "vest_m", nome: "Vestiário masculino", x: 6.25, y: Y_SALAS, w: 6.25, h: 8, porta: "corredor", parede: "alvenaria" },
  { k: "fitness", nome: "Fitness", x: 12.5, y: Y_SALAS, w: 17.5, h: 8, porta: "corredor", parede: "drywall" },
  // com a escada reta na parede esquerda, o recovery anda 2 m: a escada chega no canto e precisa de
  // passagem até o corredor (no Ampliado a faixa na frente dele tem só 0,80)
  { k: "recovery", nome: "Recovery", x: escada === "reta" ? 2 : 0, y: Y_CORREDOR_MEZ - 4, w: 7.5, h: 4, porta: "corredor", parede: "drywall" },
  ...(MEZ_RETANGULO
    ? // no canto direito da faixa da frente, encostadas na divisa, a copa junto do corredor
      ([
        { k: "dml", nome: "DML", x: 27, y: r2(Y_CORREDOR_MEZ - 10 / 3 - 4), w: 3, h: 2, porta: "passagem", parede: "drywall" },
        { k: "escritorio", nome: "Escritório", x: 27, y: r2(Y_CORREDOR_MEZ - 10 / 3 - 2), w: 3, h: 2, porta: "passagem", parede: "drywall" },
        { k: "copa", nome: "Copa", x: 27, y: r2(Y_CORREDOR_MEZ - 10 / 3), w: 3, h: 10 / 3, porta: "passagem", parede: "drywall" },
      ] as SalaMez[])
    : ([
        { k: "dml", nome: "DML", x: X_BRACO, y: Y_BRACO, w: 3, h: 2, porta: "passagem", parede: "drywall" },
        { k: "escritorio", nome: "Escritório", x: X_BRACO, y: Y_BRACO + 2, w: 3, h: 2, porta: "passagem", parede: "drywall" },
        { k: "copa", nome: "Copa", x: X_BRACO, y: Y_BRACO + 4, w: 3, h: 10 / 3, porta: "passagem", parede: "drywall" },
      ] as SalaMez[])),
];
const CORREDOR_MEZ = { x: 0, y: Y_CORREDOR_MEZ, w: 30, h: 2 };
/** A passagem de 2,00 no braço, ao longo das três salas, junto do guarda-corpo. */
const PASSAGEM_MEZ = MEZ_RETANGULO ? { x: RAMPA_X0, y: Y_BRACO, w: 0, h: 0 } : { x: RAMPA_X0, y: Y_BRACO, w: 2, h: 4 + 10 / 3 };
/** O cardio: o mezanino menos as salas, o corredor e a passagem do braço (aberto, a escada chega nele). */
const AREA_CARDIO =
  AREA_MEZANINO -
  SALAS_MEZ.reduce((t, s) => t + s.w * s.h, 0) -
  CORREDOR_MEZ.w * CORREDOR_MEZ.h -
  PASSAGEM_MEZ.w * PASSAGEM_MEZ.h;
/**
 * Pilares do mezanino: uma linha logo atrás da borda da frente (no cardio), a do canto do braço e,
 * se o braço passar de 9 m (Ampliado), mais um na beira dele depois das salas; outra linha na
 * parede entre o corredor e as salas do fundo. Nas divisas, no fundo e no dente apoia nas paredes.
 */
const PILARES_MEZ: Pt[] = [
  // a linha da frente ladeia a escada, simétrica em torno do meio da fachada (x 12,50): o de x 12
  // ficava no caminho de quem entra no primeiro lance, que sai debaixo da borda
  ...[5, 9.7, 15.3, 20.2].map((x) => [x, Y_BORDA_FUNDO + 0.2] as Pt),
  [RAMPA_X0 + 0.2, Y_BORDA_FUNDO + 0.2],
  ...(!MEZ_RETANGULO && Y_BORDA_FUNDO - Y_BRACO > 9
    ? [[RAMPA_X0 + 0.2, (PASSAGEM_MEZ.y + PASSAGEM_MEZ.h + Y_BORDA_FUNDO) / 2] as Pt]
    : []),
  // nos cantos das salas do fundo (vestiários em 6,25 e 12,50; dois na parede da fitness)
  ...[6.25, 12.5, 18.5, 24.5].map((x) => [x, Y_SALAS] as Pt),
];

/*
 * Escada do térreo ao mezanino, 1,50 m de largura (Gustavo, 18/10: da conversa sobre espaço — 2,40
 * era larga; a mínima depende da lotação na IT 11 dos Bombeiros, ⚠️ a confirmar). 28 espelhos de
 * 17,9 cm e pisos de 28 cm, 13 pisos por lance, patamar em +2,50.
 * - "u": dois lances lado a lado (10 cm entre eles), no meio da fachada (x 12,50), encostados na
 *   borda: sobe pelo da esquerda, que sai debaixo da borda para a frente, vira no patamar (com a
 *   largura da escada, NBR 9077) e volta pelo da direita até a borda. 3,10 × 5,14.
 * - "reta": um lance só de frente para o fundo, encostada na parede esquerda, com patamar de 1,20 no
 *   meio, chegando na borda no canto — 1,50 × 8,48, a menor área; o vão fica inteiro.
 * Antes: reta paralela à borda, 2,40 (16/10); em U com 2,40 (18/10).
 */
const ESCADA_MEZ = (() => {
  const espelhos = 28,
    espelho = Z_MEZANINO / espelhos,
    piso = 0.28,
    larg = 1.5,
    lance = (espelhos / 2 - 1) * piso;
  if (escada === "reta") {
    const patamar = 1.2,
      x0 = 0.25;
    return {
      tipo: "reta" as EscadaMezanino,
      x0,
      /** o pé da escada (o ponto mais perto da fachada) */
      y0: Y_BORDA_FUNDO - 2 * lance - patamar,
      larg,
      vao: 0,
      piso,
      espelho,
      espelhos,
      patamar,
      lance,
      /** onde ela chega na borda */
      xTopo: x0,
      yBorda: Y_BORDA_FUNDO,
      /** largura e fundo que ela ocupa no térreo */
      w: larg,
      h: 2 * lance + patamar,
    };
  }
  const vao = 0.1,
    patamar = larg;
  // centrada no meio da fachada e da borda (x 0–25), não do lote: em x 15 ela parecia 2,50 m para
  // a direita (Gustavo, 18/10: «por que a escada está mais para direita em relação à fachada?»)
  const x0 = RAMPA_X0 / 2 - (2 * larg + vao) / 2;
  return {
    tipo: "u" as EscadaMezanino,
    x0,
    /** a frente do patamar (o ponto da escada mais perto da fachada) */
    y0: Y_BORDA_FUNDO - lance - patamar,
    larg,
    vao,
    piso,
    espelho,
    espelhos,
    patamar,
    lance,
    /** onde a escada chega na borda: o lance da direita */
    xTopo: x0 + larg + vao,
    yBorda: Y_BORDA_FUNDO,
    w: 2 * larg + vao,
    h: lance + patamar,
  };
})();

/* ---------- subsolo ---------- */

/*
 * O subsolo fica debaixo da academia (x 0–30, da fachada aos fundos): no fundo o chão natural está
 * ~2,3 m abaixo do piso dele, e a parede de trás aflora 5,5 m — menos que os 6 m a partir dos
 * quais o art. 68 pede recuo. Fileiras de 2,20 × 4,50 (a medida da Vila Prudente) e corredores de
 * 5,00 paralelos à rua (medidas a partir da fachada, F):
 * - fileira 1 (F a F + 4,5) de frente para o corredor 1;
 * - fileiras 2 e 3, costas com costas: a 2 abre para o corredor 1, a 3 para o 2;
 * - corredor 2, fileiras 4 e 5, corredor 3 (até F + 37,5);
 * - a rampa chega em F + 16 na faixa da direita, que segue até o fundo como pista (x 25–30) e liga
 *   os corredores 2 e 3; o corredor 1 liga ao 2 por uma passagem de 4,60 junto da divisa esquerda,
 *   no lugar das três primeiras vagas das fileiras 2 e 3;
 * - pilares em x 9,00 e 18,10 e na beira da pista (25,00, 30 cm dentro dela), nas linhas que caem
 *   nas fileiras — vãos de ~9 m (Gustavo, 18/10: «também cabem mais vagas se você posicionar
 *   corretamente os pilares»). Eram a cada 3 vagas (6,80 · 13,70 · 20,60 · 24,70) e sobravam ~1,9 m
 *   no fim de cada fileira e ~2 m no começo das que ficam ao lado da passagem; agora cabem 11 vagas
 *   numa fileira cheia (0,20 a 25,00). A academia em cima não tem pilar no meio;
 * - um elevador só, do subsolo ao térreo, sem ligação com o mezanino (Gustavo, 15/10: «preciso
 *   apenas de um elevador que deixe no térreo da academia o mais próximo possível da recepção, e não
 *   nos fundos ligado com o mezanino»), com a escada colada nele — a posição dos dois e a recepção
 *   são as do modelo v6 (18/10, abaixo). As duas vagas mais perto dele são de idoso.
 */
/** Frente do subsolo: a fachada (atual) ou o alinhamento, com 30 cm de parede (ampliado). */
/*
 * Recuo de frente no subsolo (Gustavo, 20/10: um arquiteto disse que o subsolo precisa de 5 m de
 * recuo da rua; conferido na LPUOS — o art. 65 manda recuar a edificação, e o art. 68 só dispensa o
 * subsolo dos recuos laterais e de fundo; em ZM o de frente é 5 m, Quadro 3): nas duas «Padrão» a
 * contenção da rua sai do alinhamento e fica em y 5,00–5,40. A fileira 1, que ficava inteira no
 * recuo, sai; o corredor 1 encosta na contenção.
 */
const RECUO_SUBSOLO = D600;
/*
 * Fundo aberto nas duas «Padrão» (Gustavo, 20/10): a parede do fundo do subsolo sai e fica um
 * guarda-corpo na beira da laje — o chão natural atrás está abaixo do piso do subsolo. O pátio
 * pavimentado até o fundo do lote, com as travadas nele, saiu no mesmo dia («tire a pavimentação
 * dos fundos, apenas deixe aberto o estacionamento nos fundos»): a faixa de trás volta a ser terra.
 */
const FUNDO_ABERTO = D600;
// sem dente a fachada anda 1,08 para trás: o subsolo começa 1,08 atrás também, para o núcleo ficar
// 1,38 atrás da fachada como no Ampliado recuado (a fileira de travadas ainda cabe)
const Y_SUBSOLO = SEM_DENTE ? r2(FRENTE - 12.62) : RECUO_SUBSOLO ? RECUO_FRONTAL + 0.4 : AMPLIADO ? 0.3 : FRENTE;
/** A fileira 1 (encostada na parede da frente): no recuo, ela sai e o corredor 1 encosta na contenção. */
const TEM_F1 = !RECUO_SUBSOLO;
// ampliado: mais uma fileira livre (f6, de frente para o corredor 3) e uma travada atrás dela (f7)
const FILEIRAS = Object.fromEntries(
  Object.entries({ f1: 0, c1: 4.5, f2: 9.5, f3: 14, c2: 18.5, f4: 23.5, f5: 28, c3: 32.5, f6: 37.5, f7: 42 }).map(
    ([k, d]) => [k, r2(Y_SUBSOLO + d - (TEM_F1 ? 0 : 4.5))],
  ),
) as Record<"f1" | "c1" | "f2" | "f3" | "c2" | "f4" | "f5" | "c3" | "f6" | "f7", number>;
const F = FILEIRAS;
const PROF_VAGA = 4.5;
/** A fileira de travadas do Ampliado só existe se couber antes da parede do fundo (na simulação, não). */
const TEM_F7 = AMPLIADO && F.f7 + PROF_VAGA <= FUNDOS - 0.2 + 1e-6;
/*
 * A passagem da esquerda (liga os corredores 1 e 2) tem 4,60 a partir da divisa — 4,40 livres da
 * parede (Gustavo, 18/10: «aqui não caberia +2 vagas?»): com 5,00 a primeira vaga das fileiras 2 e
 * 3 acabava em 7,20 e sobravam 1,80 até o pilar de x 9,00; com 4,60 cabem duas antes dele.
 * ⚠️ 4,40 para mão dupla é apertado (dois carros a 1,80 + folga): pode virar sentido único.
 */
const PASSAGEM = 4.6;
/** Largura da passagem da esquerda (liga os corredores 1 e 2). */
const PASSAGEM_X = PASSAGEM;
const COLUNAS_PILAR = [9.0, 18.1, 25.0];
/** Onde as vagas de uma fileira podem ir: da parede esquerda (0,20) até a beira da pista (25,00). */
const X_VAGAS = [0.2, 25.0] as const;
/** Onde as vagas de uma fileira acabam: na beira da pista ou, ao lado da rampa, na parede dela (20 cm). */
const xFim = (y: number) => (D600 && y < RAMPA.y1 - 1e-6 ? Math.min(X_VAGAS[1], r2(RAMPA_X0 - 0.2)) : X_VAGAS[1]);
const LINHAS_PILAR = [
  // no recuo o corredor 1 encosta na contenção: a parede faz o papel da linha da frente
  ...(TEM_F1 ? [r2(F.c1 - 0.3)] : []),
  F.f2,
  r2(F.c2 - 0.3),
  F.f4,
  r2(F.c3 - 0.3),
  ...(AMPLIADO ? [r2(F.f7 - 0.3)] : []),
];
/**
 * A fileira do núcleo (escada + elevador): a da fachada. No atual é a fileira 1; no ampliado, a 3
 * (y 14,30), a primeira que fica debaixo da academia e abre para um corredor ligado à pista. No
 * Ampliado 5 m à frente a escada (1,38 atrás da fachada, y 9,30) cairia 0,50 dentro do corredor 1:
 * o núcleo recua até a fileira 2 (y 9,80), de frente para o corredor 1, e a recepção cresce.
 */
const LINHA_NUCLEO = AMPLIADO ? ([F.f2, F.f3].find((y) => y >= FRENTE + 1.38 - 1e-6) ?? F.f3) : F.f1;
/*
 * Recepção e núcleo (escada + elevador do subsolo ao térreo) do modelo «Merces-ajustes-v6.glb»
 * (Gustavo, 18/10: «use a parte da recepção/subsolo e posicionamento da escada e elevador do subsolo
 * para o térreo»). O modelo foi desenhado sobre o Ampliado (fachada em y 12,92); as medidas abaixo
 * são as dele, contadas a partir da fachada — o térreo fica igual nas duas versões:
 * - elevador de 2,20 × 2,40 (x 18,75–20,95), a porta virada para a frente nos dois pisos — no
 *   térreo ela abre na recepção, antes das catracas;
 * - escada em U, aberta (guarda-corpo de vidro, sem caixa), 2,50 × 4,28 (x 20,95–23,45), colada à
 *   direita do elevador: sobe do subsolo pelo lance da esquerda em direção ao fundo (7 espelhos),
 *   patamar de 1,20 no fundo (−1,96) e volta pelo lance da direita (11 espelhos), chegando na
 *   recepção de frente para a fachada, 1,38 m atrás dela. No Ampliado é a linha da fileira 3.
 * - no subsolo, um hall na frente do elevador e da escada, ligado ao corredor por uma passagem de
 *   1,55 m ao lado da escada.
 * Recepção menor (Gustavo, 18/10: «a área da recepção ficou grande … do elevador até a catraca
 * poderíamos diminuir» e «se movermos [elevador e escada] e deixarmos 30 cm da catraca?»): o núcleo
 * anda 2,27 m para a esquerda e fica a 30 cm da última catraca (x 16,48). No subsolo, os 3,82 m que
 * sobram até a parede da rampa viram a passagem de 1,55 e uma vaga nova encostada na rampa — assim
 * nenhuma vaga se perde (o Gustavo: «ajustando o pilar não perco vagas?»).
 */
/** Onde a última catraca acaba (o elevador fica 30 cm depois dela). */
const X_FIM_CATRACAS = 16.18;
/*
 * No Atual o subsolo começa na própria fachada e a fileira da frente tem 4,50: com as medidas do
 * modelo (desenhado sobre o Ampliado) o elevador passava 0,96 e a escada 1,16 para dentro do
 * corredor 1, que ficava com 3,84 e matava 3 vagas da fileira 2 (Gustavo, 18/10: «por que o
 * elevador está invadindo a pista na versão atual?» e «sim»). No Atual o núcleo fica dentro da
 * fileira: escada com lances de 9 + 9 espelhos e patamar de 1,04 (a largura de cada lance, 1,02),
 * 3,28 de fundo, de +1,20 a +4,48 da fachada; elevador de +2,08 a +4,48. O Ampliado fica como o modelo.
 */
// no Ampliado a escada começa na linha da fileira do núcleo (1,38 atrás da fachada no modelo) e o
// elevador 1,68 atrás dela
const ELEVADOR = { x: r2(X_FIM_CATRACAS + 0.3), y: r2(AMPLIADO ? LINHA_NUCLEO + 1.68 : FRENTE + 2.08), w: 2.2, h: 2.4, caixa: 2.4 };
const ESCADA = AMPLIADO
  ? { x: r2(ELEVADOR.x + ELEVADOR.w), y: r2(LINHA_NUCLEO), w: 2.5, h: 4.28, espelhos: 18, lanceA: 7, piso: 0.28, patamar: 1.2 }
  : { x: r2(ELEVADOR.x + ELEVADOR.w), y: r2(FRENTE + 1.2), w: 2.5, h: 3.28, espelhos: 18, lanceA: 9, piso: 0.28, patamar: 1.04 };
/** A passagem do hall até o corredor, ao lado da escada, e a vaga nova entre ela e a parede da rampa. */
const PASSAGEM_HALL = { x: r2(ESCADA.x + ESCADA.w), w: 1.55 };
const X_VAGA_RAMPA = r2(PASSAGEM_HALL.x + PASSAGEM_HALL.w + 0.02);
/** O núcleo inteiro (elevador, escada e a passagem), que a fileira dele não pode ocupar. */
const NUCLEO = { x: ELEVADOR.x, y: ESCADA.y, w: PASSAGEM_HALL.x + PASSAGEM_HALL.w - ELEVADOR.x, h: ESCADA.h };
const FUNDO_NUCLEO = ESCADA.y + ESCADA.h;
/** Onde o hall do subsolo começa: a parede da frente (atual) ou o começo da fileira 3 (ampliado). */
const Y_HALL = AMPLIADO ? LINHA_NUCLEO : r2(Y_SUBSOLO + 0.2);
/*
 * No Atual o elevador e a escada passam 1,16 m da fileira 1 e entram no corredor 1: ali o corredor
 * fica com 3,84 m, pouco para manobrar — as vagas da fileira 2 de frente para eles saem, e a que
 * ficava logo depois anda até a beira da escada (x 21,20).
 */
const INVADE_C1 = !AMPLIADO && FUNDO_NUCLEO > F.c1;
const X_FIM_ESCADA = ESCADA.x + ESCADA.w;

/**
 * As vagas de uma fileira: de 2,20 em 2,20 da esquerda para a direita dentro de cada trecho livre,
 * pulando os pilares que caem nela (os das linhas dentro da faixa da fileira).
 */
function colunas(y: number, trechos: [number, number][]) {
  const pilares = LINHAS_PILAR.some((l) => l >= y - 1e-6 && l < y + PROF_VAGA - 1e-6)
    ? COLUNAS_PILAR.map((x) => [x, x + 0.3] as [number, number])
    : [];
  const xs: number[] = [];
  for (const [a, b] of trechos) {
    let x = a;
    while (x + 2.2 <= b + 1e-6) {
      const p = pilares.find(([p0, p1]) => x < p1 - 1e-6 && x + 2.2 > p0 + 1e-6);
      if (p) {
        x = p[1];
        continue;
      }
      xs.push(r2(x));
      x += 2.2;
    }
  }
  return xs;
}
/*
 * A recepção do modelo, entre a fachada e as catracas (x a partir da divisa esquerda, y a partir da
 * fachada): vidro de 1,10 nas duas pontas (x 10,10 e na beira da escada), o balcão de 3,26 m à
 * esquerda (frente em +3,08) com o armário de apoio atrás, três catracas à direita dele (uma
 * passagem comum de 0,65 e uma larga de 1,05, para PNE) e 30 cm de vidro até o elevador (+4,28).
 * Sem sofá de espera (Gustavo, 18/10: «tire o sofá também»; antes ficava junto do vidro da
 * esquerda, x 10,20–11,06).
 */
const RECEPCAO = {
  x0: 10.1,
  x1: ESCADA.x + ESCADA.w,
  balcao: { x0: 10.62, x1: 13.88, y: 3.08, prof: 0.6 },
  apoio: { x0: 10.82, x1: 13.68, y: 4.88, prof: 0.52 },
  catracas: [13.88, 14.73, 15.98],
  yCatracas: 3.68,
  profCatraca: 1.2,
  yFechamento: 4.28,
};
/** Área da recepção: da fachada até o balcão, as catracas, o vidro, o elevador e a escada. */
const AREA_RECEPCAO = area([
  [RECEPCAO.x0, FRENTE],
  [RECEPCAO.x1, FRENTE],
  [RECEPCAO.x1, ESCADA.y],
  [ESCADA.x, ESCADA.y],
  [ESCADA.x, ELEVADOR.y],
  [ELEVADOR.x, ELEVADOR.y],
  [ELEVADOR.x, FRENTE + RECEPCAO.yFechamento],
  [RECEPCAO.catracas[0], FRENTE + RECEPCAO.yFechamento],
  [RECEPCAO.catracas[0], FRENTE + RECEPCAO.yCatracas],
  [RECEPCAO.balcao.x1, FRENTE + RECEPCAO.yCatracas],
  [RECEPCAO.balcao.x1, FRENTE + RECEPCAO.balcao.y],
  [RECEPCAO.x0, FRENTE + RECEPCAO.balcao.y],
]);

const e = (type: Elemento["type"], kind: string, x: number, y: number, w: number, h: number): Elemento => ({
  type,
  kind,
  x,
  y,
  w,
  h,
});
const vaga = (kind: string, x: number, y: number) => e("vaga", kind, x, y, 2.2, PROF_VAGA);
/** Uma fileira de vagas: as colunas que `usa` deixa, menos as do núcleo, se for a fileira dele. */
/** Os trechos livres de uma fileira: a passagem da esquerda (fileiras 2 e 3), o núcleo e a vaga ao lado da rampa. */
function trechos(y: number): [number, number][] {
  const x0 = y === F.f2 || y === F.f3 ? PASSAGEM : X_VAGAS[0];
  if (y === LINHA_NUCLEO) return [[x0, NUCLEO.x]];
  // no Atual o elevador e a escada entram no corredor 1: a fileira 2 não usa o trecho na frente deles
  if (INVADE_C1 && y === F.f2) return [[x0, ELEVADOR.x], [X_FIM_ESCADA, xFim(y)]];
  return [[x0, xFim(y)]];
}
/** As duas vagas da fileira do núcleo mais perto do elevador são de idoso. */
const IDOSO_F1 = colunas(LINHA_NUCLEO, trechos(LINHA_NUCLEO))
  .sort((a, b) => Math.abs(a - ELEVADOR.x) - Math.abs(b - ELEVADOR.x))
  .slice(0, 2);
const fileira = (y: number) =>
  colunas(y, trechos(y)).map((x) => vaga(y === LINHA_NUCLEO && IDOSO_F1.includes(x) ? "idoso" : "comum", x, y));
/** O hall do subsolo: na frente do elevador e da escada, e a passagem de 1,55 até o corredor. */
// na fileira 3 o corredor fica atrás (o 2); na fileira 2 (Ampliado 5 m à frente) o hall da frente
// do elevador já encosta no corredor 1, e a passagem ao lado da escada não precisa ir a lugar nenhum
const Y_CORREDOR_HALL = AMPLIADO ? (LINHA_NUCLEO === F.f3 ? F.c2 : ESCADA.y) : F.c1;
/** O corredor em que o hall do subsolo desemboca. */
const CORREDOR_HALL = AMPLIADO && LINHA_NUCLEO === F.f3 ? 2 : 1;
const HALL: Elemento[] = [
  e("ambiente", "hall", NUCLEO.x, Y_HALL, NUCLEO.w, ESCADA.y - Y_HALL),
  e("ambiente", "hall", NUCLEO.x, ESCADA.y, ESCADA.x - NUCLEO.x, ELEVADOR.y - ESCADA.y),
  e("ambiente", "hall", PASSAGEM_HALL.x, ESCADA.y, PASSAGEM_HALL.w, Y_CORREDOR_HALL - ESCADA.y),
].filter((x) => x.w > 0.01 && x.h > 0.01);

const SUBSOLO: Elemento[] = [
  // a pista: da rampa até o fundo, na faixa da direita
  e("acesso", "", 25, RAMPA.y1, 5, F.c3 + 5 - RAMPA.y1),
  ...(INVADE_C1
    ? [
        e("corredor", "", 0, F.c1, ELEVADOR.x, 5),
        e("corredor", "", ELEVADOR.x, FUNDO_NUCLEO, X_FIM_ESCADA - ELEVADOR.x, F.c1 + 5 - FUNDO_NUCLEO),
        e("corredor", "", X_FIM_ESCADA, F.c1, RAMPA.x0 - X_FIM_ESCADA, 5),
      ]
    : [e("corredor", "", 0, F.c1, RAMPA.x0, 5)]),
  e("corredor", "", 0, F.c2, 25, 5),
  e("corredor", "", 0, F.c3, 25, 5),
  e("corredor", "", 0, F.f2, PASSAGEM, F.c2 - F.f2),
  ...(TEM_F1 ? fileira(F.f1) : []),
  // a vaga da fileira do núcleo entre a passagem e a parede da rampa (se a rampa larga deixar)
  ...(X_VAGA_RAMPA + 2.2 <= xFim(LINHA_NUCLEO) + 1e-6 ? [vaga("comum", X_VAGA_RAMPA, LINHA_NUCLEO)] : []),
  ...fileira(F.f2),
  ...fileira(F.f3),
  ...fileira(F.f4),
  ...fileira(F.f5),
  ...(AMPLIADO ? fileira(F.f6) : []),
  // «dente 6,00» (Gustavo, 19/10: «coloque 2 vagas aqui»): no fim da pista, atrás do corredor 3, duas
  // vagas na faixa da direita (x 25,30–29,70), na linha da fileira 6, de frente para o corredor
  ...(D600 ? [vaga("comum", 25.3, F.f6), vaga("comum", 27.5, F.f6)] : []),
  // travadas: atrás da fileira 6, uma atrás de cada livre (cada uma depende da da frente sair)
  ...(TEM_F7 ? colunas(F.f6, trechos(F.f6)).map((x) => vaga("presa", x, F.f7)) : []),
  // com o fundo aberto, também atrás das duas do fim da pista
  e("ambiente", "escada", ESCADA.x, ESCADA.y, ESCADA.w, ESCADA.h),
  e("ambiente", "elevador", ELEVADOR.x, ELEVADOR.y, ELEVADOR.w, ELEVADOR.h),
  ...HALL,
  // o pilar que cairia no elevador ou na escada sai (o poço de concreto e a escada fazem o papel
  // dele); os da beira da pista ficam 30 cm dentro dela (x 25,00–25,30) — ao lado da rampa não
  // precisa, a parede dela faz o papel
  ...COLUNAS_PILAR.flatMap((x) => LINHAS_PILAR.map((y) => e("pilar", "", x, y, 0.3, 0.3)))
    .filter((p) => !(p.x >= RAMPA_X0 - 1e-6 && p.y < RAMPA.y1 && p.y + p.h > RAMPA.y0))
    .filter(
      (p) =>
        !(p.x < X_FIM_ESCADA && p.x + p.w > ELEVADOR.x && p.y < ESCADA.y + ESCADA.h + 0.05 && p.y + p.h > ESCADA.y - 0.05),
    ),
];

/*
 * Térreo, na frente da academia (Gustavo, 15/10: «não é obrigatório esse jardim. tire, coloque as
 * vagas a 1,5 m da academia respeitando o recuo de passagem de pedestres frontal de 1,5 m fazendo
 * uma faixa»), da rua para a fachada:
 * - o pátio de manobra (y 0 até as vagas), aberto para a calçada (os balizadores saíram a pedido do
 *   Gustavo, 15/10); o acesso de 5,00 m na divisa direita é o mesmo da rampa;
 * - 10 vagas de 2,20 × 5,00, de frente para a academia, 5 de cada lado da faixa de pedestre;
 * - a calçada de 1,50 m ao longo da fachada;
 * - a faixa de pedestre (1,50 m), da calçada da rua até a porta, atravessando o pátio e as vagas.
 */
/*
 * Na simulação 5 m à frente não cabe o pátio (5 + 5 + 1,50 = 11,50 > 6,60): as vagas encostam no
 * alinhamento e entram direto da rua, como a fileira da rua da Vila Prudente; a calçada ao longo da
 * fachada fica com o que sobra (1,60 no Atual, 2,92 no Ampliado). ⚠️ 27 dos 30 m de testada com
 * guia rebaixada (22 m de vagas + 5 m do acesso): a confirmar com a Prefeitura/CET.
 */
const PROF_VAGA_RUA = 5;
const CALCADA_FACHADA = A_FRENTE ? r2(FRENTE - PROF_VAGA_RUA) : 1.5;
const Y_VAGAS_RUA = r2(FRENTE - CALCADA_FACHADA - PROF_VAGA_RUA);
const PORTA = { x: 11.5, w: 1.5 };
const N_RUA = 10;
const TERREO: Elemento[] = [
  e("acesso", "", RAMPA.x0, 0, RAMPA.x1 - RAMPA.x0, RAMPA.y0),
  ...(Y_VAGAS_RUA > 0.01 ? [e("corredor", "patio", 0, 0, RAMPA.x0, Y_VAGAS_RUA)] : []),
  e("pedestre", "calcada", 0, FRENTE - CALCADA_FACHADA, RAMPA.x0, CALCADA_FACHADA),
  e("pedestre", "", PORTA.x, 0, PORTA.w, FRENTE - CALCADA_FACHADA),
  ...Array.from({ length: N_RUA }, (_, i) =>
    e(
      "vaga",
      i === 0 || i === N_RUA - 1 ? "idoso" : "comum",
      i < 5 ? 0.5 + 2.2 * i : PORTA.x + PORTA.w + 2.2 * (i - 5),
      Y_VAGAS_RUA,
      2.2,
      PROF_VAGA_RUA,
    ),
  ),
];

/*
 * Totem, portal e sinalização (pendência de 18/10: «totem ao lado esquerdo / portal de entrada /
 * sinalização do subsolo inspirado em Vila Prudente»), na simulação 5 m à frente:
 * - totem: o da Vila Prudente (preto, 7,00 de altura, 0,40 × 1,60, perpendicular à rua, as duas
 *   faces iguais), na quina esquerda, encostado na divisa, na sobra de 0,50 antes da 1ª vaga; em cima
 *   a academia, embaixo o estacionamento no subsolo (aqui não há farmácia);
 * - portal: o B da Vila Prudente (poste só, na divisa direita, braço sobre o acesso, 5,30), com a
 *   placa da academia e, no lugar da da farmácia, a altura máxima de 2,50 da entrada do subsolo;
 * - no subsolo, uma placa suspensa no hall: elevador, escada e academia.
 */
// desligados por enquanto (Gustavo, 18/10: «pode tirar o totem e o portal por enquanto»): o desenho
// fica na cena e no croqui; para voltar, é só ligar aqui
const COM_TOTEM_E_PORTAL = false;
const TOTEM = A_FRENTE && COM_TOTEM_E_PORTAL ? { x0: 0.05, x1: 0.45, y0: 0.3, y1: 1.9, alt: 7 } : null;
const PORTAL =
  A_FRENTE && COM_TOTEM_E_PORTAL ? { x0: RAMPA.x0, x1: RAMPA.x1, y0: 0.25, y1: 0.55, alt: 5.3, livre: 3.4 } : null;

/* ---------- números ---------- */


function contarVagas() {
  const sub = SUBSOLO.filter((x) => x.type === "vaga" && x.kind !== "presa"),
    travadas = SUBSOLO.filter((x) => x.type === "vaga" && x.kind === "presa"),
    rua = TERREO.filter((x) => x.type === "vaga");
  return {
    total: sub.length + rua.length,
    subsolo: sub.length,
    travadas: travadas.length,
    rua: rua.length,
    idoso: [...sub, ...rua].filter((x) => x.kind === "idoso").length,
  };
}

/** Área do subsolo: de divisa a divisa, da frente dele (fachada ou alinhamento) até os fundos. */
const AREA_SUBSOLO = 30 * (FUNDOS - Y_SUBSOLO);
/** Computável: a academia e o mezanino (a garagem do subsolo é não computável em ZM, art. 62, III). */
const AREA_CONSTRUIDA = AREA_ACADEMIA + AREA_MEZANINO;
const CONTRAPARTIDA = calcularOutorga(AREA_TERRENO, AREA_CONSTRUIDA, ZONA.caBasico, OUTORGA);
/** O que fica em terra: só a sobra do fundo, à esquerda (a frente inteira virou pátio e vagas). */
const AREA_FUNDO = AREA_TERRENO - 30 * FUNDOS;
const AREA_PERMEAVEL = AREA_FUNDO;
/**
 * Permeabilidade mínima com a redução do art. 81, § 2º (lote > 500 m², fora de ZEPAM/ZPDS): até a
 * metade dos 20%, desde que a pontuação da Quota Ambiental suba na mesma proporção.
 */
const PERMEAVEL_MINIMO = (ZONA.permeabilidade / 2) * AREA_TERRENO;
const REDUCAO_PERMEAVEL = 1 - AREA_PERMEAVEL / (ZONA.permeabilidade * AREA_TERRENO);
const QA_EXIGIDA = ZONA.qaMinimo * (1 + Math.max(0, REDUCAO_PERMEAVEL));
/*
 * Fluxo de carros (estimativa, 15/10). Entrada e saída únicas: o acesso de 5,00 m na divisa direita,
 * mão dupla (faixa de entrada à direita de quem entra, a de saída à esquerda), que serve o pátio da
 * frente e a rampa. Tudo é mão dupla — rampa, pista e corredores têm 5,00 m; os corredores terminam
 * na parede esquerda (o carro entra, estaciona de frente e sai de ré para o corredor).
 * Demanda no pico: todas as vagas giram com permanência média de 1h15 (uma sessão de academia);
 * capacidade: uma faixa de rampa reta de garagem passa folgado um carro a cada 12 s (300/h), valor
 * conservador.
 */
const PERMANENCIA_H = 1.25;
const CAPACIDADE_FAIXA_H = 300;
const ESTRADA = { x: (RAMPA.x0 + RAMPA.x1) / 2 };
const FLUXO = (() => {
  const n = contarVagas();
  const porHora = (v: number) => Math.round(v / PERMANENCIA_H);
  // caminhos dentro do subsolo, do pé da rampa (meio da pista) até a vaga mais longe de cada corredor
  const meio = (c: number) => c + 2.5;
  const pe = RAMPA.y1;
  const vagaMaisLonge = (y0: number, y1: number, maisLonge: (a: Elemento, b: Elemento) => number) =>
    SUBSOLO.filter((v) => v.type === "vaga" && (v.y === y0 || v.y === y1)).sort(maisLonge)[0];
  const xc = (v: Elemento) => v.x + v.w / 2;
  const vc2 = vagaMaisLonge(F.f3, F.f4, (a, b) => xc(a) - xc(b));
  const vc3 = vagaMaisLonge(F.f5, F.f6, (a, b) => xc(a) - xc(b));
  const vc1 = vagaMaisLonge(TEM_F1 ? F.f1 : F.f2, F.f2, (a, b) => xc(b) - xc(a));
  const ate = {
    c2: Math.abs(meio(F.c2) - pe) + (ESTRADA.x - xc(vc2)),
    c3: Math.abs(meio(F.c3) - pe) + (ESTRADA.x - xc(vc3)),
    // pela passagem da esquerda: corredor 2 até ela, sobe até o corredor 1 e volta para a direita
    c1: Math.abs(meio(F.c2) - pe) + (ESTRADA.x - PASSAGEM / 2) + (meio(F.c2) - meio(F.c1)) + (xc(vc1) - PASSAGEM / 2),
  };
  return {
    entradasHora: porHora(n.total),
    saidasHora: porHora(n.total),
    rampaHora: porHora(n.subsolo),
    patioHora: porHora(n.rua),
    capacidadeHora: CAPACIDADE_FAIXA_H,
    ocupacao: porHora(n.total) / CAPACIDADE_FAIXA_H,
    /** da rua até o pé da rampa: o acesso na frente e a rampa */
    entradaAteSubsolo: RAMPA.y1,
    ate,
  };
})();
/** Afloramento: do chão natural no canto de trás mais baixo até o térreo. */
const AFLORAMENTO = -terreno(0, FUNDOS);

function numeros(): [string, string][] {
  const n = contarVagas();
  return [
    ["Terreno", m2(AREA_TERRENO)],
    ["Academia (térreo)", m2(AREA_ACADEMIA)],
    ["Mezanino", m2(AREA_MEZANINO)],
    ["Academia + mezanino", m2(AREA_CONSTRUIDA)],
    ["Subsolo", m2(AREA_SUBSOLO)],
    ["Vagas", String(n.total)],
    ["· de frente para a rua", String(n.rua)],
    ["· no subsolo", String(n.subsolo)],
    ...(n.travadas ? ([["· travadas (subsolo)", String(n.travadas)]] as [string, string][]) : []),
    linhaNumeros(CONTRAPARTIDA, OUTORGA),
    ["Pé-direito", "10,00 m"],
    ["Piso do mezanino", "+5,00"],
    ["Piso do subsolo", "−3,20"],
    ["Cobertura / platibanda", "+10,00 / +11,80"],
  ];
}


function medidas(): Medidas {
  const n = contarVagas();
  const to = AREA_ACADEMIA / AREA_TERRENO,
    ca = AREA_CONSTRUIDA / AREA_TERRENO;
  return {
    terreno: [
      "Terreno",
      [
        ["Testada", "30,00 m", "20,00 do 851 + 10,00 do 847, Rua Nossa Senhora das Mercês"],
        ["Divisa esquerda", "53,00 m", "matrícula 141.610"],
        ["Divisa direita", "50,00 m", "matrícula 25.016"],
        ["Área", m2(AREA_TERRENO), "1.048 m² (141.610) + 506 m² (25.016) · GeoSampa: 527 + 521 + 506"],
        [
          "Desnível",
          "~5 m",
          "cai da rua para o fundo: 789 na testada, 784 no fundo (curvas do GeoSampa, 1:1.000) · ±0,00 = 789,20 · confirmar com levantamento",
        ],
        ["Zona", "ZM", "PA 6 · MQU · via local (GeoSampa, 02/10)"],
      ],
    ],
    recuos: [
      "Recuos e índices",
      [
        [
          "Frontal",
          `${metros(FRENTE)} m`,
          A_FRENTE
            ? `${metros(AVANCO)} mais perto da rua que a versão recuada (${metros(FRENTE_BASE)}): sem pátio de manobra — 10 vagas entrando direto da rua, a calçada de ${metros(CALCADA_FACHADA)} ao longo da fachada e o acesso de 5,00 m · ⚠️ guia rebaixada em 27 dos 30 m de testada, a confirmar com a Prefeitura/CET`
            : "o prédio encostado no fundo; na frente, o pátio de manobra, 10 vagas a 1,50 m da academia, a calçada de 1,50 ao longo da fachada e o acesso de 5,00 m",
        ],
        [
          "Laterais",
          "0 (encostado)",
          "⚠️ o prédio passa de 10 m e a zona pede 3 m; dispensa pelo art. 66, II (vizinho encostado na divisa, GeoSampa 2014) — depende da Prefeitura. Com 3 m caberiam ~1.047 m²",
        ],
        A_FRENTE
          ? [
              "Fundos",
              `${metros(FUNDOS_BASE - FUNDOS)} m`,
              FUNDO_ABERTO
                ? `na divisa direita; ${metros(fundoEm(0) - FUNDOS)} m na esquerda (o fundo do lote é inclinado) · o prédio para em y ${metros(FUNDOS)} e a faixa de trás fica em terra · o subsolo abre para ela (sem parede, guarda-corpo na beira)`
                : `na divisa direita; ${metros(fundoEm(0) - FUNDOS)} m na esquerda (o fundo do lote é inclinado) · o prédio para em y ${metros(FUNDOS)} e a faixa de trás fica em terra`,
            ]
          : [
              "Fundos",
              "0 (encostado)",
              `⚠️ na divisa direita; a 3,00 m na esquerda (o fundo do lote é inclinado) · mesma dispensa do art. 66, II (vizinho do fundo encostado, GeoSampa 2014)`,
            ],
        ["Taxa de ocupação", virgula(to), `${m2(AREA_ACADEMIA)} de projeção · máx. 0,70 (${m2(ZONA.to * AREA_TERRENO)})`],
        [
          "Coef. de aproveitamento",
          virgula(ca),
          `${m2(AREA_CONSTRUIDA)} computáveis (academia + mezanino; garagem fora) · básico 1 (${m2(AREA_TERRENO)}) · máx. 2`,
        ],
        ...linhasMedidas(AREA_TERRENO, AREA_CONSTRUIDA, ZONA.caBasico, OUTORGA),
        [
          "Permeabilidade",
          m2(AREA_PERMEAVEL),
          AREA_PERMEAVEL >= PERMEAVEL_MINIMO
            ? `${FUNDO_ABERTO ? "" : "⚠️ "}${virgula((AREA_PERMEAVEL / AREA_TERRENO) * 100, 1)}% (a faixa de trás do prédio, em terra): acima do mínimo de 10% (${m2(PERMEAVEL_MINIMO)}) que o art. 81, § 2º deixa com Quota Ambiental maior, abaixo dos 20% (${m2(ZONA.permeabilidade * AREA_TERRENO)}) — a QA exigida sobe para ${virgula(QA_EXIGIDA)}`
            : `⚠️ ${virgula((AREA_PERMEAVEL / AREA_TERRENO) * 100, 1)}% (só a sobra do fundo; o jardim da frente saiu a pedido do Gustavo, 15/10): abaixo dos 20% (${m2(ZONA.permeabilidade * AREA_TERRENO)}) e do mínimo de 10% (${m2(PERMEAVEL_MINIMO)}) que o art. 81, § 2º deixa com Quota Ambiental maior — a resolver (pátio e vagas em piso semipermeável sobre solo natural, a validar com a Prefeitura)`,
        ],
      ],
    ],
    alturas: [
      "Alturas",
      [
        ["Subsolo", "3,20 m", "piso em −3,20 · livre 2,90 até o fundo da laje do térreo"],
        [
          "Lajes",
          "protendidas",
          "térreo e mezanino: 0,30, lisas, sem vigas, apoiadas direto nos pilares — é o que garante os 2,90 do subsolo, os 4,70 embaixo do mezanino e os 2,50 da entrada · com vigas comuns cairiam para ~2,45 / ~4,25 / ~2,05 · ⚠️ a confirmar com o estrutural",
        ],
        ["Térreo", "10,00 m", "pé-direito livre da academia, até o fundo da cobertura"],
        ["Mezanino", "+5,00", "livre 4,70 embaixo e 5,00 em cima"],
        ["Platibanda", "1,80 m", "esconde o telhado · topo em +11,80"],
        ["Altura total", "11,80 m", `do térreo · ${metros(Z_PLATIBANDA + AFLORAMENTO)} m do chão natural no fundo · gabarito da zona: 28 m`],
      ],
    ],
    ct: [
      "Construção · térreo",
      [
        ["Academia", m2(AREA_ACADEMIA), `30,00 m de largura (divisa a divisa) × ${metros(FUNDOS - FRENTE)} m · recepção dentro`],
        [
          "Recepção",
          m2(AREA_RECEPCAO),
          "atrás da porta, entre vidros de 1,10 (13,35 m de um ao outro): balcão de 3,26 m com armário de apoio, 3 catracas (passagem comum e uma larga, PNE) · o elevador e a escada do subsolo chegam nela, antes das catracas",
        ],
        TEM_DENTE
          ? ["Dente da rampa", `${metros(RAMPA.x1 - RAMPA.x0)} × ${metros(Y_DENTE - FRENTE)} m`, "na frente direita, onde a rampa ainda está a céu aberto"]
          : ["Dente da rampa", "nenhum", "a rampa começa na calçada e passa por baixo da fachada com 2,50 livres; a academia é um retângulo de divisa a divisa"],
        ["Fachada", "vidro", TEM_DENTE ? "na frente, de divisa a divisa até o dente, 10 m de altura" : "de divisa a divisa (30 m), 10 m de altura · a boca da rampa passa por baixo dela"],
        ...(TOTEM && PORTAL
          ? ([
              [
                "Totem",
                `${metros(TOTEM.alt)} m`,
                `o da Vila Prudente: preto, ${metros(TOTEM.x1 - TOTEM.x0)} × ${metros(TOTEM.y1 - TOTEM.y0)}, perpendicular à rua, as duas faces iguais · na quina esquerda, encostado na divisa, antes da 1ª vaga · academia em cima, «estacionamento no subsolo» embaixo`,
              ],
              [
                "Portal",
                `${metros(PORTAL.alt)} m`,
                `o portal B da Vila Prudente, no acesso de 5,00: poste na divisa direita e braço sobre a entrada, vão livre de ${metros(PORTAL.livre)} · placa da academia (↑, em frente) e «altura máx. 2,50 m» da entrada do subsolo`,
              ],
            ] as [string, string, string][])
          : []),
      ],
    ],
    cm: [
      "Construção · mezanino",
      [
        [
          "Mezanino",
          m2(AREA_MEZANINO),
          MEZ_RETANGULO
            ? `retângulo de 30,00 × ${metros(PROF_MEZANINO)} m no fundo, de divisa a divisa · piso em +5,00`
            : `em L: 30,00 × ${metros(PROF_MEZANINO)} m de divisa a divisa no fundo + braço de 5,00 × ${metros(Y_BORDA_FUNDO - Y_BRACO)} m ${TEM_DENTE ? "sobre o dente da rampa" : "na faixa da rampa"} · piso em +5,00`,
        ],
        ["Pilares", String(PILARES_MEZ.length), "atrás da borda da frente e no canto do braço (no cardio) e na parede entre o corredor e as salas do fundo; nas divisas, no fundo e no dente, as paredes"],
        ["Cardio", m2(AREA_CARDIO), "aberto, na frente e na ponta do braço, olhando o vão · a escada chega dentro dele"],
        ...SALAS_MEZ.map(
          (s) =>
            [
              s.nome,
              m2(s.w * s.h),
              `${metros(s.w)} × ${metros(s.h)} m · ${s.porta === "corredor" ? "porta no corredor" : "no braço sobre o dente, porta na passagem"} · ${
                s.parede === "alvenaria"
                  ? `alvenaria ${metros(ESPESSURA_PAREDE.alvenaria)}`
                  : `drywall ${metros(ESPESSURA_PAREDE.drywall)}${s.k === "copa" || s.k === "dml" ? " (placa resistente à umidade)" : ""}`
              }`,
            ] as [string, string, string],
        ),
        ["Corredor", "2,00 m", "de divisa a divisa, entre as salas do fundo e a faixa da frente"],
        ["Passagem", "2,00 m", "no braço, junto do guarda-corpo, até copa, escritório e DML"],
        ["Vão livre", `30,00 × ${metros(Y_BORDA_FUNDO - FRENTE)} m`, "na frente do mezanino, a altura inteira de 10 m atrás da fachada"],
        ["Guarda-corpo", "1,10 m", "de vidro, na borda da frente"],
        [
          "Escada",
          `${metros(ESCADA_MEZ.larg)} m`,
          `${
            ESCADA_MEZ.tipo === "u"
              ? `em U, dois lances lado a lado, no meio da fachada, encostada na borda · sobe para a frente, vira no patamar (+2,50) e volta para a borda`
              : `reta, encostada na parede esquerda, de frente para o fundo, patamar de ${metros(ESCADA_MEZ.patamar)} no meio (+2,50) · chega no canto da borda; o vão fica inteiro`
          } · ocupa ${metros(ESCADA_MEZ.w)} × ${metros(ESCADA_MEZ.h)} m (${m2(ESCADA_MEZ.w * ESCADA_MEZ.h)}) · ${ESCADA_MEZ.espelhos} espelhos de ${metros(ESCADA_MEZ.espelho)} e pisos de 0,28 · ⚠️ largura mínima a confirmar com os Bombeiros (IT 11, pela lotação)`,
        ],
        ["PNE", "térreo", "banheiro acessível no térreo · ⚠️ o mezanino é uso do público: a NBR 9050 tende a exigir rota acessível (plataforma) — a confirmar"],
      ],
    ],
    est: [
      "Estacionamento · subsolo",
      [
        [
          "Vagas",
          String(n.total),
          `${n.rua} de frente para a rua + ${n.subsolo} no subsolo · ${n.idoso} de idoso · ${n.travadas ? `mais ${n.travadas} travadas no fundo do subsolo` : "nenhuma travada"}`,
        ],
        [
          "Subsolo",
          m2(AREA_SUBSOLO),
          `${RECUO_SUBSOLO ? `debaixo da academia e da frente, a ${metros(RECUO_FRONTAL)} m do alinhamento (recuo de frente da ZM: LPUOS art. 65 e Quadro 3; o art. 68 só dispensa laterais e fundo)` : AMPLIADO ? "debaixo da academia e da frente, até o alinhamento" : "debaixo da academia"}${FUNDO_ABERTO ? " · aberto no fundo (sem parede, guarda-corpo na beira)" : ""} · não computável (ZM, art. 62, III) e fora da TO (art. 63)`,
        ],
        ...(AMPLIADO
          ? ([
              [
                "Contenção",
                "30 m",
                RECUO_SUBSOLO
                  ? `contenção ao longo da testada (cortina de estacas) a ${metros(RECUO_FRONTAL)} m do alinhamento, além das laterais · depende de sondagem`
                  : "⚠️ o subsolo encosta na calçada: contenção ao longo da testada (cortina de estacas), além das laterais · patamar de 5 m antes da rampa a confirmar no Código de Obras · depende de sondagem",
              ],
            ] as [string, string, string][])
          : []),
        ["Vaga", "2,20 × 4,50 m", "no subsolo, a medida da Vila Prudente; as da rua têm 5,00 m"],
        ["Corredores", "5,00 m", "três, paralelos à rua, mão dupla, sem saída na parede esquerda; pista de 5,00 na divisa direita"],
        [
          "Entrada e saída",
          D600 ? "5,50 m livres" : "5,00 m",
          A_FRENTE
            ? "um acesso só, na divisa direita, mão dupla: entra pela faixa da direita, sai pela da esquerda · serve a rampa; as 10 vagas da frente entram direto da rua"
            : "um acesso só, na divisa direita, mão dupla: entra pela faixa da direita, sai pela da esquerda · serve o pátio da frente e a rampa",
        ],
        [
          "Rampa",
          `${metros(RAMPA.y1 - RAMPA.y0)} m · ${Math.round(DECLIVIDADE_RAMPA * 100)}%`,
          `${D600 ? "5,50 m livres" : "5,00 m"}, mão dupla, sem semáforo · começa ${RAMPA.y0 === 0 ? "no alinhamento, sem patamar (⚠️ o COE, Anexo I, 8.3, pede 4,00 m)" : AMPLIADO ? `a ${metros(RAMPA.y0)} m do alinhamento, depois do trecho em nível da entrada${D600 ? " (COE, Anexo I, 8.3)" : ""}` : "na linha da fachada"} · a céu aberto até y ${metros(Y_DENTE)} · ${metros(LIVRE_ENTRADA)} livres na entrada${LAJE_RAMPA < LAJE_TERREO ? ` (laje de ${metros(LAJE_RAMPA)} sobre a rampa)` : ""}`,
        ],
        [
          "Fluxo no pico",
          `${FLUXO.entradasHora} + ${FLUXO.saidasHora}/h`,
          `estimativa: as ${n.total} vagas girando com permanência média de 1h15 · ${FLUXO.rampaHora} sobem e ${FLUXO.rampaHora} descem a rampa por hora (1 carro a cada ~${Math.round(60 / FLUXO.rampaHora)} min em cada sentido)`,
        ],
        [
          "Capacidade",
          `${FLUXO.capacidadeHora}/h por faixa`,
          `conservador (1 carro a cada 12 s) · o pico usa ${Math.round(FLUXO.ocupacao * 100)}% da faixa de entrada: sem fila na rua`,
        ],
        [
          "Percursos",
          `${metros(FLUXO.entradaAteSubsolo)} m até o subsolo`,
          `do pé da rampa até a vaga mais longe: corredor 2 ${Math.round(FLUXO.ate.c2)} m, corredor 3 ${Math.round(FLUXO.ate.c3)} m, corredor 1 ${Math.round(FLUXO.ate.c1)} m (pela passagem da esquerda — o mais longo)`,
        ],
        ...(A_FRENTE
          ? ([
              [
                "Sinalização",
                "subsolo",
                "setas de mão dupla pintadas no acesso, na rampa, na pista e nos corredores · placa suspensa no hall: «↑ elevador · escada · academia»",
              ],
            ] as [string, string, string][])
          : []),
        ["Afloramento", `${metros(AFLORAMENTO)} m`, "a parede do fundo do subsolo, acima do chão natural · art. 68: recuo só acima de 6 m"],
        [
          "Escada",
          `${metros(ESCADA.w)} × ${metros(ESCADA.h)} m`,
          `em U, aberta, com guarda-corpo de vidro, colada à direita do elevador · ${ESCADA.espelhos} espelhos de ${virgula(-Z_SUBSOLO / ESCADA.espelhos, 3)} (${ESCADA.lanceA} + ${ESCADA.espelhos - ESCADA.lanceA}), patamar de ${metros(ESCADA.patamar)} no fundo · chega na recepção, ${metros(ESCADA.y - FRENTE)} m atrás da fachada · ⚠️ sem caixa enclausurada: rota de fuga do subsolo a confirmar com os Bombeiros`,
        ],
        [
          "Elevador",
          "2,20 × 2,40 m",
          `um só, do subsolo ao térreo, porta para a frente nos dois pisos — no térreo abre na recepção, antes das catracas; sem ligação com o mezanino`,
        ],
        [
          "Hall do subsolo",
          `passagem ${metros(PASSAGEM_HALL.w)} m`,
          `na frente do elevador e da escada, ligado ao corredor ${CORREDOR_HALL}${Y_CORREDOR_HALL > ESCADA.y ? " por uma passagem ao lado da escada" : " direto, pela frente do elevador (a faixa de 1,55 ao lado da escada fica livre)"}; entre ela e a parede da rampa, uma vaga · o pilar da beira da rampa vai para a linha entre a passagem e essa vaga (estreita a passagem para 1,25 nesse ponto)${INVADE_C1 ? " · o elevador e a escada entram 1,16 m no corredor 1 (fica com 3,84 m ali): as vagas da fileira 2 de frente para eles saem" : ""}`,
        ],
      ],
    ],
  };
}

  return {
    versao,
    /** a área de cardio sai sem as máquinas do teste do M4 Layout (Gustavo, 19/10, nas versões «Padrão») */
    CARDIO_VAZIO: D600,
    RECUO_FRONTAL,
    FUNDOS,
    Z_SUBSOLO,
    LAJE_TERREO,
    AMPLIADO,
    FRENTE,
    RAMPA,
    DECLIVIDADE_RAMPA,
    Y_DENTE,
    TEM_DENTE,
    Y_BRACO,
    MEZ_RETANGULO,
    LIVRE_ENTRADA,
    LAJE_RAMPA,
    PROJECAO,
    AREA_ACADEMIA,
    PROF_MEZANINO,
    PILARES_MEZ,
    SALAS_MEZ,
    CORREDOR_MEZ,
    PASSAGEM_MEZ,
    AREA_CARDIO,
    MEZANINO,
    AREA_MEZANINO,
    Y_BORDA_FUNDO,
    ESCADA_MEZ,
    Y_SUBSOLO,
    FILEIRAS,
    PROF_VAGA,
    COLUNAS_PILAR,
    LINHAS_PILAR,
    ELEVADOR,
    ESCADA,
    NUCLEO,
    RECEPCAO,
    AREA_RECEPCAO,
    Y_HALL,
    PASSAGEM_X,
    SUBSOLO,
    CALCADA_FACHADA,
    PROF_VAGA_RUA,
    Y_VAGAS_RUA,
    PORTA,
    N_RUA,
    TERREO,
    A_FRENTE,
    AVANCO,
    TOTEM,
    PORTAL,
    CORREDOR_HALL,
    TEM_F7,
    TEM_F1,
    RECUO_SUBSOLO,
    FUNDO_ABERTO,
    contarVagas,
    AREA_SUBSOLO,
    AREA_CONSTRUIDA,
    CONTRAPARTIDA,
    AREA_FUNDO,
    AREA_PERMEAVEL,
    PERMEAVEL_MINIMO,
    REDUCAO_PERMEAVEL,
    QA_EXIGIDA,
    PERMANENCIA_H,
    CAPACIDADE_FAIXA_H,
    FLUXO,
    AFLORAMENTO,
    numeros,
    medidas,
  };
}
export type Planta = ReturnType<typeof montar>;

/** A versão atual, com os nomes de sempre (testes, exportação). */
export const ATUAL = montar("atual");
export const {
  RECUO_FRONTAL,
  FUNDOS,
  Z_SUBSOLO,
  LAJE_TERREO,
  AMPLIADO,
  FRENTE,
  RAMPA,
  DECLIVIDADE_RAMPA,
  Y_DENTE,
  PROJECAO,
  AREA_ACADEMIA,
  PROF_MEZANINO,
  MEZANINO,
  AREA_MEZANINO,
  Y_SUBSOLO,
  FILEIRAS,
  PROF_VAGA,
  COLUNAS_PILAR,
  LINHAS_PILAR,
  ELEVADOR,
  ESCADA,
  NUCLEO,
  RECEPCAO,
  PASSAGEM_X,
  SUBSOLO,
  CALCADA_FACHADA,
  PROF_VAGA_RUA,
  Y_VAGAS_RUA,
  PORTA,
  N_RUA,
  TERREO,
  AREA_SUBSOLO,
  AREA_CONSTRUIDA,
  CONTRAPARTIDA,
  AREA_FUNDO,
  AREA_PERMEAVEL,
  PERMEAVEL_MINIMO,
  REDUCAO_PERMEAVEL,
  QA_EXIGIDA,
  PERMANENCIA_H,
  CAPACIDADE_FAIXA_H,
  FLUXO,
  AFLORAMENTO,
} = ATUAL;
export const contarVagas = (v: VersaoEstacionamento = "atual") => montar(v).contarVagas();
export const numeros = (v: VersaoEstacionamento = "atual", e: EscadaMezanino = "u") => montar(v, e).numeros();
export const medidas = (v: VersaoEstacionamento = "atual", e: EscadaMezanino = "u"): Medidas =>
  montar(v, e).medidas();

/* ---------- camadas, cotas e vistas ---------- */

export type Camada = "sub" | "terreo" | "casca" | "mez" | "cob" | "carros" | "rua" | "grama" | "vizinhos" | "maquinas";
export type Chave = Camada | CotaMerces;

export const GRUPOS_CAMADAS: { titulo: string; itens: { k: Camada; nome: string }[] }[] = [
  {
    titulo: "Pavimentos · de baixo para cima",
    itens: [
      { k: "sub", nome: "Subsolo — vagas e pista" },
      { k: "terreo", nome: "Térreo — piso da academia" },
      { k: "mez", nome: `Mezanino — ${m2(AREA_MEZANINO_PEDIDA)}` },
      { k: "casca", nome: `Academia — fachadas, ${m2(AREA_ACADEMIA)}` },
      { k: "cob", nome: "Cobertura" },
    ],
  },
  {
    // M4 Layout — teste com os modelos oficiais da Life Fitness / Hammer Strength (18/10)
    titulo: "Layout · teste",
    itens: [{ k: "maquinas", nome: "Máquinas (Life Fitness / Hammer)" }],
  },
  {
    titulo: "Contexto",
    itens: [
      { k: "rua", nome: "Rua" },
      { k: "grama", nome: "Terreno em volta" },
      { k: "vizinhos", nome: "Vizinhos" },
      { k: "carros", nome: "Carros" },
    ],
  },
];

export const COTAS: { k: CotaMerces; nome: string; sub?: boolean }[] = [
  { k: "terreno", nome: "Terreno" },
  { k: "recuos", nome: "Recuos" },
  { k: "alturas", nome: "Alturas" },
  { k: "ct", nome: "Térreo — academia", sub: true },
  { k: "cm", nome: "Mezanino", sub: true },
  { k: "est", nome: "Subsolo — estacionamento" },
];

/** Cotas de construção: uma por vez, e o que está por cima some. */
export const COTAS_CONSTRUCAO = ["ct", "cm", "est"] as const;
const PAVIMENTOS = ["sub", "terreo", "mez", "casca", "cob"] as const;
/** [subsolo, térreo, mezanino, fachadas, cobertura] visíveis com cada cota de construção. */
const PAVIMENTOS_VISIVEIS: Record<(typeof COTAS_CONSTRUCAO)[number], boolean[]> = {
  ct: [true, true, false, false, false],
  cm: [true, true, true, false, false],
  est: [true, false, false, false, false],
};

export type Vista = "frontal" | "tres" | "aerea" | "planta";
export const VISTAS: { k: Vista; nome: string }[] = [
  { k: "frontal", nome: "Frontal" },
  { k: "tres", nome: "Três quartos" },
  { k: "aerea", nome: "Aérea" },
  { k: "planta", nome: "Planta" },
];
const PRESET_VISTA: Record<Vista, CotaMerces[]> = {
  frontal: ["alturas"],
  tres: [],
  aerea: ["terreno", "cm"],
  planta: ["terreno", "est"],
};

export type Visibilidade = Record<Chave, boolean>;
export const VIS_INICIAL: Visibilidade = {
  sub: true,
  terreo: true,
  mez: true,
  casca: true,
  cob: true,
  rua: true,
  grama: true,
  vizinhos: false,
  carros: false,
  maquinas: true,
  terreno: false,
  recuos: false,
  alturas: false,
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
    if (!ligado) return comPavimentos({ ...v, [c]: false }, [true, true, true, true, true]);
    const n = { ...v, ct: false, cm: false, est: false, [c]: true };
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
  let n: Visibilidade = { ...v, sub: true, terreo: true, mez: true, casca: true, cob: true };
  for (const c of COTAS.map((x) => x.k)) n[c] = false;
  for (const c of PRESET_VISTA[vista]) n[c] = true;
  const construcao = COTAS_CONSTRUCAO.find((c) => n[c]);
  if (construcao) n = comPavimentos(n, PAVIMENTOS_VISIVEIS[construcao]);
  return n;
}
