// Os gastos pessoais do Matheus IV (`assessor_despesas`): a pessoa conta o
// que gastou — «gastei 20 em sorvete», «paguei R$ 150 de luz», «uber 32,50»,
// «almoço 45 no cartão» — e ele anota; no dia 1 entrega o relatório do mês
// anterior (planilha + gráfico). Puro: a ferramenta, as rotinas, o app e os
// testes usam as mesmas regras.
//
// Cada pessoa vê SÓ os próprios gastos: nada aqui sabe de outro telefone, e a
// tabela não tem policy de leitura nem para o admin (decisão de 06/12).

import { diaCurto, diaDaSemanaIso, somarDias } from "./tempo";

export const CATEGORIAS = [
  "Alimentação",
  "Transporte",
  "Casa",
  "Saúde",
  "Lazer",
  "Compras",
  "Educação",
  "Assinaturas",
  "Outros",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

/** A cor de cada categoria no gráfico e na planilha (quadro Gastos-Relatorio, aprovado 06/12). */
export const CORES_CATEGORIA: Record<Categoria, string> = {
  Casa: "#7FA3A8",
  Alimentação: "#90D67C",
  Compras: "#D9C9A3",
  Transporte: "#5BA6C4",
  Lazer: "#9A92E0",
  Saúde: "#5FB39D",
  Educação: "#78A3E3",
  // 06/12: rosa-terracota, o único quente fora o areia — não briga com o verde nem com os azuis.
  Assinaturas: "#D9917F",
  Outros: "#A3ADAB",
};

export type Despesa = {
  id: string;
  telefone: string;
  /** Em centavos — nunca número quebrado no banco. */
  valorCentavos: number;
  descricao: string;
  categoria: Categoria;
  /** "AAAA-MM-DD", o dia do gasto (relógio de São Paulo). */
  data: string;
  /** «cartão de crédito», «pix»… `null` = não disse. */
  forma: string | null;
  criadaEm: string;
  /** A marca/app reconhecida («uber», «ifood», «spotify»), minúscula e sem acento — para o logo na lista. */
  marca?: string | null;
  /** Compra parcelada: esta linha é a parcela `num` de `total` do grupo. `null`/ausente = à vista. */
  parcela?: Parcela | null;
};

/** Uma parcela de compra parcelada: as N linhas do mesmo grupo somam o total exato. */
export type Parcela = { grupo: string; num: number; total: number };

export type EntradaDespesa = Omit<Despesa, "id" | "telefone" | "criadaEm"> & { frase: string | null };

/** R$ 1 milhão: acima disso é engano de digitação, não gasto pessoal. */
export const MAX_CENTAVOS = 100_000_000;
export const MAX_DESCRICAO = 200;

// ── Texto sem acento, minúsculo ─────────────────────────────────────────────

export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// ── Valor ───────────────────────────────────────────────────────────────────

/** «1.200,00» → 1200; «32,50» → 32,5; «32.50» → 32,5; «1.200» → 1200; «20» → 20. `null` se não é número. */
export function numeroBr(bruto: string): number | null {
  const s = bruto.trim();
  if (!/^\d[\d.,]*$/.test(s)) return null;
  let n: number;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) n = Number(s.replace(/\./g, "").replace(",", "."));
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) n = Number(s.replace(/,/g, "")); // «1,200.00» (raro)
  else if (/^\d+,\d{1,2}$/.test(s)) n = Number(s.replace(",", "."));
  else if (/^\d+\.\d{1,2}$/.test(s)) n = Number(s);
  else if (/^\d+$/.test(s)) n = Number(s);
  else return null;
  return Number.isFinite(n) ? n : null;
}

/** Reais → centavos, sem erro de ponto flutuante (32,5 → 3250). */
export function centavos(reais: number): number {
  return Math.round(reais * 100);
}

// Palavras que, logo depois do número, dizem que ELE é o valor.
const MOEDA_DEPOIS = /^\s*(?:reais|real|r\$|\$|conto|contos|pila|pilas|mangos?)\b|^\s*\$/;
// Palavras que, logo depois do número, ainda deixam ele ser o valor («20 em sorvete», «45 no cartão»).
const LIGA_DEPOIS = /^\s*$|^\s*[,.;!]|^\s*(?:em|de|do|da|dos|das|no|na|nos|nas|com|pra|pro|para|por|pelo|pela|hoje|ontem|anteontem|reais)\b/;
// Depois do número, o que mostra que ele NÃO é dinheiro.
const NAO_VALOR_DEPOIS = /^\s*(?:h\b|hs\b|horas?\b|min\b|minutos?\b|x\b|%|km\b|kg\b|g\b|ml\b|l\b|litros?\b|anos?\b|meses\b|dias?\b|\/|º|ª)/;
// Antes do número, o que mostra que ele é dia ou hora.
const NAO_VALOR_ANTES = /(?:\bdia|\bàs|\bas|\bdesde|\bate|\baté)\s*$/;

type Candidato = { valor: number; marcado: boolean; liga: boolean; inicio: number; fim: number };

