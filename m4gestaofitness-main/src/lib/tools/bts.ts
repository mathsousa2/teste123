// Motor de cálculo da Calculadora BTS (built to suit).
// Etapa 1: só cálculo em memória — sem banco, sem persistência.

export type BtsSistema = "metalica" | "alvenaria" | "steelframe";

export const SISTEMAS: BtsSistema[] = ["metalica", "alvenaria", "steelframe"];

export const SISTEMA_LABEL: Record<BtsSistema, string> = {
  metalica: "Estrutura metálica",
  alvenaria: "Alvenaria",
  steelframe: "Steel Frame",
};

export type BtsFoto = { id: string; url: string };

export type BtsPlayer = {
  id: string;
  nome: string;
  /** área construída (soma dos pavimentos) — é o que paga obra */
  construcao: number;
  /** projeção que o player toma do chão do terreno */
  terrenoOcupado: number;
  estac: number;
  /** taxa mensal em % (ex.: 1.00) — só vale quando não há aluguel gravado; é a posição do slider */
  taxa: number;
  /** null/ausente = herda `taxa` no cenário Turn Key (idem: só sem aluguel Turn Key gravado) */
  taxaTurnKey?: number | null;
  /**
   * O aluguel é o DADO; a taxa é consequência. R$/mês no contrato Shell (ou no único contrato do
   * player). null/ausente = ainda não digitado: o aluguel sai de investimento × taxa, como antes.
   * Antes de 16/09 o número digitado virava taxa e o aluguel mudava sozinho quando a base mudava.
   */
  aluguel?: number | null;
  /** R$/mês no contrato Turn Key (player «Os dois» ou só Turn Key); null = sai da taxa Turn Key */
  aluguelTurnKey?: number | null;
  /**
   * Parte variável: % do faturamento bruto mensal (ex.: 4). null/0 = aluguel só fixo, como sempre.
   * Com variável, `aluguel`/`aluguelTurnKey` gravados são a PARTE FIXA; o total que entra em taxa,
   * yield e contrato é fixo + % × faturamento de referência (régua das propostas Mercês/Ibitirama:
   * 60 mil + 4% = 0,90% a.m. a R$ 530 mil). Vale igual nos dois cenários (Shell e Turn Key).
   */
  pctBruto?: number | null;
  /** faturamento bruto mensal de referência (R$/mês) — é nele que a taxa é medida */
  faturamentoRef?: number | null;
  /** cenários opcionais para a tabela «o aluguel acompanha o faturamento» */
  faturamentoMin?: number | null;
  faturamentoMax?: number | null;
  /** null/ausente = herda a entrega global do projeto */
  entrega?: BtsEntrega | null;
  /** null/ausente = herda o sistema construtivo global (metadado de exibição) */
  sistemaConstrutivo?: BtsSistema | null;
  /** null/ausente = herda o custo global (herança dinâmica, nunca copiada) */
  custoObraShell?: number | null;
  custoObraTurnKey?: number | null;
};




/**
 * O que vai na proposta. Blocos, não colunas: cada um se explica sozinho; tirar coluna deixaria
 * número sem explicação. Gravado com a opção, para PDF, WhatsApp, PNG e texto dizerem a mesma coisa.
 */
export type BtsDocumento = {
  /** tabela «Rateio entre players» (ou «Locatário», com um player só) */
  rateio: boolean;
  /** faixa «Terreno»: metragem, preço, R$/m² */
  terreno: boolean;
  /** yield, cap rate e taxa a.m. — desligado é o antigo «Ocultar remuneração», agora para qualquer terreno */
  taxaERetorno: boolean;
  /** linha «Sistema construtivo» e a coluna «Sistema» do rateio */
  sistemaConstrutivo: boolean;
  /** linha «Obra por player» (R$/m² de cada um, quando divergem) */
  obraPorPlayer: boolean;
  /**
   * tipo de entrega de cada player (Shell / Turn Key) junto do nome, na coluna do rateio e no
   * cabeçalho do cartão. Desligado com DUAS propostas, os títulos «Shell» × «Turn Key» ficam —
   * são o que separa os cartões —, mas some quem recebe o quê.
   */
  entregaPorPlayer: boolean;
  /** página de anexo com as fotos (só no PDF) */
  fotos: boolean;
};

