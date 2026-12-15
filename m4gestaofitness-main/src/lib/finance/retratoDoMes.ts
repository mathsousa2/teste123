/**
 * A ARITMÉTICA DO MÊS — e só ela.
 *
 * 🔴 ESTE MÓDULO NÃO CLASSIFICA NADA, e essa é a decisão que o faz existir.
 *
 * O andaime `tela-teste-lancar.tsx` fazia as duas coisas na mesma função:
 * decidia em que balde cada linha cai (por substring de nome, por «3 iguais no
 * mesmo dia») E somava os baldes. Auditado em 09/09/2026, o veredito foi que a
 * classificação de lá é heurística inventada saindo com cara de certeza —
 * enquanto `reconhecimento/ordem.ts` já formaliza a mesma cadeia, com fontes,
 * prova × pista e os pares cuja inversão custou R$ 154.820,40.
 *
 * ⭐ Então aqui entram linhas JÁ COM BALDE, e sai a conta. Quem põe o balde é o
 * motor. Separado assim, os dois viram testáveis: o motor responde «o que é
 * esta linha» e este módulo responde «quanto isso dá».
 *
 * ⚠️ E cada número daqui já esteve errado uma vez — está registrado em cada um.
 */

/** Os quatro baldes. O agregador NÃO é balde: ver `agregador` no resultado. */
export type Balde =
  /** O dia a dia: aluguel, folha, fornecedor, receita de aluno e de agregador. */
  | "operacao"
  /** Dinheiro entre as empresas do grupo. Não é despesa nem receita. */
  | "grupo"
  /** Parcela de financiamento — a que tem juros dentro. */
  | "financiamento"
  /**
   * 🔴 A TROCA DE BOLSO: o CONTAMAX varre a conta corrente para a aplicação e
   * devolve. Não é entrada nem saída de dinheiro — é o mesmo dinheiro mudando
   * de lugar. Medido em agosto/2026: 21 linhas, R$ 233.732,26 de ida e
   * R$ 216.267,92 de volta, e o líquido delas é EXATAMENTE o simétrico do
   * líquido de todo o resto. Por isso o extrato inteiro fecha em zero: a
   * varredura absorve o que sobra.
   */
  | "bolso";

export interface LinhaDoMes {
  /** Sempre positivo. A direção está em `entrou`. */
  valor: number;
  entrou: boolean;
  balde: Balde;
  /**
   * ⭐ CONTAGEM PARALELA, não balde. O agregador (Wellhub, TotalPass) É
   * operação, e a ponte tem de continuar fechando. Isto existe só para a tela
   * poder responder «e sem eles?» sem tirar o dinheiro do lugar certo.
   */
  agregador?: boolean;
  /**
   * Os juros DESTA parcela, quando o cronograma alcança. `undefined` na linha
   * que o banco rotulou como financiamento e o cronograma não explica — e aí
   * ela entra na conta sem juro conhecido, que é diferente de juro zero.
   */
  juros?: number;
}

export interface LadosDoBalde { entrou: number; saiu: number }

export interface RetratoDoMes {
  operacao: LadosDoBalde;
  grupo: LadosDoBalde;
  financiamento: LadosDoBalde;
  bolso: LadosDoBalde;

  /** Tudo que entrou, menos a troca de bolso. */
  entrouTudo: number;
  /**
   * 🔴 Tudo que saiu, menos a troca de bolso — e o rótulo importa.
   *
   * A tela já disse «saiu R$ 263.569,94» quando tinham saído R$ 554.705,36:
   * aquele número era só a despesa da OPERAÇÃO, e deixava de fora o
   * financiamento inteiro e o dinheiro que foi para as outras empresas.
   * Rótulo que promete o todo e entrega um terço foi o defeito mais repetido
   * desta tela.
   */
  saiuTudo: number;