function candidatos(frase: string): Candidato[] {
  const re = /(r\$\s*)?(\d[\d.,]*\d|\d)(\s*mil\b)?/gi;
  const lista: Candidato[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(frase))) {
    const antes = frase.slice(0, m.index);
    const depois = frase.slice(m.index + m[0].length);
    // «03/12», «12:30»: data ou hora, não valor.
    if (/[/:]$/.test(antes) || /^[/:]\d/.test(depois)) continue;
    if (NAO_VALOR_ANTES.test(semAcento(antes)) && !m[1]) continue;
    if (NAO_VALOR_DEPOIS.test(semAcento(depois))) continue;
    let n = numeroBr(m[2]);
    if (n == null) continue;
    if (m[3]) n *= 1000;
    const marcado = Boolean(m[1]) || MOEDA_DEPOIS.test(semAcento(depois));
    lista.push({ valor: n, marcado, liga: LIGA_DEPOIS.test(semAcento(depois)), inicio: m.index, fim: m.index + m[0].length });
  }
  return lista;
}

/**
 * O valor dito na frase, em centavos. Ganha o número marcado como dinheiro
 * («R$ 150», «20 reais», «20$»); sem marca, o primeiro que não é quantidade
 * («2 cafés por 15» → 15); sem isso, o primeiro. `null` = não há valor.
 */
export function lerValor(frase: string): number | null {
  const c = escolherValor(frase);
  return c ? centavos(c.valor) : null;
}

function escolherValor(frase: string): Candidato | null {
  const lista = candidatos(frase).filter((c) => c.valor > 0);
  if (!lista.length) return null;
  return lista.find((c) => c.marcado) ?? lista.find((c) => c.liga) ?? lista[0];
}

// ── Forma de pagamento ──────────────────────────────────────────────────────

const FORMAS: [RegExp, string][] = [
  [/\b(?:cartao de credito|no credito|credito)\b/, "cartão de crédito"],
  [/\b(?:cartao de debito|no debito|debito)\b/, "cartão de débito"],
  [/\bpix\b/, "pix"],
  [/\b(?:dinheiro|especie|em maos|cash)\b/, "dinheiro"],
  [/\bboleto\b/, "boleto"],
  [/\b(?:vale refeicao|vale alimentacao|\bvr\b|\bva\b|ticket|alelo|sodexo|flash)\b/, "vale-refeição"],
  [/\bcartao\b/, "cartão"],
];

export function lerForma(frase: string): string | null {
  const s = semAcento(frase);
  for (const [re, forma] of FORMAS) if (re.test(s)) return forma;
  return null;
}

// ── Data ────────────────────────────────────────────────────────────────────

const DIAS_SEMANA: [RegExp, number][] = [
  [/\bsegunda(?:-feira)?\b/, 1],
  [/\bterca(?:-feira)?\b/, 2],
  [/\bquarta(?:-feira)?\b/, 3],
  [/\bquinta(?:-feira)?\b/, 4],
  [/\bsexta(?:-feira)?\b/, 5],
  [/\bsabado\b/, 6],
  [/\bdomingo\b/, 7],
];

/**
 * O dia do gasto. Sem dizer, hoje. «ontem», «anteontem»; um dia da semana é o
 * mais recente (hoje, se é hoje); «dia 3» é deste mês — ou do anterior, se o 3
 * ainda não chegou; «03/12» é dia/mês (o ano é o deste mês, ou o anterior, se
 * cairia no futuro). Gasto é passado: nunca devolve data depois de hoje.
 */
export function lerData(frase: string, hoje: string): string {
  const s = semAcento(frase);
  if (/\banteontem\b/.test(s)) return somarDias(hoje, -2);
  if (/\bontem\b/.test(s)) return somarDias(hoje, -1);
  const dm = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(s);
  if (dm) {
    const dia = Number(dm[1]);
    const mes = Number(dm[2]);
    let ano = dm[3] ? Number(dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : Number(hoje.slice(0, 4));
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) {
      let d = montar(ano, mes, dia);
      if (!dm[3] && d > hoje) d = montar(--ano, mes, dia);
      if (d && d <= hoje) return d;
    }
  }
  const diaN = /\bdia (\d{1,2})\b/.exec(s);
  if (diaN) {
    const dia = Number(diaN[1]);
    const ano = Number(hoje.slice(0, 4));
    const mes = Number(hoje.slice(5, 7));
    let d = montar(ano, mes, dia);
    if (d && d > hoje) d = mes === 1 ? montar(ano - 1, 12, dia) : montar(ano, mes - 1, dia);
    if (d) return d;
  }
  for (const [re, iso] of DIAS_SEMANA) {
    if (re.test(s)) {
      const atras = (diaDaSemanaIso(hoje) - iso + 7) % 7;
      return somarDias(hoje, -atras);
    }
  }
  return hoje;
}