export const DOCUMENTO_PADRAO: BtsDocumento = {
  rateio: true,
  terreno: true,
  taxaERetorno: true,
  sistemaConstrutivo: true,
  obraPorPlayer: true,
  entregaPorPlayer: true,
  fotos: true,
};

/** Os blocos na ordem em que aparecem na tela, com rótulo e a dica de uma linha. */
export const BLOCOS_DOCUMENTO: { chave: keyof BtsDocumento; rotulo: string; dica: string }[] = [
  { chave: "rateio", rotulo: "Rateio entre players", dica: "construção, chão, vagas, % do rateio e taxa de cada um" },
  { chave: "terreno", rotulo: "Terreno", dica: "metragem, preço e R$/m²" },
  { chave: "taxaERetorno", rotulo: "Taxa e retorno", dica: "yield, cap rate e taxa a.m." },
  { chave: "sistemaConstrutivo", rotulo: "Sistema construtivo", dica: "linha na proposta e coluna no rateio" },
  { chave: "obraPorPlayer", rotulo: "Obra por player", dica: "R$/m² de cada um, quando divergem" },
  {
    chave: "entregaPorPlayer",
    rotulo: "Entrega por player",
    dica: "Shell ou Turn Key de cada locatário; com duas propostas, os títulos Shell × Turn Key ficam",
  },
  { chave: "fotos", rotulo: "Fotos do projeto", dica: "página de anexo, só no PDF" },
];

/** Blocos que vão nos documentos: os gravados, com o padrão preenchendo o que faltar. */
export const documentoDe = (e: BtsEntrada): BtsDocumento => ({
  ...DOCUMENTO_PADRAO,
  ...(e.documento ?? {}),
});

/** Padrão de entrega da proposta. */
export type BtsEntrega = "shell" | "turnkey" | "ambas";

export const ENTREGAS: BtsEntrega[] = ["shell", "turnkey", "ambas"];

/** Origem de um terreno: comprado na operação ou já do investidor (entra por valor de referência). */
export type BtsOrigemTerreno = "comprar" | "proprio";

/** Um terreno a mais (o 1º mora nos campos `endereco`/`origemTerreno`/`areaTerreno`/`valorTerreno`). */
export type BtsTerrenoExtra = {
  id: string;
  endereco: string;
  origem: BtsOrigemTerreno;
  area: number;
  valor: number;
};

/** Um terreno da operação, com o 1º e os extras na mesma forma. */
export type BtsTerreno = BtsTerrenoExtra;

export type BtsEntrada = {
  /** metadados de exibição — não entram na conta */
  nome?: string;
  endereco: string;
  origemTerreno: BtsOrigemTerreno;
  /**
   * Terrenos além do 1º (operação com dois ou mais lotes — p.ex. um do investidor e outro a
   * comprar). Ausente/vazio = um terreno só, como sempre. A conta usa a SOMA de área e valor.
   */
  terrenosExtras?: BtsTerrenoExtra[];
  /** @deprecated migrado para `documento.taxaERetorno` na leitura (normalizeEntrada); não se grava mais */
  ocultarRemuneracao?: boolean;
  /** o que vai na proposta — PDF, PNG e texto obedecem; ausente = tudo (ver documentoDe) */
  documento?: BtsDocumento;
  areaTerreno: number;

  valorTerreno: number;
  /** custo da obra da edificação no padrão Shell (R$/m²) */
  custoObraShell: number;
  entrega: BtsEntrega;
  /** ausente = não informado (metadado de exibição; não entra na conta) */
  sistemaConstrutivo?: BtsSistema;
  /** fotos do projeto (máx. 3) — só aparecem no PDF */
  fotos?: BtsFoto[];
  custoObraTurnKey: number;
  temEstac: boolean;
  tipoEstac: "subsolo" | "terreo";
  areaEstacTotal: number;
  custoObraEstac: number;
  players: BtsPlayer[];
  prazoMeses: number;
};

/** Todos os terrenos da operação: o 1º (campos de sempre) e os extras. */
export const terrenosDe = (e: BtsEntrada): BtsTerreno[] => [
  {
    id: "t1",
    endereco: e.endereco,
    origem: e.origemTerreno,
    area: e.areaTerreno,
    valor: e.valorTerreno,
  },
  ...(e.terrenosExtras ?? []),
];