  /** A parcela inteira que saiu do banco, juros e amortização juntos. */
  parcelaCheia: number;
  /** A parte da parcela que é DESPESA. */
  juros: number;
  /**
   * A parte que abate dívida.
   *
   * 🔴 E ELA JÁ SAIU NEGATIVA. A fórmula herdada do andaime era
   * `liq(financiamento) + juros`, e `liq` é NEGATIVO para saída: em agosto
   * devolvia −R$ 86.563,39. O andaime chegou a pintar esse número de VERDE,
   * como se dinheiro tivesse entrado. O teste pegou na primeira execução.
   *
   * ⭐ A definição certa é a que a frase abaixo sempre disse: o que saiu do
   * banco MENOS os juros. Grandeza positiva, como todo valor de saída aqui.
   *
   * ⚠️ SAI POR SUBTRAÇÃO (o que saiu do banco menos os juros), e não do
   * cronograma. É de propósito: o cronograma é projeção e já divergiu do
   * extrato em quatro centavos numa parcela. Assim a ponte fecha sempre e o
   * arredondamento cai onde deve cair.
   */
  amortizacao: number;

  /**
   * 🔴 O RESULTADO. Operação menos os JUROS — não menos a parcela inteira.
   *
   * A tela tratava a parcela toda como se estivesse fora do resultado, e isso
   * está errado: parcela tem duas partes e só uma é despesa. Medido em agosto:
   * dos R$ 159.213,58 pagos, R$ 72.650,19 são juros (45,6%). Sem separar, o
   * mês parecia render R$ 220.653,60 quando rendeu bem menos.
   */
  rendeu: number;

  /**
   * ⭐ «Quanto sobra depois de pagar o banco inteiro?» — provavelmente o número
   * mais acionável da tela: é ele que responde «posso investir? posso tirar?».
   *
   * ⚠️ NÃO é resultado: amortização não é despesa — pagar o principal troca
   * dinheiro por menos dívida e o patrimônio não muda. Por isso ela entra aqui
   * e não no `rendeu`.
   *
   * 🔴 E TAMBÉM NÃO É CAIXA, ao contrário do que este comentário dizia até
   * 09/09/2026. Ele **não inclui o balde `grupo`**: o dinheiro que circula
   * entre as empresas fica de fora. Medido em 13 meses de Rio das Pedras, a
   * sobra somou R$ 425.800,82 contra R$ 98.922,08 de caixa — 4,3×. Em
   * julho/2026 ela daria **+R$ 17.811,41** num mês em que a conta PERDEU
   * R$ 34.994,10: sinal trocado.
   *
   * ⭐ O que ele é, dito inteiro: **operação e financiamento, ANTES do dinheiro
   * entre as empresas**. É o número que o Gustavo pediu com esse recorte, e a
   * tela mostra o `caixa` logo abaixo, com os dois nomeados. Rótulo que
   * promete mais do que cobre foi o defeito mais repetido desta tela — e
   * chamar isto de «caixa» era exatamente ele, na documentação.
   */
  sobraDepoisDoBanco: number;

  /**
   * 🔴 A VARIAÇÃO DO CAIXA, e o número que prova o extrato.
   *
   * É a soma dos três baldes que movem dinheiro de verdade — tudo menos a troca
   * de bolso. Medido em agosto/2026 em Rio das Pedras: **−R$ 17.464,34**.
   *
   * 🔴 E AQUI EU ESCREVI UMA COISA FALSA, corrigida em 09/09/2026 depois de um
   * cético medir. O comentário dizia que este número «saiu, por caminho
   * independente, da diferença entre dois saldos anotados à mão (R$ 125.159,26
   * e R$ 107.694,92)». **R$ 107.694,92 não foi anotado por ninguém: é
   * 125.159,26 − 17.464,34, o próprio resultado.** Citei o réu como testemunha.
   *
   * ⭐ Os saldos REALMENTE anotados são R$ 125.159,26 (01/08) e R$ 107.702,98
   * (01/09), e a diferença deles é **R$ 17.456,28**. Sobram **R$ 8,06** — que o
   * andaime sempre registrou como não explicados, e eu apaguei do comentário
   * sem perceber.
   *
   * ⚠️ E O QUE SÃO OS R$ 8,06, medido: o extrato NÃO TEM linha de rendimento.
   * Em 11.985 lançamentos os únicos históricos do CONTAMAX são APLICACAO,
   * RESGATE AUTOMATICO e dois cancelamentos — nenhum RENDIMENTO. Então
   * Δ(disponível+aplicado) = caixa + rendimento capitalizado, e a sobra é o
   * rendimento da aplicação, que nunca vira linha. Ele NÃO é limitado: escala
   * com o que fica aplicado.
   *
   * 🔴 CONSEQUÊNCIA: este número não é «a variação do dinheiro». É a variação
   * que o EXTRATO explica. A diferença para a verdade é o rendimento, e só a
   * leitura de saldo mostra — mais uma razão para as pontas importarem.
   */
  caixa: number;