function montar(ano: number, mes: number, dia: number): string {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return "";
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

// ── Categoria ───────────────────────────────────────────────────────────────

/** Palavras (sem acento) → categoria. A primeira que casar ganha, na ordem da lista. */
const PALAVRAS: [Categoria, string[]][] = [
  [
    // Primeiro: «amazon prime» é assinatura, «amazon» sozinho é compra; academia é mensalidade (06/12).
    "Assinaturas",
    ["assinatura", "spotify", "netflix", "academia", "smart fit", "smartfit", "bluefit", "bio ritmo", "wellhub", "gympass",
      "totalpass", "icloud", "amazon prime", "prime video", "prime", "youtube premium", "youtube music", "disney",
      "disney plus", "star plus", "hbo", "hbo max", "max", "globoplay", "deezer", "apple music", "apple tv", "apple one",
      "paramount", "crunchyroll", "google one", "game pass", "ps plus", "playstation plus", "kindle unlimited", "audible",
      "dropbox", "microsoft 365", "office 365", "streaming", "mubi", "tidal",
      // IAs (06/12)
      "chatgpt", "chat gpt", "openai", "claude", "anthropic", "gemini", "gemini advanced", "google one ai", "perplexity",
      "midjourney", "copilot", "github copilot", "cursor", "elevenlabs", "eleven labs", "grok", "notion", "notion ai",
      "canva", "canva pro", "lovable", "runway", "suno"],
  ],
  [
    "Transporte",
    ["uber", "99", "99pop", "taxi", "onibus", "metro", "trem", "gasolina", "combustivel", "etanol", "alcool", "diesel",
      "posto", "estacionamento", "estacionei", "pedagio", "sem parar", "semparar", "bilhete unico", "passagem", "zona azul",
      "lavagem do carro", "lava rapido", "oficina", "mecanico", "pneu", "ipva", "licenciamento", "multa", "cabify",
      "patinete", "bike", "brt", "aviao", "voo"],
  ],
  [
    "Alimentação",
    ["sorvete", "almoco", "jantar", "janta", "cafe", "lanche", "restaurante", "padaria", "pao", "pizza", "hamburguer",
      "burger", "mercado", "supermercado", "feira", "acougue", "hortifruti", "ifood", "rappi", "comida", "marmita",
      "acai", "sushi", "churrasco", "doce", "bolo", "chocolate", "salgado", "pastel", "cerveja", "bebida", "refrigerante",
      "agua", "suco", "bar", "boteco", "delivery", "esfiha", "coxinha", "quentinha", "self service", "mcdonalds",
      "bk", "starbucks", "cafezinho", "brigadeiro", "atacadao", "assai", "carrefour", "pao de acucar", "hortifrut"],
  ],
  [
    "Casa",
    ["luz", "energia", "enel", "agua e esgoto", "sabesp", "conta de agua", "gas", "aluguel", "condominio", "iptu",
      "internet", "wifi", "net", "vivo fibra", "claro", "telefone", "celular", "faxina", "diarista", "limpeza",
      "reforma", "material de construcao", "moveis", "movel", "eletrodomestico", "geladeira", "fogao", "lampada",
      "encanador", "eletricista", "pintor", "jardineiro", "lavanderia", "conserto", "chaveiro", "seguro residencial"],
  ],
  [
    "Saúde",
    ["farmacia", "remedio", "medicamento", "drogaria", "droga raia", "drogasil", "medico", "consulta", "exame",
      "dentista", "plano de saude", "convenio", "hospital", "terapia", "psicologo", "fisioterapia",
      "nutricionista", "vacina", "otica", "oculos", "lente", "laboratorio", "pilates", "suplemento", "whey"],
  ],
  [
    "Lazer",
    ["cinema", "filme", "show", "teatro", "ingresso", "jogo", "game", "playstation", "xbox", "steam", "viagem", "hotel",
      "pousada", "airbnb", "passeio", "parque", "balada", "festa", "museu", "praia", "clube", "futebol", "estadio"],
  ],
  [
    "Educação",
    ["curso", "escola", "faculdade", "mensalidade", "livro", "livraria", "apostila", "material escolar", "aula",
      "professor", "ingles", "idioma", "udemy", "alura", "matricula", "pos", "mba", "uniforme escolar"],
  ],
  [
    "Compras",
    ["roupa", "camisa", "camiseta", "calca", "tenis", "sapato", "bolsa", "presente", "shopping", "loja", "amazon",
      "tv", "televisao", "televisor", "notebook", "computador", "videogame", "tablet", "ipad", "iphone",
      "mercado livre", "shopee", "shein", "magalu", "eletronico", "fone", "carregador", "perfume", "cosmetico",
      "maquiagem", "cabeleireiro", "barbeiro", "salao", "manicure", "relogio", "brinquedo", "pet", "racao",
      "veterinario", "petshop", "papelaria", "aliexpress"],
  ],
];

const RE_CATEGORIA: [Categoria, RegExp][] = PALAVRAS.map(([cat, palavras]) => [
  cat,
  new RegExp(`(?:^|[^a-z0-9])(?:${palavras.map((p) => p.replace(/ /g, "\\s+")).join("|")})(?:s|es)?(?=$|[^a-z0-9])`),
]);

/** A categoria pela descrição (e pela frase inteira, se a descrição não basta). Sem pista, Outros. */
export function categorizar(descricao: string, frase?: string): Categoria {
  for (const texto of [descricao, frase ?? ""]) {
    const s = semAcento(texto);
    if (!s.trim()) continue;
    for (const [cat, re] of RE_CATEGORIA) if (re.test(s)) return cat;
  }
  return "Outros";
}

/** O nome dito pelo modelo ou pela pessoa → a categoria da lista (sem acento, sem caixa). `null` = não é uma delas. */
export function categoriaValida(nome: unknown): Categoria | null {
  if (typeof nome !== "string") return null;
  const s = semAcento(nome.trim());
  return CATEGORIAS.find((c) => semAcento(c) === s) ?? null;
}

// ── Marca ───────────────────────────────────────────────────────────────────

/**
 * As marcas/apps que o Matheus IV reconhece (06/12): a chave vai no campo
 * `marca` (minúscula, sem acento, sem espaço) e serve para o logo na lista.
 * Nenhum logo mora aqui — só os nomes. A primeira que casar ganha.
 */
export const MARCAS: [string, string[]][] = [
  ["uber", ["uber", "uber eats", "uber one"]],
  ["99", ["99", "99pop", "99 pop", "99 taxi", "99app", "99food"]],
  ["cabify", ["cabify"]],
  ["semparar", ["sem parar"]],
  ["ifood", ["ifood"]],
  ["rappi", ["rappi"]],
  ["zedelivery", ["ze delivery"]],
  ["spotify", ["spotify"]],
  ["netflix", ["netflix"]],
  ["primevideo", ["amazon prime video", "prime video"]],
  ["amazon", ["amazon prime", "amazon"]],
  ["mercadolivre", ["mercado livre", "meli"]],
  ["shopee", ["shopee"]],
  ["shein", ["shein"]],
  ["magalu", ["magalu", "magazine luiza"]],
  ["aliexpress", ["aliexpress"]],
  ["disney", ["disney plus", "disney"]],
  ["max", ["hbo max", "hbo", "max"]],
  ["globoplay", ["globoplay"]],
  ["youtube", ["youtube premium", "youtube music", "youtube"]],
  ["apple", ["icloud", "apple music", "apple tv", "apple one"]],
  ["deezer", ["deezer"]],
  ["paramount", ["paramount"]],
  ["crunchyroll", ["crunchyroll"]],
  ["smartfit", ["smart fit"]],
  ["wellhub", ["wellhub", "gympass"]],
  ["totalpass", ["totalpass"]],
  ["chatgpt", ["chatgpt", "chat gpt", "openai"]],
  ["claude", ["claude", "anthropic"]],
  ["gemini", ["gemini advanced", "gemini", "google one ai"]],
  ["perplexity", ["perplexity"]],
  ["midjourney", ["midjourney"]],
  ["copilot", ["github copilot", "copilot"]],
  ["cursor", ["cursor"]],
  ["elevenlabs", ["eleven labs", "elevenlabs"]],
  ["grok", ["grok"]],
  ["notion", ["notion ai", "notion"]],
  ["canva", ["canva pro", "canva"]],
  ["lovable", ["lovable"]],
  ["runway", ["runway"]],
  ["suno", ["suno"]],
  ["starbucks", ["starbucks"]],
  ["mcdonalds", ["mcdonalds", "mc donalds", "mequi"]],
  ["burgerking", ["burger king"]],
  ["carrefour", ["carrefour"]],
  ["assai", ["assai"]],
  ["paodeacucar", ["pao de acucar"]],
  ["drogasil", ["drogasil"]],
  ["drogaraia", ["droga raia"]],
  ["airbnb", ["airbnb"]],
  ["steam", ["steam"]],
];

const RE_MARCAS: [string, RegExp][] = MARCAS.map(([chave, nomes]) => [
  chave,
  new RegExp(`(?:^|[^a-z0-9])(?:${nomes.map((n) => n.replace(/ /g, "\\s*")).join("|")})(?=$|[^a-z0-9])`),
]);

/** A marca reconhecida na frase (sem o valor, para «99» não ser o preço), ou `null`. */
export function lerMarca(frase: string): string | null {
  const v = escolherValor(frase);
  const s = semAcento(v ? `${frase.slice(0, v.inicio)} ${frase.slice(v.fim)}` : frase);
  for (const [chave, re] of RE_MARCAS) if (re.test(s)) return chave;
  return null;
}

// ── Descrição ───────────────────────────────────────────────────────────────

const VERBOS_INICIO =
  /^(?:(?:eu|hoje|ontem|anteontem)\s+)*(?:gastei|paguei|comprei|torrei|dei|foi|foram|deu|saiu|custou|anota(?:\s+ai)?|anote|registra|lanca|coloca|bota|mais\s+um\s+gasto|gasto(?:\s+de)?|despesa(?:\s+de)?)\b[\s:,-]*/;
const PREPOSICOES = /^(?:em|de|do|da|dos|das|no|na|nos|nas|com|pra|pro|para|por|pelo|pela|um|uma|o|a|os|as)\b\s*/;
const PREPOSICOES_FIM = /\s*\b(?:em|de|do|da|no|na|com|pra|pro|para|por|pelo|pela|e|um|uma)$/;

/**
 * O que foi comprado, curto, como a pessoa disse: tira o verbo do começo
 * («gastei», «paguei»), o valor, a forma de pagamento e o quando.
 * «gastei 20 em sorvete» → «sorvete»; «paguei R$ 150 de luz» → «luz».
 */
export function lerDescricao(frase: string): string {
  const v = escolherValor(frase);
  let s = frase;
  if (v) s = `${s.slice(0, v.inicio)} ${s.slice(v.fim)}`;
  // trabalha numa cópia sem acento, para achar os cortes, e devolve com o acento original
  const cortes: RegExp[] = [
    /\b(?:reais|real|conto|contos|pila|pilas|mangos?)\b|r\$|\$/g,
    /\b(?:no|na|com|pelo|pela|em|via)?\s*(?:cartao(?:\s+de\s+(?:credito|debito))?|credito|debito|pix|dinheiro|boleto|vale[\s-]refeicao|vale[\s-]alimentacao|especie)\b/g,
    /\b(?:hoje|ontem|anteontem)\b/g,
    /\b(?:na|no|nesta|neste|essa|esse|nessa|nesse|semana passada na|semana passada no)?\s*(?:segunda|terca|quarta|quinta|sexta)(?:-feira)?\b|\b(?:no|neste|nesse)?\s*(?:sabado|domingo)\b/g,
    /\b(?:no|em)?\s*dia\s+\d{1,2}\b|\b(?:em|no|dia)?\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g,
  ];
  for (const re of cortes) s = apagar(s, re);
  let limpo = s.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i++) {
    const antes = limpo;
    limpo = cortarPeloComeco(limpo, VERBOS_INICIO);
    limpo = cortarPeloComeco(limpo, PREPOSICOES);
    limpo = limpo.replace(/^[\s,.;:!-]+|[\s,.;:!?-]+$/g, "");
    const fim = PREPOSICOES_FIM.exec(semAcento(limpo));
    if (fim) limpo = limpo.slice(0, fim.index).trim();
    if (limpo === antes) break;
  }
  return limpo.slice(0, MAX_DESCRICAO);
}