/**
 * Resumo dos terrenos. `soProprio` é o caso de sempre do «Do investidor» (nada de terreno na
 * proposta); `misto` é o novo: parte do investidor, parte a comprar. A remuneração usa o capital
 * total (o do investidor por valor de referência) — decisão do Gustavo, 02/10.
 */
export function resumoTerrenos(e: BtsEntrada) {
  const lista = terrenosDe(e);
  const soma = (ts: BtsTerreno[], k: "area" | "valor") =>
    ts.reduce((s, t) => s + Math.max(0, t[k]), 0);
  const comprar = lista.filter((t) => t.origem === "comprar");
  const proprios = lista.filter((t) => t.origem === "proprio");
  return {
    lista,
    varios: lista.length > 1,
    areaTotal: soma(lista, "area"),
    valorTotal: soma(lista, "valor"),
    comprar,
    proprios,
    areaComprar: soma(comprar, "area"),
    valorComprar: soma(comprar, "valor"),
    valorProprio: soma(proprios, "valor"),
    temProprio: proprios.length > 0,
    soProprio: comprar.length === 0,
    misto: comprar.length > 0 && proprios.length > 0,
  };
}

export type BtsPlayerResultado = {
  id: string;
  nome: string;
  /** área construída (paga obra) */
  construcao: number;
  estac: number;
  /** área locada = construção + vagas */
  areaTotal: number;
  /** peso do player no rateio do terreno: o chão informado, ou a construção quando não informou */
  terrenoLoja: number;
  /** ocupação não informada: o terreno foi rateado pela construção — não se afirma chão ocupado */
  ocupacaoAssumida: boolean;
  /** ocupação do terreno que se SABE: chão informado + vagas térreas (0 no chão quando não informado) */
  ocupacaoTerreno: number;
  pctTerreno: number;
  custoTerreno: number;
  obraLoja: number;
  obraEstac: number;
  investimento: number;
  aluguel: number;
  /** o aluguel veio digitado (dado), não de investimento × taxa */
  aluguelFixo: boolean;
  /** parte fixa do aluguel (= aluguel quando não há variável) */
  parteFixa: number;
  /** parte variável no faturamento de referência (0 sem variável) */
  variavel: number;
  /** % do bruto (0 sem variável) */
  pctBruto: number;
  /** faturamento de referência (null sem variável) */
  faturamentoRef: number | null;
  /** aluguel em cada faturamento (min, ref, max — só os informados), em ordem crescente */
  cenariosFat: BtsCenarioFat[];
  precoM2: number | null;
  /** taxa efetiva: aluguel ÷ investimento (derivada quando o aluguel é dado) */
  taxa: number;
  retornoAno: number;
  contrato: number | null;
  /** R$/m² de obra efetivamente aplicado a este player neste cenário */
  custoObra: number;
  /** entrega efetiva do player (própria ou herdada) */
  entrega: BtsEntrega;
};



export type BtsCenarioFat = {
  faturamento: number;
  aluguel: number;
  /** aluguel ÷ investimento, em % a.m. */
  taxa: number;
  referencia: boolean;
};

/** Parte variável do player: % e faturamento de referência válidos, senão nada. */
export function variavelDe(p: BtsPlayer): { pct: number; ref: number } | null {
  const pc = seguro(p.pctBruto);
  const ref = seguro(p.faturamentoRef);
  return pc > 0 && ref > 0 ? { pct: pc, ref } : null;
}

/** «R$ 60.000 + 4% do bruto» — o aluguel como se negocia. */
export const rotuloFixoMaisPct = (parteFixa: number, pctBruto: number): string =>
  `${brl(parteFixa)} + ${num(pctBruto, Number.isInteger(pctBruto) ? 0 : 1)}% do bruto`;

/** «R$ 530 mil» */
export const milFmt = (v: number): string =>
  v >= 1e6
    ? `R$ ${num(v / 1e6, v % 1e6 === 0 ? 0 : 2)} mi`
    : `R$ ${num(v / 1000, v % 1000 === 0 ? 0 : 1)} mil`;

