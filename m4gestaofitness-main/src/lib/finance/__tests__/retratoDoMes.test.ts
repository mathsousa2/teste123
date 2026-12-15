import { describe, expect, it } from "vitest";
import { retratoDoMes, type LinhaDoMes } from "../retratoDoMes";

const l = (p: Partial<LinhaDoMes> & { valor: number; balde: LinhaDoMes["balde"] }): LinhaDoMes => ({
  valor: p.valor, balde: p.balde, entrou: p.entrou ?? false,
  agregador: p.agregador, juros: p.juros,
});
const cent = (n: number) => Math.round(n * 100) / 100;

// ════════════════════════════════════════════════════════════════════════
// 🔴 A TROCA DE BOLSO NÃO É DINHEIRO ENTRANDO NEM SAINDO.
//
// Medido em agosto/2026, Rio das Pedras: o CONTAMAX são 21 linhas —
// R$ 233.732,26 de ida e R$ 216.267,92 de volta — e o líquido delas é
// EXATAMENTE o simétrico do líquido de todo o resto. Por isso o extrato
// inteiro fecha em 0,00: a varredura absorve o que sobra.
// ════════════════════════════════════════════════════════════════════════
describe("o corredor da conta corrente", () => {
  it("o bolso fica fora do entrou e do saiu", () => {
    const r = retratoDoMes([
      l({ valor: 1000, balde: "operacao", entrou: true }),
      l({ valor: 400, balde: "operacao" }),
      l({ valor: 50_000, balde: "bolso", entrou: true }),
      l({ valor: 50_600, balde: "bolso" }),
    ]);
    expect(r.entrouTudo).toBe(1000);
    expect(r.saiuTudo).toBe(400);
    // Ele aparece só como GIRO, que é ida + volta, não líquido.
    expect(r.girou).toBe(100_600);
  });

  it("e não entra na variação do caixa", () => {
    const semBolso = retratoDoMes([l({ valor: 900, balde: "operacao", entrou: true })]);
    const comBolso = retratoDoMes([
      l({ valor: 900, balde: "operacao", entrou: true }),
      l({ valor: 80_000, balde: "bolso" }),
      l({ valor: 12_000, balde: "bolso", entrou: true }),
    ]);
    expect(comBolso.caixa).toBe(semBolso.caixa);
  });

  // ⭐ O número que a máquina reproduz sem precisar do saldo lido, e que bate
  //    com a diferença de dois saldos anotados à mão por duas pessoas.
  it("agosto/2026 fecha em −R$ 17.464,34, com o CONTAMAX fora", () => {
    const r = retratoDoMes([
      l({ valor: 537_241.02, balde: "operacao", entrou: true }),
      l({ valor: 554_705.36, balde: "operacao" }),
      l({ valor: 233_732.26, balde: "bolso", entrou: true }),
      l({ valor: 216_267.92, balde: "bolso" }),
    ]);
    expect(cent(r.caixa)).toBe(-17_464.34);
    // 🔴 E o simétrico: é por isso que o mês inteiro soma zero.
    expect(cent(r.bolso.entrou - r.bolso.saiu)).toBe(17_464.34);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 PARCELA TEM DUAS PARTES E SÓ UMA É DESPESA — correção do Gustavo.
//    Sem separar, agosto parecia render R$ 220.653,60.
// ════════════════════════════════════════════════════════════════════════
describe("juros e amortização", () => {
  const mes = [
    l({ valor: 300_000, balde: "operacao", entrou: true }),
    l({ valor: 100_000, balde: "operacao" }),
    l({ valor: 159_213.58, balde: "financiamento", juros: 72_650.19 }),
  ];

  it("o resultado desconta só os JUROS, não a parcela inteira", () => {
    const r = retratoDoMes(mes);
    expect(cent(r.rendeu)).toBe(cent(200_000 - 72_650.19));
    // ⚠️ O que ele NÃO é: a operação menos a parcela cheia.
    expect(cent(r.rendeu)).not.toBe(cent(200_000 - 159_213.58));
  });

  it("a amortização sai por SUBTRAÇÃO, não do cronograma", () => {
    const r = retratoDoMes(mes);
    expect(cent(r.amortizacao)).toBe(cent(159_213.58 - 72_650.19));
    expect(cent(r.parcelaCheia)).toBe(159_213.58);
    // A soma das duas partes é sempre a parcela que saiu do banco.
    expect(cent(r.juros + r.amortizacao)).toBe(cent(r.parcelaCheia));
  });

  // ⚠️ Linha que o banco rotulou como financiamento e o cronograma não explica:
  //    entra sem juro CONHECIDO, que é diferente de juro zero — e a amortização
  //    absorve tudo, o que é o comportamento seguro (não infla o resultado).
  it("parcela sem juro conhecido não vira juro zero no resultado", () => {
    const r = retratoDoMes([
      l({ valor: 100_000, balde: "operacao", entrou: true }),
      l({ valor: 10_000, balde: "financiamento" }),
    ]);
    expect(r.juros).toBe(0);
    expect(cent(r.amortizacao)).toBe(10_000);
    expect(cent(r.rendeu)).toBe(100_000);
  });

  it("«sobra depois do banco» tira a parcela INTEIRA — é caixa, não resultado", () => {
    const r = retratoDoMes(mes);
    expect(cent(r.sobraDepoisDoBanco)).toBe(cent(200_000 - 159_213.58));
    // E a relação entre os dois números, que a tela precisa explicar:
    expect(cent(r.sobraDepoisDoBanco)).toBe(cent(r.rendeu - r.amortizacao));
  });
});

describe("o dinheiro entre as empresas", () => {
  // ⚠️ Não é despesa nem receita: não mexe no resultado, mexe no caixa.
  it("o grupo sai do resultado mas fica no caixa", () => {
    const r = retratoDoMes([
      l({ valor: 100_000, balde: "operacao", entrou: true }),
      l({ valor: 30_000, balde: "grupo" }),
    ]);
    expect(cent(r.rendeu)).toBe(100_000);
    expect(cent(r.caixa)).toBe(70_000);
    expect(cent(r.grupoLiq)).toBe(-30_000);
  });

  it("e conta no «saiu de verdade» — o rótulo cobre o todo", () => {
    const r = retratoDoMes([
      l({ valor: 10_000, balde: "operacao" }),
      l({ valor: 30_000, balde: "grupo" }),
      l({ valor: 5_000, balde: "financiamento", juros: 1_000 }),
    ]);
    expect(cent(r.saiuTudo)).toBe(45_000);
    // 🔴 O defeito que este número conserta: `saiuTudo` já foi só a operação.
    expect(cent(r.saiuTudo)).not.toBe(cent(r.operacao.saiu));
  });
});

describe("o agregador é contagem paralela, não balde", () => {
  // ⭐ Ele É operação; a contagem existe só para responder «e sem eles?».
  it("o agregador soma na operação E aparece separado", () => {
    const r = retratoDoMes([
      l({ valor: 250_000, balde: "operacao", entrou: true, agregador: true }),
      l({ valor: 50_000, balde: "operacao", entrou: true }),
    ]);
    expect(cent(r.operacao.entrou)).toBe(300_000);
    expect(cent(r.agregador)).toBe(250_000);
    // A ponte continua fechando: tirar o agregador NÃO tira dinheiro do lugar.
    expect(cent(r.entrouTudo)).toBe(300_000);
  });
});

describe("a identidade que faz a ponte fechar", () => {
  it("entrouTudo − saiuTudo é sempre a variação do caixa", () => {
    const r = retratoDoMes([
      l({ valor: 90_000, balde: "operacao", entrou: true }),
      l({ valor: 12_345.67, balde: "operacao" }),
      l({ valor: 8_000, balde: "grupo", entrou: true }),
      l({ valor: 30_000, balde: "grupo" }),
      l({ valor: 20_189.48, balde: "financiamento", juros: 9_000 }),
      l({ valor: 400_000, balde: "bolso" }),
      l({ valor: 380_000, balde: "bolso", entrou: true }),
    ]);
    expect(cent(r.entrouTudo - r.saiuTudo)).toBe(cent(r.caixa));
  });

  it("mês sem linha nenhuma é tudo zero, não NaN", () => {
    const r = retratoDoMes([]);
    for (const n of [r.caixa, r.rendeu, r.juros, r.amortizacao, r.girou, r.entrouTudo, r.saiuTudo]) {
      expect(n).toBe(0);
    }
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O ERRO DE SINAL, que o teste pegou na primeira execução.
//
// A fórmula herdada do andaime era `liq(financiamento) + juros`, e `liq` é
// NEGATIVO para saída: em agosto devolvia −R$ 86.563,39. O andaime chegou a
// pintar esse número de VERDE, como se dinheiro tivesse entrado.
// ════════════════════════════════════════════════════════════════════════
describe("a amortização é grandeza positiva", () => {
  it("nunca sai negativa num mês que só pagou parcela", () => {
    const r = retratoDoMes([
      l({ valor: 200_000, balde: "operacao", entrou: true }),
      l({ valor: 159_213.58, balde: "financiamento", juros: 72_650.19 }),
    ]);
    expect(r.amortizacao).toBeGreaterThan(0);
    expect(cent(r.amortizacao)).toBe(86_563.39);
  });

  it("e as duas partes continuam somando a parcela que saiu", () => {
    const r = retratoDoMes([l({ valor: 20_189.48, balde: "financiamento", juros: 9_123.45 })]);
    expect(cent(r.juros + r.amortizacao)).toBe(cent(r.parcelaCheia));
  });
});

// ════════════════════════════════════════════════════════════════════════
// ⭐⭐ A PROPRIEDADE QUE SUSTENTA AS DUAS TELAS.
//
// `caixa` é o líquido de TUDO que não é bolso, então trocar uma linha de
// `operacao` para `grupo` ou `financiamento` NÃO o move. Só a decomposição
// (rendeu, sobra, juros) depende do balde.
//
// 🔴 Consequência prática, e ela é grande: o número do topo — «o dinheiro em
// caixa caiu R$ 17.464,34» — é imune a erro de classificação do motor. O que
// o motor errar aparece na explicação, nunca no total. É o que permite mostrar
// o total com confiança enquanto o reconhecimento ainda tem duas fontes de oito.
// ════════════════════════════════════════════════════════════════════════
describe("o total não depende de o motor acertar o balde", () => {
  const linhas = (b1: LinhaDoMes["balde"], b2: LinhaDoMes["balde"]): LinhaDoMes[] => [
    l({ valor: 537_241.02, balde: "operacao", entrou: true }),
    l({ valor: 400_000, balde: b1 }),
    l({ valor: 154_705.36, balde: b2 }),
    l({ valor: 233_732.26, balde: "bolso", entrou: true }),
    l({ valor: 216_267.92, balde: "bolso" }),
  ];

  it("a mesma saída em baldes diferentes dá o MESMO caixa", () => {
    const a = retratoDoMes(linhas("operacao", "operacao"));
    const b = retratoDoMes(linhas("grupo", "financiamento"));
    const c = retratoDoMes(linhas("financiamento", "grupo"));
    expect(cent(a.caixa)).toBe(-17_464.34);
    expect(cent(b.caixa)).toBe(cent(a.caixa));
    expect(cent(c.caixa)).toBe(cent(a.caixa));
  });

  it("mas a EXPLICAÇÃO muda — e é aí que o erro do motor aparece", () => {
    const a = retratoDoMes(linhas("operacao", "operacao"));
    const b = retratoDoMes(linhas("grupo", "financiamento"));
    expect(cent(a.rendeu)).not.toBe(cent(b.rendeu));
  });

  // ⚠️ O bolso é a ÚNICA coisa que move o total, porque ele fica fora dele.
  //    Classificar uma varredura como operação inventa entrada e saída.
  it("errar o BOLSO, sim, move o total", () => {
    const certo = retratoDoMes(linhas("operacao", "operacao"));
    const errado = retratoDoMes([
      l({ valor: 537_241.02, balde: "operacao", entrou: true }),
      l({ valor: 400_000, balde: "operacao" }),
      l({ valor: 154_705.36, balde: "operacao" }),
      l({ valor: 233_732.26, balde: "operacao", entrou: true }),
      l({ valor: 216_267.92, balde: "operacao" }),
    ]);
    expect(cent(errado.caixa)).not.toBe(cent(certo.caixa));
    expect(cent(errado.caixa)).toBe(0);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 OS QUATRO FUROS QUE OS CÉTICOS ACHARAM EM 09/09/2026, congelados.
//    Todos foram medidos ou sondados com a função de verdade, não supostos.
// ════════════════════════════════════════════════════════════════════════
describe("o que os céticos derrubaram", () => {
  // Um estorno de parcela somava os juros DE NOVO: um débito e um crédito de
  // R$ 20.189,48, ambos com juros 8.079,03, davam R$ 16.158,06 de juros sobre
  // uma parcela de R$ 20.189,48 — 80% dela virava despesa.
  it("crédito no balde financiamento NÃO soma juros", () => {
    const r = retratoDoMes([
      l({ valor: 20_189.48, balde: "financiamento", juros: 8_079.03 }),
      l({ valor: 20_189.48, balde: "financiamento", entrou: true, juros: 8_079.03 }),
    ]);
    expect(cent(r.juros)).toBe(8_079.03);
  });

  // A amortização saía NEGATIVA quando o cronograma dizia mais juros do que o
  // banco cobrou. É o mesmo defeito de sinal, por outra porta.
  it("amortização tem piso em zero, e a bandeira sobe", () => {
    const r = retratoDoMes([l({ valor: 5_000, balde: "financiamento", juros: 8_079.03 })]);
    expect(r.amortizacao).toBe(0);
    expect(r.jurosNaoCabem).toBe(true);
  });

  it("e a bandeira fica baixa no caso normal", () => {
    const r = retratoDoMes([l({ valor: 159_213.58, balde: "financiamento", juros: 72_650.19 })]);
    expect(r.jurosNaoCabem).toBe(false);
  });

  // Empréstimo TOMADO fazia a sobra saltar pelo valor cheio: um desembolso de
  // R$ 500.000 levava a sobra de R$ 40.786,42 para R$ 540.786,42.
  it("entrada de financiamento é exposta, não escondida", () => {
    const r = retratoDoMes([
      l({ valor: 200_000, balde: "operacao", entrou: true }),
      l({ valor: 159_213.58, balde: "financiamento", juros: 72_650.19 }),
      l({ valor: 500_000, balde: "financiamento", entrou: true }),
    ]);
    expect(cent(r.financiamentoEntrou)).toBe(500_000);
    // ⚠️ A relação `sobra === rendeu − amortizacao` SÓ vale sem entrada.
    expect(cent(r.sobraDepoisDoBanco)).not.toBe(cent(r.rendeu - r.amortizacao));
    expect(cent(r.sobraDepoisDoBanco - (r.rendeu - r.amortizacao))).toBe(500_000);
  });

  // 🔴 E o que o número «sobrou» NÃO é: caixa. Ele não inclui o grupo.
  //    Medido em 13 meses: sobra > caixa SEMPRE; em julho/2026 a sobra daria
  //    +R$ 17.811,41 num mês em que a conta perdeu R$ 34.994,10.
  it("«sobrou» exclui o grupo — e por isso não é caixa", () => {
    const r = retratoDoMes([
      l({ valor: 100_000, balde: "operacao", entrou: true }),
      l({ valor: 130_000, balde: "grupo" }),
    ]);
    expect(cent(r.sobraDepoisDoBanco)).toBe(100_000);
    expect(cent(r.caixa)).toBe(-30_000);
    // Os dois têm SINAIS OPOSTOS aqui. A tela precisa mostrar os dois.
    expect(Math.sign(r.sobraDepoisDoBanco)).not.toBe(Math.sign(r.caixa));
  });
});