/** Apaga da frase os trechos que `re` (sem acento) acha, mantendo o resto com acento. */
function apagar(frase: string, re: RegExp): string {
  const s = semAcento(frase);
  // a normalização mantém o comprimento quando só tira acento de letras latinas comuns
  if (s.length !== frase.length) return frase.replace(re, " ");
  let out = "";
  let ultimo = 0;
  for (const m of s.matchAll(re)) {
    out += frase.slice(ultimo, m.index) + " ";
    ultimo = (m.index ?? 0) + m[0].length;
  }
  return out + frase.slice(ultimo);
}

function cortarPeloComeco(frase: string, re: RegExp): string {
  const m = re.exec(semAcento(frase));
  return m ? frase.slice(m[0].length).trim() : frase;
}

// ── A frase inteira ─────────────────────────────────────────────────────────

export type GastoLido = {
  valorCentavos: number;
  descricao: string;
  categoria: Categoria;
  data: string;
  forma: string | null;
  marca: string | null;
};

/** «gastei 20 em sorvete» → o gasto. `null` = não achou valor. Descrição vazia vira «gasto». */
export function lerGasto(frase: string, hoje: string): GastoLido | null {
  const valor = lerValor(frase);
  if (valor == null || valor <= 0 || valor > MAX_CENTAVOS) return null;
  const descricao = lerDescricao(frase) || "gasto";
  return {
    valorCentavos: valor,
    descricao,
    categoria: categorizar(descricao, frase),
    data: lerData(frase, hoje),
    forma: lerForma(frase),
    marca: lerMarca(frase),
  };
}