  /** Só a operação, sem tocar em financiamento nem em grupo. */
  operacional: number;
  /** Quanto o CONTAMAX girou (ida + volta). Não é dinheiro que entrou ou saiu. */
  girou: number;
  /** Líquido dos agregadores, para a pergunta «e sem eles?». */
  agregador: number;
  grupoLiq: number;
  financiamentoLiq: number;

  /**
   * 🔴 OS JUROS NÃO CABEM NO QUE SAIU — e isto é «não sei», não zero.
   *
   * `amortizacao` tem piso em zero desde 09/09/2026, senão ela sai NEGATIVA
   * quando o cronograma diz mais juros do que o banco cobrou. Sondado:
   * parcela de R$ 5.000 com juros de R$ 8.079,03 → −R$ 3.079,03. É o mesmo
   * defeito de sinal que este arquivo já corrigiu uma vez, entrando por
   * outra porta.
   *
   * ⚠️ O piso conserta o sinal e ESCONDE a causa — por isso a bandeira. O
   * cronograma tem 12 parcelas 100% juros (FGI 2 Milhões nov/25–abr/26, FGI
   * 600K mar–ago/25) e o casamento aceita até R$ 1,00 A MENOS que a parcela:
   * um débito R$ 0,40 abaixo de uma delas já produz o caso. O que segura
   * hoje é o banco pagar ao centavo, não uma regra deste módulo.
   */
  jurosNaoCabem: boolean;

  /**
   * ⚠️ ENTROU dinheiro no balde financiamento — empréstimo tomado, ou
   * estorno. Quando isto é maior que zero, `sobraDepoisDoBanco` INFLA pelo
   * valor cheio: sondado, um desembolso de R$ 500.000 fez a sobra saltar de
   * R$ 40.786,42 para R$ 540.786,42. Empréstimo tomado virava «sobrou».
   * A tela precisa dizer, não esconder.
   */
  financiamentoEntrou: number;
}

const vazio = (): LadosDoBalde => ({ entrou: 0, saiu: 0 });
const liq = (b: LadosDoBalde): number => b.entrou - b.saiu;

export function retratoDoMes(linhas: readonly LinhaDoMes[]): RetratoDoMes {
  const acc: Record<Balde, LadosDoBalde> = {
    operacao: vazio(), grupo: vazio(), financiamento: vazio(), bolso: vazio(),
  };
  let juros = 0;
  let agregador = 0;

  for (const l of linhas) {
    acc[l.balde][l.entrou ? "entrou" : "saiu"] += l.valor;
    // 🔴 SÓ DE SAÍDA. A linha somava juros de qualquer linha do balde,
    //    inclusive CRÉDITO — e um estorno de parcela então somava os juros
    //    de novo. Sondado: um débito e um crédito de R$ 20.189,48, ambos com
    //    juros de R$ 8.079,03, davam R$ 16.158,06 de juros sobre uma parcela
    //    de R$ 20.189,48. Oitenta por cento da parcela virava despesa, e
    //    `juros + amortizacao === parcelaCheia` continuava fechando.
    if (l.balde === "financiamento" && !l.entrou) juros += l.juros ?? 0;
    if (l.agregador) agregador += l.entrou ? l.valor : -l.valor;
  }

  const operacional = liq(acc.operacao);
  const financiamentoLiq = liq(acc.financiamento);

  return {
    ...acc,
    entrouTudo: acc.operacao.entrou + acc.grupo.entrou + acc.financiamento.entrou,
    saiuTudo: acc.operacao.saiu + acc.grupo.saiu + acc.financiamento.saiu,
    parcelaCheia: acc.financiamento.saiu,
    juros,
    amortizacao: Math.max(0, acc.financiamento.saiu - juros),
    rendeu: operacional - juros,
    sobraDepoisDoBanco: operacional + financiamentoLiq,
    caixa: operacional + liq(acc.grupo) + financiamentoLiq,
    operacional,
    girou: acc.bolso.entrou + acc.bolso.saiu,
    agregador,
    grupoLiq: liq(acc.grupo),
    financiamentoLiq,
    jurosNaoCabem: juros > acc.financiamento.saiu,
    financiamentoEntrou: acc.financiamento.entrou,
  };
}