export type BtsResultado = {
  precoTerrenoM2: number | null;
  terrenoTotal: number;
  /** parte do terreno rateado que é COMPRA (terrenos «a comprar»); o resto é do investidor */
  terrenoComprar: number;
  /** o dinheiro que sai: terreno a comprar + obra (= invTotal quando nenhum terreno é do investidor) */
  desembolso: number;
  obraLojaTotal: number;
  obraEstacTotal: number;
  invTotal: number;
  aluTotal: number;
  areaTotal: number;
  /** Σ ocupação do terreno dos players */
  ocupacaoTotal: number;
  /** ocupação / área do terreno */
  ocupacaoPct: number | null;
  excedeTerreno: boolean;

  precoM2Total: number | null;
  yieldMensal: number | null;
  capSimples: number | null;
  capComposto: number | null;
  contrato: number | null;
  players: BtsPlayerResultado[];
  excedeEstac: boolean;
  /** m² de vaga por player quando ninguém informou vaga e a área foi dividida em partes iguais; null quando não se aplica */
  estacIgualPorPlayer: number | null;
  /** algum player entrou com a construção no lugar da ocupação não informada */
  ocupacaoAssumida: boolean;
};

/**
 * Chão da loja no rateio do terreno: o que o player informou; sem informar, a construção dele —
 * a mesma regra que `normalizeEntrada` já aplica ao carregar um projeto. «Não sei» não vira «não tem»:
 * com dois players em 0 o rateio dava 0/0 e o terreno sumia da conta.
 */
export const terrenoLojaEfetivo = (p: BtsPlayer): number =>
  Math.max(0, p.terrenoOcupado) || Math.max(0, p.construcao);

const div = (a: number, b: number): number | null =>
  b > 0 && Number.isFinite(a / b) ? a / b : null;