// ── Parcelado (06/12) ───────────────────────────────────────────────────────
//
// Regra (decisão padrão, revisável): «X em Nx» / «X parcelado em N» = X é o
// TOTAL; «Nx de Y» / «N parcelas de Y» = Y é a PARCELA. Sem como saber
// («TV 10x 120», «parcelei em 10x 1200»), o Matheus IV pergunta.

export const MAX_PARCELAS = 48;

export type ParcelasLidas = {
  n: number;
  /** De que é o valor da frase: do total, de cada parcela, ou não dá para saber. */
  valorE: "total" | "parcela" | "duvida";
  /** A frase sem o trecho das parcelas — é dela que sai valor, descrição e categoria. */
  frase: string;
};

const NUM_PARCELA = String.raw`(?:r\$\s*)?\d[\d.]*(?:,\d{1,2})?`;
const VEZES = String.raw`(?:x|×|vezes|parcelas)`;
const FIM = String.raw`(?![a-z0-9])`;
const RE_PARCELA_DE = new RegExp(String.raw`(?<![\d,.])(\d{1,2})\s*${VEZES}\s+(?:iguais\s+)?de\s+(${NUM_PARCELA})`, "i");
const RE_PARCELADO_EM = new RegExp(String.raw`\b(?:parcelad[oa]s?|parcelei|dividid[oa]s?|dividi)\s+(?:em\s+)?(\d{1,2})\s*${VEZES}?${FIM}`, "i");
const RE_EM_VEZES = new RegExp(String.raw`\bem\s+(\d{1,2})\s*${VEZES}${FIM}`, "i");
const RE_SO_VEZES = new RegExp(String.raw`(?<![\d,.])(\d{1,2})\s*(?:x|×|vezes)${FIM}`, "i");
const RE_JUROS = /\b(?:sem|com)\s+juros\b|\bparcelad[oa]s?\b|\bparcelei\b/gi;

