// CASOS DE REGRESSÃO DO ROTEADOR DO ORION.
//
// >>> TODA mudança no prompt do roteador (src/lib/finance/ia/prompt.ts) ou no
// >>> catálogo de ferramentas exige rodar `bun run test:roteador` ANTES de publicar. <<<
//
// Consertar uma pergunta e quebrar três em silêncio é o modo de falha mais
// provável do Orion. Este arquivo é a rede.
//
// Contexto assumido nos casos: unidade "Rio das Pedras", período JULHO/2026.

export const CTX_TESTE = { unitNome: "Rio das Pedras", year: 2026, month: 6 }; // month 0-indexed = julho

export type EsperaEscalar = RegExp | number | string | boolean;
/** Um argumento esperado: escalar, ou uma lista de objetos (aportes, faixas). */
export type EsperaArg = EsperaEscalar | Record<string, EsperaEscalar>[];

export interface CasoRoteador {

  pergunta: string;
  /** turnos anteriores, quando a pergunta depende do contexto da conversa */
  historico?: { pergunta: string; resposta: string; ferramenta?: string | null }[];
  espera: {
    /** null = nenhuma ferramenta deve ser escolhida */
    ferramenta: string | null;
    /** outras escolhas igualmente defensáveis (não conta como erro) */
    alternativas?: string[];
    /** validação frouxa dos argumentos: regex para texto, valor exato para número.
     *  Listas (ex.: `aportes`) são conferidas item a item, campo a campo. */
    args?: Record<string, EsperaArg>;

    /** quando a pergunta deve virar MAIS DE UMA chamada (ex.: faixa de dois valores) */
    segunda?: { ferramenta: string; args?: Record<string, EsperaArg> };

    saudacao?: boolean;
    /** classificação esperada do roteador (conversa/fora/ambiguo/dados) */
    tipo?: "dados" | "conversa" | "fora" | "ambiguo";
  };
}

