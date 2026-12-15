/**
 * GLOSSÁRIO do M4 Contas — texto fixo, escrito à mão, palavra por palavra.
 *
 * Mesmo espírito de `criteriosTexto.ts`: o modelo NÃO redige definição
 * financeira. Definição gerada soa perfeita e pode estar errada, e sobre termo
 * financeiro quem lê não tem como conferir de bate-pronto. Aqui é conteúdo
 * escrito por gente; a ferramenta só entrega.
 *
 * TRAVA: termo que não está nesta lista o Orion NÃO define. Nunca.
 */

/** Qual número real acompanha o verbete, quando existe. Vazio = só definição. */
export type CampoDoVerbete =
  | "mora"
  | "saldoDevedor"
  | "capitalizacao"
  | "liberadoVsFinanciado";

export interface Verbete {
  /** identificador estável (usado em log de uso e testes) */
  id: string;
  /** como o termo aparece na tela */
  termo: string;
  /** as formas pelas quais a pessoa pergunta */
  sinonimos: string[];
  /** 1–2 frases, português claro, sem jargão que precise de outro verbete */
  definicao: string;
  /** onde o termo é impresso no produto */
  onde: string;
  /** número real que acompanha, quando o termo é um campo do sistema */
  campo?: CampoDoVerbete;
}