/** As parcelas da frase, ou `null` (à vista, ou «1x»). `n` fora de 2–48 vem assim mesmo: quem chama recusa. */
export function lerParcelas(frase: string): ParcelasLidas | null {
  const tirar = (m: RegExpExecArray, pelo = " ") => `${frase.slice(0, m.index)}${pelo}${frase.slice(m.index + m[0].length)}`;
  const limpa = (s: string) => s.replace(RE_JUROS, " ").replace(/\s+/g, " ").trim();
  let m = RE_PARCELA_DE.exec(frase);
  if (m) {
    const n = Number(m[1]);
    return n < 2 ? null : { n, valorE: "parcela", frase: limpa(tirar(m, ` ${m[2]} `)) };
  }
  m = RE_PARCELADO_EM.exec(frase) ?? RE_EM_VEZES.exec(frase);
  if (m) {
    const n = Number(m[1]);
    if (n < 2) return null;
    const antes = frase.slice(0, m.index);
    return { n, valorE: lerValor(antes) != null ? "total" : "duvida", frase: limpa(tirar(m)) };
  }
  m = RE_SO_VEZES.exec(frase);
  if (m) {
    const n = Number(m[1]);
    return n < 2 ? null : { n, valorE: "duvida", frase: limpa(tirar(m)) };
  }
  return null;
}

/** O total em `n` parcelas de centavo inteiro; a sobra da divisão vai na 1ª — a soma bate exata. */
export function dividirParcelas(totalCentavos: number, n: number): number[] {
  const base = Math.floor(totalCentavos / n);
  const v = Array.from({ length: n }, () => base);
  v[0] += totalCentavos - base * n;
  return v;
}