export function calcularBts(e: BtsEntrada): BtsResultado {
  // vários terrenos entram como um só: soma das áreas e dos valores
  const tr = resumoTerrenos(e);
  const areaEstac = e.temEstac ? Math.max(0, e.areaEstacTotal) : 0;
  const somaInformada = e.players.reduce((s, p) => s + Math.max(0, p.estac), 0);
  // Estacionamento com área definida e nenhuma vaga informada: «não sei» não vira «não tem» —
  // a área é dividida em partes iguais entre os players, e o custo segue as vagas como sempre.
  const estacIgualPorPlayer =
    e.temEstac && areaEstac > 0 && somaInformada === 0 && e.players.length > 0
      ? areaEstac / e.players.length
      : null;
  const estacDe = (p: BtsPlayer) =>
    e.temEstac ? (estacIgualPorPlayer ?? Math.max(0, p.estac)) : 0;
  const vagasNoChao = (p: BtsPlayer) => (e.temEstac && e.tipoEstac === "terreo" ? estacDe(p) : 0);
  // Duas coisas que a tela não pode confundir: o PESO no rateio (chão informado, ou a construção no
  // lugar) e a OCUPAÇÃO que se sabe (só o informado + vagas térreas). Ocupação não informada rateia
  // pela construção, mas não vira «ocupa X m²» nem «excede o terreno» — a construção soma pavimentos.
  const pesoDe = (p: BtsPlayer) => terrenoLojaEfetivo(p) + vagasNoChao(p);
  const ocupaDe = (p: BtsPlayer) => Math.max(0, p.terrenoOcupado) + vagasNoChao(p);
  const somaPeso = e.players.reduce((s, p) => s + pesoDe(p), 0);
  const somaOcupacao = e.players.reduce((s, p) => s + ocupaDe(p), 0);
  const somaEstac = e.players.reduce((s, p) => s + estacDe(p), 0);
  const obraEstacBruto = areaEstac * Math.max(0, e.custoObraEstac);
  // Só existe custo de obra de estacionamento se alguém o rateia.
  const obraEstacTotal = somaEstac > 0 ? obraEstacBruto : 0;

  const players: BtsPlayerResultado[] = e.players.map((p) => {
    const construcao = Math.max(0, p.construcao);
    const estac = estacDe(p);
    const areaTotal = construcao + estac;
    const terrenoLoja = terrenoLojaEfetivo(p);
    const ocupacaoAssumida = Math.max(0, p.terrenoOcupado) === 0 && terrenoLoja > 0;
    const ocupacaoTerreno = ocupaDe(p);
    // Player sozinho: o rateio é 100% dele por definição, mesmo com ocupação 0.
    const pctTerreno = e.players.length === 1 ? 1 : somaPeso > 0 ? pesoDe(p) / somaPeso : 0;
    const custoTerreno = tr.valorTotal * pctTerreno;
    // custo de obra por player: override do player (já resolvido) ou o global
    const custoObra = Math.max(0, p.custoObraShell ?? e.custoObraShell);
    const obraLoja = construcao * custoObra;
    const obraEstac = somaEstac > 0 ? (obraEstacTotal * estac) / somaEstac : 0;
    const investimento = custoTerreno + obraLoja + obraEstac;
    // O aluguel é o dado quando foi digitado; a taxa vira consequência. Sem aluguel gravado,
    // vale o de sempre: investimento × taxa.
    // Com parte variável, o gravado é a parte FIXA; sem gravado, a taxa dá o TOTAL no faturamento
    // de referência e a parte fixa é o que sobra (60 mil + 4% = 0,90% a 530).
    const fixo = p.aluguel ?? null;
    const aluguelFixo = fixo !== null && Number.isFinite(fixo) && fixo >= 0;
    const vr = variavelDe(p);
    const variavelEm = (fat: number) => (vr ? (vr.pct / 100) * fat : 0);
    const variavel = vr ? variavelEm(vr.ref) : 0;
    const parteFixa = aluguelFixo
      ? fixo
      : Math.max(0, (investimento * Math.max(0, p.taxa)) / 100 - variavel);
    const aluguel = parteFixa + variavel;
    const taxa = investimento > 0 ? (aluguel / investimento) * 100 : Math.max(0, p.taxa);
    const fats = vr
      ? [...new Set([seguro(p.faturamentoMin), vr.ref, seguro(p.faturamentoMax)].filter((f) => f > 0))].sort(
          (a, b) => a - b,
        )
      : [];
    const cenariosFat: BtsCenarioFat[] = fats.map((f) => {
      const a = parteFixa + variavelEm(f);
      return {
        faturamento: f,
        aluguel: a,
        taxa: investimento > 0 ? (a / investimento) * 100 : 0,
        referencia: f === vr?.ref,
      };
    });
    return {
      id: p.id,
      nome: p.nome,
      construcao,
      estac,
      areaTotal,
      terrenoLoja,
      ocupacaoAssumida,
      ocupacaoTerreno,
      pctTerreno,
      custoTerreno,
      obraLoja,
      obraEstac,
      investimento,
      aluguel,
      aluguelFixo,
      parteFixa,
      variavel,
      pctBruto: vr?.pct ?? 0,
      faturamentoRef: vr?.ref ?? null,
      cenariosFat,
      precoM2: div(aluguel, areaTotal),
      taxa,
      retornoAno: Math.pow(1 + taxa / 100, 12) - 1,
      contrato: e.prazoMeses > 0 ? aluguel * e.prazoMeses : null,
      custoObra,
      entrega: p.entrega ?? e.entrega,
    };
  });



  const terrenoTotal = players.reduce((s, p) => s + p.custoTerreno, 0);
  const obraLojaTotal = players.reduce((s, p) => s + p.obraLoja, 0);
  const invTotal = players.reduce((s, p) => s + p.investimento, 0);
  const aluTotal = players.reduce((s, p) => s + p.aluguel, 0);
  const areaTotal = players.reduce((s, p) => s + p.areaTotal, 0);
  const yieldMensal = div(aluTotal, invTotal);
  const terrenoComprar = tr.valorTotal > 0 ? (terrenoTotal * tr.valorComprar) / tr.valorTotal : 0;

  return {
    precoTerrenoM2: div(tr.valorTotal, tr.areaTotal),
    terrenoTotal,
    terrenoComprar,
    desembolso: invTotal - terrenoTotal + terrenoComprar,
    obraLojaTotal,
    obraEstacTotal,
    invTotal,
    aluTotal,
    areaTotal,
    ocupacaoTotal: somaOcupacao,
    ocupacaoPct: div(somaOcupacao, tr.areaTotal),
    excedeTerreno: tr.areaTotal > 0 && somaOcupacao > tr.areaTotal,

    precoM2Total: div(aluTotal, areaTotal),
    yieldMensal,
    capSimples: yieldMensal === null ? null : yieldMensal * 12,
    capComposto: yieldMensal === null ? null : Math.pow(1 + yieldMensal, 12) - 1,
    contrato: e.prazoMeses > 0 ? aluTotal * e.prazoMeses : null,
    players,
    excedeEstac: e.temEstac && somaEstac > areaEstac,
    estacIgualPorPlayer,
    ocupacaoAssumida: players.some((p) => p.ocupacaoAssumida),
  };
}