export const VERBETES: Verbete[] = [
  {
    id: "mora",
    termo: "Mora",
    sinonimos: ["mora", "encargos moratorios", "encargo moratorio", "juros de mora", "multa por atraso", "moratorios"],
    definicao:
      "Encargo cobrado pelo banco quando a parcela é paga depois do vencimento. É proporcional ao atraso e vem somado à parcela, separado dos juros normais do contrato.",
    onde: "Coluna de encargos moratórios no cronograma de parcelas e no total já pago da dívida.",
    campo: "mora",
  },
  {
    id: "encargos_remuneratorios",
    termo: "Encargos remuneratórios",
    sinonimos: ["encargos remuneratorios", "encargo remuneratorio", "juros da parcela", "juros remuneratorios"],
    definicao:
      "É o juro normal do contrato: o que o banco cobra pelo dinheiro emprestado, calculado sobre o saldo devedor do mês. Dentro de cada parcela, é a parte que não abate a dívida.",
    onde: "Coluna do cronograma de parcelas e na composição da parcela do mês.",
  },
  {
    id: "cet",
    termo: "CET",
    sinonimos: ["cet", "custo efetivo total"],
    definicao:
      "Custo Efetivo Total: a taxa que junta tudo o que o empréstimo custa — juros, IOF, TAC, seguro e demais encargos. É sempre maior que a taxa de juros pura e é o número que permite comparar propostas de bancos diferentes.",
    onde: "Cadastro do contrato, em CET a.m. e CET a.a.",
  },
  {
    id: "taxa_am_aa",
    termo: "Taxa a.m. e a.a.",
    sinonimos: ["taxa am", "taxa aa", "a.m.", "a.a.", "ao mes", "ao ano", "taxa de juros", "taxa do contrato"],
    definicao:
      "a.m. é a taxa ao mês e a.a. é a mesma taxa expressa ao ano. Elas não se convertem por multiplicação simples: o juro incide sobre o saldo já acrescido do mês anterior, então a taxa ao ano é maior que doze vezes a mensal.",
    onde: "Cadastro do contrato e lista de contratos.",
  },
  {
    id: "saldo_devedor",
    termo: "Saldo devedor",
    sinonimos: ["saldo devedor", "saldo da divida", "quanto eu devo de saldo", "principal em aberto"],
    definicao:
      "Quanto ainda falta pagar de principal, sem os juros que só vão nascer nas parcelas futuras. É o valor que quitaria o contrato hoje, antes de descontos de antecipação.",
    onde: "Painel da dívida, cadastro do contrato e cronograma de parcelas.",
    campo: "saldoDevedor",
  },
  {
    id: "financiado_vs_liberado",
    termo: "Valor financiado e valor liberado",
    sinonimos: [
      "valor financiado", "valor liberado", "financiado vs liberado", "credito liberado",
      "diferenca entre financiado e liberado", "valor financiado e valor liberado",
    ],
    definicao:
      "Liberado é o dinheiro que entrou na conta. Financiado é a dívida assumida: o liberado mais o que foi cobrado na largada (IOF, TAC, prêmio do seguro e juros de carência). A diferença entre os dois é o custo de entrada da operação.",
    onde: "Cadastro do contrato e resumo da dívida.",
    campo: "liberadoVsFinanciado",
  },
  {
    id: "iof",
    termo: "IOF",
    sinonimos: ["iof", "imposto sobre operacoes financeiras"],
    definicao:
      "Imposto federal sobre operações de crédito. É cobrado uma única vez, na contratação, e normalmente não sai do caixa: entra somado ao valor financiado.",
    onde: "Cadastro do contrato, no bloco de custo de entrada.",
  },
  {
    id: "tac",
    termo: "TAC",
    sinonimos: ["tac", "taxa de abertura de credito", "tarifa de abertura"],
    definicao:
      "Tarifa de abertura de crédito: o que o banco cobra para montar a operação. Cobrada uma vez, na contratação, e somada ao valor financiado.",
    onde: "Cadastro do contrato, no bloco de custo de entrada.",
  },
  {
    id: "premio_seguro",
    termo: "Prêmio do seguro",
    sinonimos: ["premio do seguro", "premio seguro", "seguro do contrato", "seguro prestamista"],
    definicao:
      "O valor do seguro exigido pelo banco na contratação, quase sempre cobrindo morte ou invalidez do titular. É cobrado de uma vez e entra no valor financiado.",
    onde: "Cadastro do contrato, no bloco de custo de entrada.",
  },
  {
    id: "juros_carencia",
    termo: "Juros de ajuste de carência",
    sinonimos: ["juros de ajuste de carencia", "juros de carencia", "ajuste de carencia", "carencia"],
    definicao:
      "Quando a primeira parcela vence depois do prazo normal, o banco cobra o juro desse período extra. Esse valor é somado ao financiado em vez de ser pago na hora.",
    onde: "Cadastro do contrato, no bloco de custo de entrada.",
  },
  {
    id: "desconto_juros",
    termo: "Desconto de juros",
    sinonimos: ["desconto de juros", "desconto por antecipacao", "desconto juros"],
    definicao:
      "Ao comprar uma parcela antes do vencimento, o juro que ainda não correu não é devido — o banco abate esse pedaço. Esse abatimento é o desconto de juros, e é de onde vem a economia da amortização antecipada.",
    onde: "Cronograma de parcelas e histórico de amortizações.",
  },
  {
    id: "amortizacao_antecipada",
    termo: "Amortização antecipada",
    sinonimos: [
      "amortizacao antecipada", "amortizacao", "amortizar", "antecipacao de parcela",
      "quitacao antecipada", "comprar parcela",
    ],
    definicao:
      "Colocar dinheiro extra, fora do vencimento, para comprar parcelas futuras do contrato. Não é a parcela paga no dia: é dinheiro adicional que encurta a dívida e evita o juro que ainda não correu.",
    onde: "Histórico de amortizações, simulador e plano de amortização.",
  },
  {
    id: "capitalizacao",
    termo: "Capitalização retida",
    sinonimos: ["capitalizacao", "capitalizacao retida", "capitalizacao antecipada", "titulo de capitalizacao"],
    definicao:
      "Dinheiro preso em título de capitalização exigido pelo banco como garantia do contrato. Não é despesa: volta para o caixa quando o contrato é liquidado.",
    onde: "Cadastro do contrato e resumo da dívida.",
    campo: "capitalizacao",
  },
  {
    id: "reinvestir",
    termo: "Reinvestir as parcelas liberadas e a capitalização resgatada",
    sinonimos: [
      "reinvestir", "reinvestir as parcelas", "parcelas liberadas", "reinvestimento",
      "reinvestir parcelas liberadas",
    ],
    definicao:
      "Quando um contrato é quitado, a parcela mensal dele deixa de sair do caixa. Reinvestir é usar esse dinheiro que sobrou para amortizar os contratos restantes, em vez de devolvê-lo ao caixa. O mesmo interruptor vale para a capitalização retida: quando o contrato é liquidado, o título resgatado entra no orçamento de amortização do mês seguinte. É o padrão da simulação.",
    onde: "Simulador de amortização e premissas do plano.",
  },
  {
    id: "resultado_congelado",
    termo: "Resultado congelado (mês fechado)",
    sinonimos: [
      "resultado congelado", "mes fechado", "congelamento", "fechar o mes", "mes congelado", "fechamento do mes",
    ],
    definicao:
      "Mês cujo resultado foi conferido e travado: os lançamentos não mudam mais e o valor passa a valer como número oficial daquele mês. Serve para que projeção e histórico não andem para trás quando alguém corrige um lançamento antigo.",
    onde: "Fechar mês, na aba Resumo — grava o resultado e o caixa do mês (o que o portal do investidor lê); base das projeções.",
  },
  {
    id: "resultado_liquido",
    termo: "Resultado líquido",
    sinonimos: ["resultado liquido", "lucro", "resultado do mes", "sobra do mes", "lucro liquido"],
    definicao:
      "O que sobra no mês depois de tirar todas as despesas do faturamento. Positivo é lucro, negativo é prejuízo.",
    onde: "Resumo do mês, DRE e painel.",
  },
  {
    id: "margem",
    termo: "Margem",
    sinonimos: ["margem", "margem liquida", "margem do mes", "percentual de lucro"],
    definicao:
      "O resultado líquido dividido pelo faturamento, em porcentagem. Diz quanto de cada real faturado virou sobra.",
    onde: "Resumo do mês e painel.",
  },
  {
    id: "extras",
    termo: "Extras (lançamentos avulsos)",
    sinonimos: [
      "extras", "extra", "lancamentos avulsos", "lancamento avulso", "despesa extra",
      "entrada extra", "avulso",
    ],
    definicao:
      "Lançamentos que não fazem parte da rotina do mês: uma reforma, uma rescisão, uma entrada pontual. Ficam separados das linhas fixas para que a média mensal não seja distorcida por um evento único.",
    onde: "Lançamentos do mês, cadastros e listas de extras.",
  },
  {
    id: "teto_saida",
    termo: "Teto de saída mensal",
    sinonimos: ["teto de saida", "teto mensal", "teto de saida mensal", "limite de saida"],
    definicao:
      "Limite total do que sai do caixa no mês com a dívida: as parcelas normais mais a amortização extra. O simulador amortiza só o que couber embaixo desse teto.",
    onde: "Simulador de amortização, modo teto de saída.",
  },
  {
    id: "aporte",
    termo: "Aporte",
    sinonimos: ["aporte", "aporte pontual", "entrada de dinheiro", "injecao de caixa"],
    definicao:
      "Dinheiro que entra uma única vez, num mês específico, para amortizar. Diferente do valor mensal, que se repete todo mês.",
    onde: "Simulador de amortização e plano.",
  },
];