/** As datas das parcelas: a 1ª no dia da compra, as outras no mesmo dia dos meses seguintes (31 → último dia do mês). */
export function datasParcelas(data: string, n: number): string[] {
  const ano = Number(data.slice(0, 4));
  const mes = Number(data.slice(5, 7)) - 1;
  const dia = Number(data.slice(8, 10));
  return Array.from({ length: n }, (_, i) => {
    const a = ano + Math.floor((mes + i) / 12);
    const m = ((mes + i) % 12) + 1;
    const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
    return `${a}-${String(m).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
  });
}

/** "2027-09-06" → «set/2027». */
export function mesCurto(data: string): string {
  return `${MESES[Number(data.slice(5, 7)) - 1].slice(0, 3)}/${data.slice(0, 4)}`;
}

/** «TV (3/10)»; à vista, só a descrição. */
export function descricaoComParcela(d: Pick<Despesa, "descricao" | "parcela">): string {
  return d.parcela ? `${d.descricao} (${d.parcela.num}/${d.parcela.total})` : d.descricao;
}

/**
 * «Anotei: R$ 1.200,00 em 10× de R$ 120,00 · TV · Compras · 1ª hoje, última em set/2027».
 * Com sobra de centavo: «… em 3× de R$ 333,33 (1ª de R$ 333,34) …».
 */
export function confirmacaoParcelado(
  parcelas: Pick<Despesa, "valorCentavos" | "data">[],
  g: Pick<Despesa, "descricao" | "categoria" | "forma">,
  hoje: string,
): string {
  const total = parcelas.reduce((s, p) => s + p.valorCentavos, 0);
  const [p1, p2] = parcelas;
  const ultima = parcelas[parcelas.length - 1];
  const sobra = p2 && p1.valorCentavos !== p2.valorCentavos ? ` (1ª de ${reais(p1.valorCentavos)})` : "";
  const partes = [
    `${reais(total)} em ${parcelas.length}× de ${reais((p2 ?? p1).valorCentavos)}${sobra}`,
    g.descricao,
    g.categoria,
    `1ª ${quandoGasto(p1.data, hoje)}, última em ${mesCurto(ultima.data)}`,
  ];
  if (g.forma) partes.push(g.forma);
  return `Anotei: ${partes.join(" · ")}`;
}

/** O que já está comprometido em parcelas DEPOIS de `depoisDe` ("AAAA-MM-DD"). */
export function aVencerCentavos(despesas: Pick<Despesa, "valorCentavos" | "data" | "parcela">[], depoisDe: string): number {
  return despesas.reduce((s, d) => (d.parcela && d.data > depoisDe ? s + d.valorCentavos : s), 0);
}

export type InfoParcela = { num: number; total: number; compraCentavos: number; faltam: number; faltamCentavos: number };

/** «R$ 1.200,00 em 10× · faltam 7 (R$ 840,00)»: o grupo (só as parcelas ativas) visto desta parcela. */
export function infoParcela(d: Pick<Despesa, "parcela">, grupo: Pick<Despesa, "valorCentavos" | "parcela">[]): InfoParcela | null {
  if (!d.parcela) return null;
  const doGrupo = grupo.filter((x) => x.parcela?.grupo === d.parcela!.grupo);
  const depois = doGrupo.filter((x) => x.parcela!.num > d.parcela!.num);
  return {
    num: d.parcela.num,
    total: d.parcela.total,
    compraCentavos: doGrupo.reduce((s, x) => s + x.valorCentavos, 0),
    faltam: depois.length,
    faltamCentavos: depois.reduce((s, x) => s + x.valorCentavos, 0),
  };
}

// ── Como se escreve ─────────────────────────────────────────────────────────

/** 2000 → «R$ 20,00»; 123456 → «R$ 1.234,56». */
export function reais(centavosV: number): string {
  const neg = centavosV < 0;
  const c = Math.abs(Math.round(centavosV));
  const inteiro = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-" : ""}R$ ${inteiro},${String(c % 100).padStart(2, "0")}`;
}

/** «hoje», «ontem», «sexta, 04/12». */
export function quandoGasto(data: string, hoje: string): string {
  if (data === hoje) return "hoje";
  if (data === somarDias(hoje, -1)) return "ontem";
  return diaCurto(data);
}

/** «Anotei: R$ 20,00 · sorvete · Alimentação · hoje» (+ « · pix» se disse a forma). */
export function confirmacaoGasto(g: Pick<Despesa, "valorCentavos" | "descricao" | "categoria" | "data" | "forma">, hoje: string): string {
  const partes = [reais(g.valorCentavos), g.descricao, g.categoria, quandoGasto(g.data, hoje)];
  if (g.forma) partes.push(g.forma);
  return `Anotei: ${partes.join(" · ")}`;
}

/** Uma linha da lista: «sex, 04/12 · R$ 20,00 · sorvete (Alimentação)». */
export function linhaGasto(d: Pick<Despesa, "valorCentavos" | "descricao" | "categoria" | "data" | "parcela">, hoje: string): string {
  return `${quandoGasto(d.data, hoje)} · ${reais(d.valorCentavos)} · ${descricaoComParcela(d)} (${d.categoria})`;
}

// ── Mês ─────────────────────────────────────────────────────────────────────

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function mesValido(mes: unknown): mes is string {
  return typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
}

/** "2026-11" → «novembro de 2026». */
export function nomeMes(mes: string): string {
  return `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
}

/** "2026-12-06" → "2026-11". */
export function mesAnterior(hoje: string): string {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, "0")}`;
}

/** O primeiro e o último dia de "AAAA-MM". */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  const ano = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, "0")}` };
}

// ── Resumo ──────────────────────────────────────────────────────────────────

export type LinhaCategoria = { categoria: Categoria; totalCentavos: number; quantos: number; fracao: number };

export type ResumoGastos = {
  mes: string;
  totalCentavos: number;
  quantos: number;
  /** Só as categorias com gasto, da maior para a menor. */
  porCategoria: LinhaCategoria[];
  /** O maior gasto do mês (`null` sem gasto). */
  maior: Pick<Despesa, "valorCentavos" | "descricao" | "data"> | null;
};

export function resumoDoMes(despesas: Pick<Despesa, "valorCentavos" | "categoria" | "data" | "descricao">[], mes: string): ResumoGastos {
  const doMes = despesas.filter((d) => d.data.startsWith(mes));
  const total = doMes.reduce((s, d) => s + d.valorCentavos, 0);
  const mapa = new Map<Categoria, { t: number; n: number }>();
  for (const d of doMes) {
    const x = mapa.get(d.categoria) ?? { t: 0, n: 0 };
    x.t += d.valorCentavos;
    x.n++;
    mapa.set(d.categoria, x);
  }
  const porCategoria = [...mapa.entries()]
    .map(([categoria, x]) => ({ categoria, totalCentavos: x.t, quantos: x.n, fracao: total ? x.t / total : 0 }))
    .sort((a, b) => b.totalCentavos - a.totalCentavos || CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria));
  const maior = doMes.reduce<ResumoGastos["maior"]>(
    (m, d) => (!m || d.valorCentavos > m.valorCentavos ? { valorCentavos: d.valorCentavos, descricao: d.descricao, data: d.data } : m),
    null,
  );
  return { mes, totalCentavos: total, quantos: doMes.length, porCategoria, maior };
}

/** «34%» — inteiro; abaixo de 1%, «<1%». */
export function porcento(fracao: number): string {
  if (fracao > 0 && fracao < 0.005) return "<1%";
  return `${Math.round(fracao * 100)}%`;
}

/**
 * O resumo em texto, para a pergunta «quanto gastei esse mês?» e para a
 * mensagem do dia 1. `categoria`: só ela («quanto foi de alimentação?»).
 */
export function textoResumoGastos(r: ResumoGastos, opcoes: { categoria?: Categoria | null; mesAtual?: boolean } = {}): string {
  const quando = opcoes.mesAtual ? "este mês" : `em ${nomeMes(r.mes)}`;
  if (opcoes.categoria) {
    const l = r.porCategoria.find((x) => x.categoria === opcoes.categoria);
    if (!l) return `Nenhum gasto de ${opcoes.categoria} ${quando}.`;
    return `${opcoes.categoria} ${quando}: *${reais(l.totalCentavos)}* em ${l.quantos} ${l.quantos === 1 ? "gasto" : "gastos"} (${porcento(l.fracao)} do total de ${reais(r.totalCentavos)}).`;
  }
  if (!r.quantos) return `Nenhum gasto anotado ${quando}.`;
  const linhas = r.porCategoria.map((l) => `• ${l.categoria}: ${reais(l.totalCentavos)} (${porcento(l.fracao)})`);
  const cab = `Gastos ${quando}: *${reais(r.totalCentavos)}* em ${r.quantos} ${r.quantos === 1 ? "lançamento" : "lançamentos"}.`;
  return [cab, ...linhas].join("\n");
}

/** O nome do arquivo que a pessoa recebe: «despesas-gustavo-novembro-2026.xlsx». */
export function nomeArquivoRelatorio(mes: string, ext: "xlsx" | "png", nome?: string | null): string {
  const primeiro = semAcento(primeiroNomeDe(nome ?? "")).replace(/[^a-z0-9]+/g, "");
  const [m, ano] = nomeMes(mes).split(" de ");
  return ["despesas", primeiro, semAcento(m), ano].filter(Boolean).join("-") + `.${ext}`;
}

/** Onde o relatório mora no balde privado (sem nome nem acento na chave): `<telefone>/<mes>/gastos-<mes>.<ext>`. */
export function caminhoRelatorio(telefone: string, mes: string, ext: "xlsx" | "png"): string {
  return `${telefone.replace(/\D/g, "")}/${mes}/gastos-${mes}.${ext}`;
}

function primeiroNomeDe(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? "";
}

/** «novembro de 2026» → «Novembro de 2026». */
export function mesTitulo(mes: string): string {
  const n = nomeMes(mes);
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// ── Semanas e comparação ────────────────────────────────────────────────────

/** O mês em blocos de 7 dias pelo dia do mês: 1–7, 8–14, 15–21, 22–fim. */
export function porSemana(despesas: Pick<Despesa, "valorCentavos" | "data">[], mes: string): { rotulo: string; totalCentavos: number }[] {
  const fim = Number(limitesDoMes(mes).ate.slice(8, 10));
  const blocos = [
    { de: 1, ate: 7 },
    { de: 8, ate: 14 },
    { de: 15, ate: 21 },
    { de: 22, ate: fim },
  ];
  return blocos.map((b) => ({
    rotulo: `${b.de}–${b.ate}`,
    totalCentavos: despesas
      .filter((d) => d.data.startsWith(mes))
      .filter((d) => {
        const dia = Number(d.data.slice(8, 10));
        return dia >= b.de && dia <= b.ate;
      })
      .reduce((s, d) => s + d.valorCentavos, 0),
  }));
}

/** A variação de um mês para o outro: `null` quando o mês anterior não tem gasto (não há base). */
export function variacao(atual: number, anterior: number | null | undefined): number | null {
  if (!anterior) return null;
  return (atual - anterior) / anterior;
}

/** −0,08 → «−8%»; 0,4 → «+40%»; 0 → «0%»; `null` → «—». */
export function variacaoTexto(v: number | null): string {
  if (v == null) return "—";
  const p = Math.round(v * 100);
  return p === 0 ? "0%" : `${p > 0 ? "+" : "−"}${Math.abs(p)}%`;
}

// ── A mensagem do dia 1 ─────────────────────────────────────────────────────

/**
 * O texto que acompanha o relatório (quadro Gastos-Conversa, aprovado 06/12):
 * «Bom dia, Gustavo! Seu relatório de *novembro* está pronto.» + total, a
 * comparação com o mês anterior e as duas maiores categorias.
 * `comAnexos`: dentro da janela de 24 h o gráfico e a planilha vão logo abaixo;
 * fora dela, o convite a responder «relatório».
 */
export function textoRelatorioGastos(nome: string, r: ResumoGastos, anterior: ResumoGastos | null, comAnexos: boolean): string {
  const mesNome = nomeMes(r.mes).split(" de ")[0];
  const linhas = [`Bom dia, ${primeiroNomeDe(nome) || "tudo bem"}! Seu relatório de *${mesNome}* está pronto.`, ""];
  const v = variacao(r.totalCentavos, anterior?.totalCentavos);
  const ant = nomeMes(mesAnterior(`${r.mes}-01`)).split(" de ")[0];
  const comp = v == null ? "" : Math.round(v * 100) === 0 ? `, o mesmo que ${ant}` : `, ${Math.abs(Math.round(v * 100))}% ${v < 0 ? "a menos" : "a mais"} que ${ant}`;
  linhas.push(`Total: *${reais(r.totalCentavos)}* em ${r.quantos} ${r.quantos === 1 ? "lançamento" : "lançamentos"}${comp}.`);
  const [a, b] = r.porCategoria;
  if (a) {
    linhas.push(
      `${a.categoria} foi o maior gasto (${reais(a.totalCentavos)}, ${porcento(a.fracao)})${b ? `, seguida de ${b.categoria} (${reais(b.totalCentavos)})` : ""}.`,
    );
  }
  linhas.push("", comAnexos ? "O gráfico e a planilha vão aqui embaixo." : "Responda *relatório* que eu mando o gráfico e a planilha.");
  return linhas.join("\n");
}