/** Nunca chama toLocaleString em algo que não seja número finito. */
export const seguro = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : 0;

const fmt = (v: number, d: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

export const brl = (v: number | null | undefined) => `R$ ${fmt(seguro(v), 0)}`;

export const brl2 = (v: number | null | undefined) => `R$ ${fmt(seguro(v), 2)}`;

export const num = (v: number | null | undefined, d = 0) => fmt(seguro(v), d);

/** Prazo em anos: inteiro sem decimal ("10 anos"), quebrado com 1 casa ("7,5 anos"). */
export const anosFmt = (meses: number | null | undefined) => {
  const a = seguro(meses) / 12;
  return `${fmt(a, Number.isInteger(a) ? 0 : 1)} anos`;
};

export const pct = (v: number | null | undefined, d = 1) =>
  v === null || v === undefined || !Number.isFinite(Number(v))
    ? "—"
    : `${fmt(Number(v) * 100, d)}%`;

export const ENTRADA_INICIAL: BtsEntrada = {
  endereco: "",
  origemTerreno: "comprar",
  areaTerreno: 2000,
  valorTerreno: 2000000,
  custoObraShell: 2000,
  entrega: "shell",
  custoObraTurnKey: 0,
  temEstac: false,
  tipoEstac: "subsolo",
  areaEstacTotal: 0,
  custoObraEstac: 0,
  players: [
    {
      id: "p1",
      nome: "Academia",
      construcao: 1000,
      terrenoOcupado: 1000,
      estac: 0,
      taxa: 1,
      entrega: null,
      custoObraShell: null,
      custoObraTurnKey: null,
    },
  ],
  prazoMeses: 120,
};

/* ---------- herança dinâmica: global é padrão, player é opcional ---------- */

export type BtsCenario = "shell" | "turnkey";

/** Entrega efetiva do player: a própria quando definida, senão a global. */
export const entregaEfetiva = (e: BtsEntrada, p: BtsPlayer): BtsEntrega => p.entrega ?? e.entrega;

/** Sistema construtivo efetivo do player: o próprio, senão o global, senão nada. */
export const sistemaEfetivo = (e: BtsEntrada, p: BtsPlayer): BtsSistema | null =>
  p.sistemaConstrutivo ?? e.sistemaConstrutivo ?? null;

/**
 * Como o sistema construtivo entra nos documentos:
 * - `uniforme` != null → linha única "Sistema construtivo — {rótulo}";
 * - `coluna` = true → players divergem, vira coluna na tabela de rateio;
 * - nada definido → não aparece.
 */
export function sistemaResumo(e: BtsEntrada): {
  uniforme: BtsSistema | null;
  coluna: boolean;
} {
  const vals = e.players.map((p) => sistemaEfetivo(e, p));
  if (!vals.length) return { uniforme: e.sistemaConstrutivo ?? null, coluna: false };
  const set = new Set(vals);
  if (set.size > 1) return { uniforme: null, coluna: true };
  return { uniforme: vals[0] ?? null, coluna: false };
}

/** Rótulo do sistema para exibição ("—" quando não informado). */
export const rotuloSistema = (v: BtsSistema | null | undefined): string =>
  v ? SISTEMA_LABEL[v] : "—";

export const custoShellEfetivo = (e: BtsEntrada, p: BtsPlayer): number =>
  p.custoObraShell ?? e.custoObraShell;

export const custoTkEfetivo = (e: BtsEntrada, p: BtsPlayer): number =>
  p.custoObraTurnKey ?? e.custoObraTurnKey;

/**
 * Custo de obra do player dentro de um cenário do documento.
 * Player que não faz aquela entrega mantém o contrato dele (usa a outra).
 */
export function custoNoCenario(e: BtsEntrada, p: BtsPlayer, c: BtsCenario): number {
  const ent = entregaEfetiva(e, p);
  if (c === "shell") return ent === "turnkey" ? custoTkEfetivo(e, p) : custoShellEfetivo(e, p);
  return ent === "shell" ? custoShellEfetivo(e, p) : custoTkEfetivo(e, p);
}

/** Quais cenários o documento tem, olhando as entregas efetivas dos players. */
export function cenariosAtivos(e: BtsEntrada): { shell: boolean; turnkey: boolean } {
  return {
    shell: e.players.some((p) => entregaEfetiva(e, p) !== "turnkey"),
    turnkey: e.players.some((p) => entregaEfetiva(e, p) !== "shell"),
  };
}

/** Taxa mensal do player no cenário Turn Key (override opcional). */
export const taxaTkEfetiva = (e: BtsEntrada, p: BtsPlayer): number =>
  entregaEfetiva(e, p) === "shell" ? p.taxa : (p.taxaTurnKey ?? p.taxa);

/** Taxa do player dentro de um cenário do documento. */
export const taxaNoCenario = (e: BtsEntrada, p: BtsPlayer, c: BtsCenario): number =>
  c === "turnkey" ? taxaTkEfetiva(e, p) : p.taxa;

/** O player tem taxa própria de Turn Key, diferente da base? */
export const temTaxaTkPropria = (e: BtsEntrada, p: BtsPlayer): boolean =>
  Math.abs(taxaTkEfetiva(e, p) - p.taxa) > 1e-9;

/**
 * Aluguel gravado do player dentro de um cenário do documento (null = sai da taxa).
 * Player que não faz aquela entrega mantém o contrato dele, como em custoNoCenario.
 */
export function aluguelNoCenario(e: BtsEntrada, p: BtsPlayer, c: BtsCenario): number | null {
  const ent = entregaEfetiva(e, p);
  if (ent === "shell") return p.aluguel ?? null;
  if (ent === "turnkey") return p.aluguelTurnKey ?? p.aluguel ?? null;
  return c === "turnkey" ? (p.aluguelTurnKey ?? null) : (p.aluguel ?? null);
}

/** Resolvedor puro: devolve a entrada com custo de obra, taxa e aluguel POR PLAYER já resolvidos. */
export const resolverCenario = (e: BtsEntrada, c: BtsCenario): BtsEntrada => ({
  ...e,
  players: e.players.map((p) => ({
    ...p,
    custoObraShell: custoNoCenario(e, p, c),
    taxa: taxaNoCenario(e, p, c),
    aluguel: aluguelNoCenario(e, p, c),
  })),
});

/**
 * Existe segundo cartão (Turn Key ao lado do Shell)? Só quando alguém ESCOLHE entre os dois
 * («Os dois»): com cada player numa entrega fixa os dois cenários dão os mesmos números — cada
 * um mantém o próprio contrato — e o documento repetia o cartão (Vila Prudente, 03/10: Academia
 * só Turn Key + Farmácia só Shell saía como «duas propostas» iguais).
 */
export function turnKeyAtivo(e: BtsEntrada): boolean {
  const c = cenariosAtivos(e);
  return (
    c.shell &&
    c.turnkey &&
    e.players.some((p) => entregaEfetiva(e, p) === "ambas") &&
    e.players.some((p) => custoNoCenario(e, p, "turnkey") > 0)
  );
}

/** O cenário principal é Turn Key quando não há nenhum player em Shell. */
export const primarioEhTk = (e: BtsEntrada): boolean => !cenariosAtivos(e).shell;

/** Cenário principal (Shell quando existir; senão Turn Key). */
export const calcularPrimario = (e: BtsEntrada): BtsResultado =>
  calcularBts(resolverCenario(e, primarioEhTk(e) ? "turnkey" : "shell"));

/** Segundo cenário: mesma conta, custos resolvidos para Turn Key. */
export const calcularSecundario = (e: BtsEntrada): BtsResultado | null =>
  turnKeyAtivo(e) ? calcularBts(resolverCenario(e, "turnkey")) : null;

/** Custo de obra único do cenário, ou null quando os players divergem. */
export function custoUniforme(r: BtsResultado): number | null {
  const comArea = r.players.filter((p) => p.construcao > 0);
  const base = comArea.length ? comArea : r.players;
  const v = base[0]?.custoObra ?? null;
  if (v === null) return null;
  return base.every((p) => p.custoObra === v) ? v : null;
}

/** Nomes dos players cuja entrega efetiva inclui o tipo dado. */
export const nomesComEntrega = (r: BtsResultado, tipo: BtsCenario): string[] =>
  r.players
    .filter((p) => (tipo === "shell" ? p.entrega !== "turnkey" : p.entrega !== "shell"))
    .map((p) => p.nome);

export const rotuloEntrega = (v: BtsEntrega): string =>
  v === "shell" ? "Shell" : v === "turnkey" ? "Turn Key" : "Os dois";

/** Algum player tem custo de obra próprio? (liga as colunas de custo no documento) */
export const temCustoProprio = (e: BtsEntrada): boolean =>
  e.players.some(
    (p) =>
      (p.custoObraShell ?? null) !== null ||
      (p.custoObraTurnKey ?? null) !== null,
  );

/**
 * Documento e tela dizem a entrega de cada player? Quando alguém tem custo próprio
 * ou as entregas efetivas divergem — a mesma régua no PDF, no PNG, no texto e no cartão.
 */
export const mostraEntrega = (e: BtsEntrada): boolean =>
  temCustoProprio(e) || new Set(e.players.map((p) => entregaEfetiva(e, p))).size > 1;

/** Os DOCUMENTOS dizem a entrega de cada player? A régua de cima, se o bloco estiver ligado. */
export const mostraEntregaNoDocumento = (e: BtsEntrada): boolean =>
  documentoDe(e).entregaPorPlayer && mostraEntrega(e);

/**
 * Colunas da tabela de rateio que carregam informação — a mesma régua no PDF, no PNG e no texto.
 * Coluna em que ninguém informou nada não se imprime: não se escreve «0 m²» (nem a construção
 * assumida) como se fosse afirmação ao investidor. A célula, quando a coluna sai, é `p.terrenoLoja`.
 */
export function colunasRateio(
  e: BtsEntrada,
  r: BtsResultado,
): { terrenoLoja: boolean; estac: boolean } {
  return {
    terrenoLoja: e.players.some((p) => Math.max(0, p.terrenoOcupado) > 0),
    estac: e.temEstac && r.players.some((p) => p.estac > 0),
  };
}

/** @deprecated alias de calcularSecundario */

export const calcularTurnKey = calcularSecundario;

/**
 * Conta inversa: taxa mensal (%) embutida num aluguel, dado o investimento.
 * Precisão cheia (sem arredondar). null quando não dá para calcular.
 */
export const taxaEmbutida = (aluguel: number, investimento: number): number | null =>
  investimento > 0 && Number.isFinite(aluguel) && Number.isFinite(investimento)
    ? (aluguel / investimento) * 100
    : null;

/* ---------- aluguel fixo + % do faturamento bruto ---------- */

/** Algum player do resultado tem parte variável? */
export const temVariavel = (x: BtsResultado): boolean => x.players.some((p) => p.pctBruto > 0);

/**
 * A linha que explica o aluguel de quem tem variável, para PDF, PNG e texto:
 * «R$ 60.000 fixos + 4% do faturamento bruto (R$ 21.200 a R$ 530 mil/mês)».
 * Com vários players, cada um com variável vem com o nome na frente.
 */
export function linhasVariavel(x: BtsResultado): string[] {
  const com = x.players.filter((p) => p.pctBruto > 0 && p.faturamentoRef !== null);
  return com.map(
    (p) =>
      `${x.players.length > 1 ? `${p.nome}: ` : ""}${brl(p.parteFixa)} fixos + ${num(
        p.pctBruto,
        Number.isInteger(p.pctBruto) ? 0 : 1,
      )}% do faturamento bruto (${brl(p.variavel)} a ${milFmt(p.faturamentoRef!)}/mês)`,
  );
}

/**
 * «O aluguel acompanha o faturamento»: aluguel (e taxa, quando a taxa vai no documento) em cada
 * faturamento informado. Só quando há mais de um faturamento.
 */
export function linhasCenariosFat(x: BtsResultado, comTaxa: boolean): string[] {
  const com = x.players.filter((p) => p.cenariosFat.length > 1);
  return com.map(
    (p) =>
      `${x.players.length > 1 ? `${p.nome} — ` : ""}${p.cenariosFat
        .map(
          (c) =>
            `${milFmt(c.faturamento)} → ${brl(c.aluguel)}${
              comTaxa
                ? ` (${c.taxa.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}% a.m.)`
                : ""
            }`,
        )
        .join(" · ")}`,
  );
}