/** Acentos fora, minúsculas, espaços colapsados. */
export function normTermo(v: string): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PALAVRAS_VAZIAS = new Set([
  "o", "a", "os", "as", "que", "e", "de", "do", "da", "dos", "das", "um", "uma",
  "significa", "quer", "dizer", "serve", "para", "isso", "eh", "e", "no", "na",
]);

/**
 * Acha o verbete pelo que a pessoa escreveu. Casamento exato primeiro; depois
 * o sinônimo mais longo contido no texto. Sem palpite: se nada casar, é null e
 * o Orion recusa — nunca inventa definição.
 */
export function acharVerbete(texto: string | null | undefined): Verbete | null {
  const t = normTermo(texto ?? "");
  if (!t) return null;

  for (const v of VERBETES) {
    if (normTermo(v.termo) === t) return v;
    if (v.sinonimos.some((s) => normTermo(s) === t)) return v;
  }

  let melhor: { v: Verbete; peso: number } | null = null;
  for (const v of VERBETES) {
    for (const s of [v.termo, ...v.sinonimos]) {
      const n = normTermo(s);
      if (n.length < 3 || PALAVRAS_VAZIAS.has(n)) continue;
      const casa = new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`).test(t);
      if (casa && (!melhor || n.length > melhor.peso)) melhor = { v, peso: n.length };
    }
  }
  return melhor?.v ?? null;
}

/** Lista de termos para a recusa — é o que o Orion sabe explicar. */
export function termosDoGlossario(): string[] {
  return VERBETES.map((v) => v.termo);
}

/** Recusa determinística. Nenhuma definição é gerada aqui, nem em lugar nenhum. */
export function textoDeRecusa(termo: string): string {
  const pedido = String(termo ?? "").trim();
  return [
    pedido
      ? `“${pedido}” não faz parte do vocabulário do M4 Contas, então eu não defino esse termo — definição de finanças eu só entrego quando está escrita no glossário do produto.`
      : "Não entendi qual termo você quer que eu explique.",
    "",
    "O que eu sei explicar:",
    termosDoGlossario().map((t) => `• ${t}`).join("\n"),
  ].join("\n");
}