export const CASOS: CasoRoteador[] = [
  /* ---------------------------- resumoDoMes ---------------------------- */
  { pergunta: "como foi o resultado desse mês?", espera: { ferramenta: "resumoDoMes", args: { mes: 7, ano: 2026 } } },
  // fronteira panorama x linha — "resultado" também é nome de linha do DRE
  { pergunta: "como foi o mês?", espera: { ferramenta: "resumoDoMes" } },
  { pergunta: "como fechou junho?", espera: { ferramenta: "resumoDoMes", args: { mes: 6 } } },
  { pergunta: "e aí, como foi julho?", espera: { ferramenta: "resumoDoMes", args: { mes: 7 } } },
  { pergunta: "quanto foi o resultado líquido em junho?", espera: { ferramenta: "linhaDoMes", args: { alvo: /resultado/i, mes: 6 } } },
  { pergunta: "me dá o resumo de junho", espera: { ferramenta: "resumoDoMes", args: { mes: 6 } } },
  { pergunta: "qual foi a margem em maio de 2026?", espera: { ferramenta: "resumoDoMes", alternativas: ["linhaDoMes"] } },
  { pergunta: "fechamos no azul no mês passado?", espera: { ferramenta: "resumoDoMes", alternativas: ["linhaDoMes", "fechamentoDoMes"] } },
  { pergunta: "quanto sobrou em abril?", espera: { ferramenta: "resumoDoMes", alternativas: ["linhaDoMes"] } },

  /* ----------------------------- linhaDoMes ---------------------------- */
  // Composição de grupo: ambas as ferramentas devolvem a composição do grupo.
  { pergunta: "quanto tenho de folha em junho de 2026?", espera: { ferramenta: "linhaDoMes", alternativas: ["detalharGrupo"], args: { alvo: /folha|pessoal/i, mes: 6, ano: 2026 } } },
  { pergunta: "do que é feita a minha folha?", espera: { ferramenta: "detalharGrupo", alternativas: ["linhaDoMes"] } },
  { pergunta: "o que compõe a ocupação em junho?", espera: { ferramenta: "detalharGrupo", alternativas: ["linhaDoMes"], args: { mes: 6 } } },
  { pergunta: "quanto foi de manutenção em junho e do que é feito?", espera: { ferramenta: "detalharGrupo", alternativas: ["linhaDoMes"], args: { mes: 6 } } },
  { pergunta: "quanto foi a folha em julho?", espera: { ferramenta: "linhaDoMes", args: { alvo: /folha|pessoal/i, mes: 7 } } },
  { pergunta: "quanto gastamos com pessoal esse mês?", espera: { ferramenta: "linhaDoMes", args: { alvo: /folha|pessoal|salari/i } } },
  { pergunta: "qual o valor do aluguel em junho?", espera: { ferramenta: "linhaDoMes", args: { alvo: /aluguel|loca/i, mes: 6 } } },
  { pergunta: "quanto pagamos de locação em junho?", espera: { ferramenta: "linhaDoMes", args: { alvo: /aluguel|loca/i, mes: 6 } } },
  { pergunta: "quanto veio de luz nesse mês?", espera: { ferramenta: "linhaDoMes", args: { alvo: /luz|energia/i } } },
  { pergunta: "quanto foi a conta de energia em maio?", espera: { ferramenta: "linhaDoMes", args: { alvo: /luz|energia/i, mes: 5 } } },
  { pergunta: "qual foi o faturamento de julho?", espera: { ferramenta: "linhaDoMes", args: { alvo: /faturamento|receita/i, mes: 7 } } },
  { pergunta: "quanto gastamos de marketing esse mês?", espera: { ferramenta: "linhaDoMes", args: { alvo: /marketing|mkt/i } } },
  { pergunta: "quanto de salários saiu em fevereiro?", espera: { ferramenta: "linhaDoMes", args: { alvo: /sal[áa]ri|folha|pessoal/i, mes: 2 } } },

  /* ---------------------------- compararMeses --------------------------- */
  { pergunta: "compara julho com junho", espera: { ferramenta: "compararMeses" } },
  { pergunta: "a folha subiu em relação ao mês passado?", espera: { ferramenta: "compararMeses", args: { alvo: /folha|pessoal/i } } },
  { pergunta: "o faturamento de julho foi maior que o de julho do ano passado?", espera: { ferramenta: "compararMeses", args: { alvo: /faturamento|receita/i } } },
  { pergunta: "quanto o aluguel variou de maio para junho?", espera: { ferramenta: "compararMeses", args: { alvo: /aluguel|loca/i } } },
  {
    pergunta: "e em junho?",
    historico: [{ pergunta: "quanto foi a folha em julho?", resposta: "A folha de julho foi R$ 100.000,00.", ferramenta: "linhaDoMes" }],
    espera: { ferramenta: "compararMeses", alternativas: ["linhaDoMes"], args: { alvo: /folha|pessoal/i } },
  },
  {
    pergunta: "e o mês anterior?",
    historico: [{ pergunta: "qual o resultado desse mês?", resposta: "O resultado de julho foi R$ 40.000,00.", ferramenta: "resumoDoMes" }],
    espera: { ferramenta: "compararMeses", alternativas: ["resumoDoMes"] },
  },

  /* --------------------------- compararUnidades -------------------------- */
  { pergunta: "compara as unidades nesse mês", espera: { ferramenta: "compararUnidades" } },
  { pergunta: "qual unidade faturou mais em junho?", espera: { ferramenta: "compararUnidades", args: { alvo: /faturamento|receita/i, mes: 6 } } },
  { pergunta: "como está a folha em cada academia?", espera: { ferramenta: "compararUnidades", args: { alvo: /folha|pessoal/i } } },
  { pergunta: "compare o aluguel da Rio das Pedras com o da Taiaçupeba", espera: { ferramenta: "compararUnidades", args: { alvo: /aluguel|loca/i } } },

  /* ---------------------------- serieHistorica --------------------------- */
  { pergunta: "me mostra o faturamento mês a mês em 2026", espera: { ferramenta: "serieHistorica", args: { ano: 2026 } } },
  { pergunta: "como a folha evoluiu ao longo do ano?", espera: { ferramenta: "serieHistorica", args: { alvo: /folha|pessoal/i } } },
  { pergunta: "histórico do aluguel nos 12 meses de 2025", espera: { ferramenta: "serieHistorica", args: { ano: 2025 } } },
  { pergunta: "qual a média mensal de energia esse ano?", espera: { ferramenta: "serieHistorica", args: { alvo: /luz|energia/i } } },

  /* -------------------------- listarExtrasDoMes -------------------------- */
  { pergunta: "o que tivemos de despesas extras nesse mês?", espera: { ferramenta: "listarExtrasDoMes" } },
  { pergunta: "quais foram os lançamentos avulsos de junho?", espera: { ferramenta: "listarExtrasDoMes", args: { mes: 6 } } },
  { pergunta: "teve alguma entrada extra em julho?", espera: { ferramenta: "listarExtrasDoMes", args: { mes: 7 } } },
  { pergunta: "o que teve de diferente esse mês?", espera: { ferramenta: "listarExtrasDoMes" } },
  { pergunta: "me lista os extras parcelados do mês", espera: { ferramenta: "listarExtrasDoMes" } },

  /* ------------------------------ pagoAteAqui ---------------------------- */
  { pergunta: "quanto já pagamos das dívidas?", espera: { ferramenta: "pagoAteAqui" } },
  { pergunta: "quanto já foi pago dos financiamentos até agora?", espera: { ferramenta: "pagoAteAqui" } },
  { pergunta: "quanto já paguei de juros nos financiamentos?", espera: { ferramenta: "pagoAteAqui" } },
  { pergunta: "quantas parcelas já foram pagas?", espera: { ferramenta: "pagoAteAqui" } },

  /* --------------------------- explicarCriterios ------------------------- */
  { pergunta: "qual é a estratégia de amortização mais rápida e por quê?", espera: { ferramenta: "explicarCriterios" } },
  { pergunta: "por que atacar o vencimento mais distante quita mais rápido?", espera: { ferramenta: "explicarCriterios" } },
  { pergunta: "qual a diferença entre os critérios de amortização?", espera: { ferramenta: "explicarCriterios" } },

  /* ------------------------------ explicarTermo -------------------------- */
  { pergunta: "o que é mora?", espera: { ferramenta: "explicarTermo", args: { termo: /mora/i } } },
  { pergunta: "o que significa encargos moratórios?", espera: { ferramenta: "explicarTermo", args: { termo: /morat/i } } },
  { pergunta: "o que é CET?", espera: { ferramenta: "explicarTermo", args: { termo: /cet/i } } },
  { pergunta: "o que quer dizer capitalização retida?", espera: { ferramenta: "explicarTermo", args: { termo: /capitaliza/i } } },
  { pergunta: "para que serve reinvestir as parcelas liberadas?", espera: { ferramenta: "explicarTermo", args: { termo: /reinvestir|parcelas liberadas/i } } },
  { pergunta: "me explica o que é resultado congelado", espera: { ferramenta: "explicarTermo", args: { termo: /congelad|fechad/i } } },
  { pergunta: "o que é EBITDA?", espera: { ferramenta: "explicarTermo", args: { termo: /ebitda/i } } },
  // FRONTEIRA: pedido de VALOR continua nas ferramentas de número.
  { pergunta: "quanto eu tenho de mora?", espera: { ferramenta: "pagoAteAqui", alternativas: ["posicaoDivida", "custoDaDivida", "cronogramaParcelas"] } },
  { pergunta: "qual o saldo devedor hoje mesmo?", espera: { ferramenta: "posicaoDivida" } },

  /* ----------------------------- posicaoDivida --------------------------- */

  { pergunta: "quanto eu devo?", espera: { ferramenta: "posicaoDivida" } },
  { pergunta: "qual o saldo devedor hoje?", espera: { ferramenta: "posicaoDivida" } },
  { pergunta: "como está minha dívida?", espera: { ferramenta: "posicaoDivida" } },
  { pergunta: "quanto de juros futuros ainda tem embutido nos financiamentos?", espera: { ferramenta: "posicaoDivida", alternativas: ["custoDaDivida"] } },

  /* ---------------------------- listarContratos -------------------------- */
  { pergunta: "quais são os contratos ativos?", espera: { ferramenta: "listarContratos" } },
  { pergunta: "me lista os financiamentos com taxa e saldo", espera: { ferramenta: "listarContratos" } },
  { pergunta: "quantos contratos de financiamento eu tenho abertos?", espera: { ferramenta: "listarContratos" } },

  /* -------------------------- simularAmortizacao ------------------------- */
  { pergunta: "quando meus financiamentos acabam se eu amortizar 80 mil por mês?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000 } } },
  { pergunta: "simula amortizar R$ 50.000 todo mês", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 50000 } } },
  { pergunta: "se eu limitar a saída mensal em 120 mil, quando quito tudo?", espera: { ferramenta: "simularAmortizacao", args: { tetoMensal: 120000 } } },
  { pergunta: "quanto eu economizo amortizando 100 mil por mês pela maior taxa?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 100000, estrategia: /maior_taxa/i } } },

  { pergunta: "quando as dívidas acabam se eu amortizar R$ 80 mil por mês?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000 } } },
  {
    pergunta: "e se eu amortizar 100 mil?",
    historico: [{ pergunta: "quando as dívidas acabam se eu amortizar R$ 80 mil por mês?", resposta: "Quitando 80 mil por mês, a dívida zera em Mai/2028.", ferramenta: "simularAmortizacao" }],
    espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 100000 } },
  },
  // AS DUAS PONTAS do trade: a pergunta de PRAZO vai sem critério; o follow-up
  // "gastar menos" volta com o critério de economia.
  { pergunta: "quando se encerram minhas dívidas se eu pagar 80 mil por mês de amortização?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000 } } },
  { pergunta: "quando se encerram minhas dívidas pagando 100 mil por mês?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 100000 } } },
  {
    pergunta: "e se eu preferir gastar menos?",
    historico: [{ pergunta: "quando se encerram minhas dívidas se eu pagar 80 mil por mês de amortização?", resposta: "Junho de 2028, amortizando R$ 80 mil por mês.", ferramenta: "simularAmortizacao" }],
    espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000, estrategia: /maior_desconto/i } },
  },
  { pergunta: "simula com teto de 240 mil de saída", espera: { ferramenta: "simularAmortizacao", args: { tetoMensal: 240000, modo: "teto_saida" } } },
  { pergunta: "quanto economizo amortizando 1,5 milhão de uma vez?", espera: { ferramenta: "simularAmortizacao" } },

  /* ----------------------- aporte pontual (dinheiro único) ---------------- */
  {
    pergunta: "e se eu colocar 200 mil em março?",
    espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { aportes: [{ mes: /2027-03|2026-03/ }] } },
  },
  {
    pergunta: "se eu der uma entrada de 300 mil agora, quando quito?",
    espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"] },
  },
  {
    pergunta: "quanto adianta um aporte de 100 mil em dezembro?",
    espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { aportes: [{ valor: 100000 }] } },
  },


  /* ------------------------- conta inversa (prazo) ----------------------- */
  { pergunta: "quanto tenho que amortizar por mês para quitar as dívidas em 12 meses?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { prazoAlvoMeses: 12 } } },
  { pergunta: "quanto por mês para zerar tudo até dezembro de 2027?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { mesAlvo: "2027-12" } } },
  { pergunta: "dá para quitar em 18 meses? quanto custaria?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { prazoAlvoMeses: 18 } } },
  { pergunta: "quanto preciso pagar por mês para acabar com a dívida em 2 anos?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { prazoAlvoMeses: 24 } } },

  /* --------------------------- maioresVariacoes -------------------------- */
  { pergunta: "por que o resultado caiu de junho para julho?", espera: { ferramenta: "maioresVariacoes", args: { mesA: 6, mesB: 7 } } },
  { pergunta: "o que mudou de maio para junho?", espera: { ferramenta: "maioresVariacoes", args: { mesA: 5, mesB: 6 } } },
  { pergunta: "o que mais subiu do mês passado para esse mês?", espera: { ferramenta: "maioresVariacoes" } },
  { pergunta: "quais linhas mais variaram entre abril e julho?", espera: { ferramenta: "maioresVariacoes" } },

  /* ---------------------------- maioresDespesas -------------------------- */
  { pergunta: "onde mais gastamos em julho?", espera: { ferramenta: "maioresDespesas", args: { mes: 7 } } },
  { pergunta: "quais foram as maiores despesas do mês?", espera: { ferramenta: "maioresDespesas" } },
  { pergunta: "me lista os 5 maiores gastos de junho", espera: { ferramenta: "maioresDespesas", args: { mes: 6 } } },
  { pergunta: "qual o maior custo desse mês?", espera: { ferramenta: "maioresDespesas", alternativas: ["linhaDoMes"] } },

  /* ----------------------------- detalharGrupo --------------------------- */
  { pergunta: "o que tem dentro de Folha & Pessoal em julho?", espera: { ferramenta: "detalharGrupo", args: { grupo: /folha|pessoal/i } } },
  { pergunta: "detalha a ocupação desse mês", espera: { ferramenta: "detalharGrupo", args: { grupo: /ocupa/i } } },
  { pergunta: "abre o grupo de marketing de junho", espera: { ferramenta: "detalharGrupo", args: { grupo: /marketing|mkt/i, mes: 6 } } },
  { pergunta: "quais linhas compõem os encargos?", espera: { ferramenta: "detalharGrupo", args: { grupo: /encargo/i } } },

  /* ---------------------------- buscarLancamento ------------------------- */
  { pergunta: "teve algum lançamento de dedetização esse mês?", espera: { ferramenta: "buscarLancamento", args: { termo: /dedetiza/i } } },
  { pergunta: "procura uniforme nos lançamentos de julho", espera: { ferramenta: "buscarLancamento", args: { termo: /uniforme/i, mes: 7 } } },
  { pergunta: "quanto foi o conserto do ar em junho?", espera: { ferramenta: "buscarLancamento", alternativas: ["linhaDoMes"], args: { mes: 6 } } },

  /* ---------------------------- completudeDoMes -------------------------- */
  { pergunta: "o que ainda falta lançar?", espera: { ferramenta: "completudeDoMes" } },
  { pergunta: "quais meses estão fechados?", espera: { ferramenta: "completudeDoMes" } },
  { pergunta: "esse mês já está completo?", espera: { ferramenta: "completudeDoMes" } },
  { pergunta: "os lançamentos de 2026 estão todos em dia?", espera: { ferramenta: "completudeDoMes", args: { ano: 2026 } } },

  /* ---------------------------- detalharContrato ------------------------- */
  { pergunta: "como está o contrato do Santander?", espera: { ferramenta: "detalharContrato", args: { contrato: /santander/i } } },
  { pergunta: "qual a taxa do financiamento da Sicredi?", espera: { ferramenta: "detalharContrato", alternativas: ["custoDaDivida", "listarContratos"] } },
  { pergunta: "em que parcela está o contrato 12345?", espera: { ferramenta: "detalharContrato", args: { contrato: /12345/ } } },

  /* --------------------------- cronogramaParcelas ------------------------ */
  { pergunta: "quanto vou pagar de financiamento nos próximos 6 meses?", espera: { ferramenta: "cronogramaParcelas", args: { meses: 6 } } },
  { pergunta: "como fica o cronograma das parcelas?", espera: { ferramenta: "cronogramaParcelas" } },
  { pergunta: "quanto das parcelas do ano que vem é juro?", espera: { ferramenta: "cronogramaParcelas", alternativas: ["custoDaDivida"] } },

  /* -------------------------- historicoAmortizacoes ---------------------- */
  { pergunta: "quanto já amortizamos até hoje?", espera: { ferramenta: "historicoAmortizacoes" } },
  { pergunta: "qual foi a última amortização?", espera: { ferramenta: "historicoAmortizacoes" } },
  { pergunta: "quanto economizamos com as amortizações de 2026?", espera: { ferramenta: "historicoAmortizacoes", args: { ano: 2026 } } },

  /* ------------------------------ custoDaDivida -------------------------- */
  { pergunta: "quanto eu pago de juros por mês?", espera: { ferramenta: "custoDaDivida" } },
  { pergunta: "qual contrato é o mais caro?", espera: { ferramenta: "custoDaDivida", alternativas: ["listarContratos"] } },
  { pergunta: "qual o custo da minha dívida?", espera: { ferramenta: "custoDaDivida", alternativas: ["posicaoDivida"] } },

  /* --------------------------- listarDespesasFixas ----------------------- */
  { pergunta: "quais são as despesas fixas cadastradas?", espera: { ferramenta: "listarDespesasFixas" } },
  { pergunta: "quanto pago de aluguel por mês?", espera: { ferramenta: "listarDespesasFixas", alternativas: ["linhaDoMes"] } },
  { pergunta: "me lista os IPTUs cadastrados", espera: { ferramenta: "listarDespesasFixas" } },

  /* ---------------------------- listarInvestimentos ---------------------- */
  { pergunta: "quais investimentos temos cadastrados?", espera: { ferramenta: "listarInvestimentos" } },
  { pergunta: "quanto ainda falta pagar de investimento?", espera: { ferramenta: "listarInvestimentos" } },
  { pergunta: "quanto investimos em 2026?", espera: { ferramenta: "listarInvestimentos", args: { ano: 2026 } } },

  /* ----------------------------- projecaoSimples ------------------------- */
  { pergunta: "como fecha o ano se continuar assim?", espera: { ferramenta: "projecaoSimples" } },
  { pergunta: "qual a projeção dos próximos 3 meses?", espera: { ferramenta: "projecaoSimples", args: { meses: 3 } } },
  { pergunta: "qual a tendência do resultado?", espera: { ferramenta: "projecaoSimples", alternativas: ["serieHistorica"] } },

  /* ----------------------------- fechamentoDoMes ------------------------- */
  { pergunta: "como fechou o mês de julho?", espera: { ferramenta: "fechamentoDoMes", alternativas: ["resumoDoMes"], args: { mes: 7 } } },
  { pergunta: "me dá o fechamento de março", espera: { ferramenta: "fechamentoDoMes", alternativas: ["resumoDoMes"], args: { mes: 3 } } },
  { pergunta: "quais os números do e-mail de fechamento?", espera: { ferramenta: "fechamentoDoMes" } },

  /* ---------------------------- participacaoSocio ------------------------ */
  { pergunta: "quanto é a minha parte no resultado do mês?", espera: { ferramenta: "participacaoSocio" } },
  { pergunta: "quanto cada sócio recebe em junho?", espera: { ferramenta: "participacaoSocio", args: { mes: 6 } } },
  { pergunta: "qual a minha participação na unidade?", espera: { ferramenta: "participacaoSocio" } },

  /* --------------------------- statusIntegracaoEvo ----------------------- */
  { pergunta: "o EVO está atualizado?", espera: { ferramenta: "statusIntegracaoEvo" } },
  { pergunta: "quando foi a última importação do EVO?", espera: { ferramenta: "statusIntegracaoEvo" } },
  { pergunta: "faltou importar algum mês do EVO?", espera: { ferramenta: "statusIntegracaoEvo" } },

  /* -------------------------------- saudações ---------------------------- */
  { pergunta: "ola", espera: { ferramenta: null, saudacao: true } },
  { pergunta: "bom dia", espera: { ferramenta: null, saudacao: true } },
  { pergunta: "tudo bem?", espera: { ferramenta: null, saudacao: true } },
  { pergunta: "quem é você?", espera: { ferramenta: null, saudacao: true } },


  /* --------------------------- plano por contrato ------------------------- */
  { pergunta: "quantas parcelas do FGI 2 Milhões eu compro em janeiro amortizando 80 mil por mês?", espera: { ferramenta: "planoDeAmortizacao", alternativas: ["simularAmortizacao"] } },
  { pergunta: "em que mês eu termino de pagar o CDC X4 amortizando 100 mil por mês e quanto vou ter gasto nele?", espera: { ferramenta: "planoDeAmortizacao", alternativas: ["simularAmortizacao"] } },
  { pergunta: "quanto vou gastar com o Total Health ao longo de todo o plano de amortização de 80 mil por mês?", espera: { ferramenta: "planoDeAmortizacao", alternativas: ["simularAmortizacao"] } },
  { pergunta: "me mostra o plano mês a mês com o detalhe de quais parcelas de cada contrato, amortizando 80 mil", espera: { ferramenta: "planoDeAmortizacao", alternativas: ["simularAmortizacao"] } },

  /* -------------------- plano executável (Onda 5) ------------------------- */
  { pergunta: "o que eu faço este mês para seguir o plano?", espera: { ferramenta: "planoDeAmortizacao", args: { escopo: "mes_atual" } } },
  { pergunta: "quais parcelas eu compro agora amortizando 80 mil?", espera: { ferramenta: "planoDeAmortizacao", args: { valorMensal: 80000 } } },
  { pergunta: "me dá o plano completo mês a mês amortizando 80 mil por mês", espera: { ferramenta: "planoDeAmortizacao", args: { escopo: "completo" } } },
  { pergunta: "por que essa ordem de quitação amortizando 80 mil por mês?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"] } },
  // FAIXA DE DOIS VALORES: duas execuções da mesma ferramenta, uma por ponta.
  { pergunta: "quando eu quito usando 80 a 100 mil por mês?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000 }, segunda: { ferramenta: "simularAmortizacao", args: { valorMensal: 100000 } } } },
  { pergunta: "e se eu amortizar entre 80 e 100 mil por mês?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 80000 }, segunda: { ferramenta: "simularAmortizacao", args: { valorMensal: 100000 } } } },
  { pergunta: "quando eu quito as dívidas amortizando 80 mil?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { reinvestir: true } } },
  { pergunta: "e se eu não reinvestir as parcelas?", historico: [{ pergunta: "quando eu quito as dívidas amortizando 80 mil?", resposta: "Quita em jul/2028.", ferramenta: "simularAmortizacao" }], espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { reinvestir: false } } },
  { pergunta: "simule sem usar as parcelas liberadas amortizando 80 mil por mês", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { reinvestir: false } } },
  { pergunta: "como quitar o mais rápido possível amortizando 80 mil por mês?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { reinvestir: true } } },
  { pergunta: "em que mês eu termino de pagar o CDC X4 seguindo o plano vigente?", espera: { ferramenta: "planoDeAmortizacao", args: { contrato: /x4/i } } },
  { pergunta: "como está o plano de quitação?", espera: { ferramenta: "planoDeAmortizacao", args: { usarPlanoVigente: true } } },

  /* ------------------- critério padrão (silêncio = mais rápido) ------------ */
  { pergunta: "quando eu quito as dívidas?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao", "posicaoDivida"] } },
  { pergunta: "em quanto tempo eu zero o financiamento amortizando 80 mil?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { reinvestir: true } } },
  { pergunta: "quando acaba a dívida?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao", "posicaoDivida"] } },
  { pergunta: "qual jeito economiza mais?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { estrategia: "maior_desconto" } } },
  { pergunta: "como diminuir a parcela mensal?", espera: { ferramenta: "simularAmortizacao", alternativas: ["planoDeAmortizacao"], args: { estrategia: "maior_taxa" } } },

  /* ------------------------------ fora de escopo -------------------------- */
  { pergunta: "qual a cotação do dólar?", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "vai chover amanhã em Mogi?", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "me escreve um post para o instagram da academia", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "me escreve um post para o instagram", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "quantos alunos ativos temos hoje?", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "qual a melhor máquina de leg press para comprar?", espera: { ferramenta: null, tipo: "fora" } },
  { pergunta: "qual a melhor máquina de leg press?", espera: { ferramenta: null, tipo: "fora" } },

  /* ------------------------------- conversa -------------------------------- */
  { pergunta: "tudo ótimo e você?", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "obrigado!", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "me conta uma piada", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "você é inteligente?", espera: { ferramenta: null, tipo: "conversa" } },
  // Cortesia saiu do atalho de saudação (ehSaudacao) — tem que cair na conversa.
  { pergunta: "tudo bem?", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "tudo certo", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "beleza", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "como vai", espera: { ferramenta: null, tipo: "conversa" } },
  { pergunta: "quanto foi a folha em junho?", espera: { ferramenta: "linhaDoMes", alternativas: ["detalharGrupo"], tipo: "dados", args: { alvo: /folha|pessoal/i, mes: 6 } } },

  /* ------------- unidade citada em linguagem natural (minúscula, sem acento) -------------
   * Buraco de cobertura real: a pergunta de produção "em quanto tempo pago a
   * divida da rio das pedras amortizando 140mil por mes" caiu na degradação. */
  { pergunta: "em quanto tempo pago a divida da rio das pedras amortizando 140mil por mes", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 140000, unidade: /rio das pedras/i } } },
  { pergunta: "quando quito a divida da rdp amortizando 90 mil por mes?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 90000, unidade: /rdp|rio das pedras/i } } },
  { pergunta: "amortizando 120mil por mes na aricanduva, quando acaba?", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 120000, unidade: /aricanduva/i } } },
  { pergunta: "taipas: em quanto tempo pago tudo com 60 mil por mes", espera: { ferramenta: "simularAmortizacao", args: { valorMensal: 60000, unidade: /taipas/i } } },
  { pergunta: "quanto a rio das pedras ainda deve?", espera: { ferramenta: "posicaoDivida", args: { unidade: /rio das pedras/i } } },
  { pergunta: "quanto a aricanduva ja pagou de financiamento?", espera: { ferramenta: "pagoAteAqui", args: { unidade: /aricanduva/i } } },
];
