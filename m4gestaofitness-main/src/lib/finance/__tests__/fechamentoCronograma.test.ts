import { describe, it, expect } from "vitest";
import {
  contratosComCronogramaAtrasado,
  mensagemCronogramaAtrasado,
  juntarAvisos,
  ultimoDiaDoMes,
  ehAvisoDeFechamento,
  FRASES_DO_FORCE,
  semFrasesAutomaticas,
  type ContratoParaFechamento,
} from "../fechamentoCronograma";

const base: ContratoParaFechamento = {
  id: "c1", label: "CDC Movement", nro_contrato: "00330001860000037520", status: "ativo",
};
// Julho/2026 = mês 6.
const ANO = 2026, MES = 6;

const MSG_AMORT = "Houve amortização extraordinária em CDC Movement neste mês...";

describe("cronograma atrasado no fechamento", () => {
  // Fechamento de julho/2026. `hoje` é a data do fechamento (São Paulo).
  const parc = (fid: string, vencimento: string, status = "a_pagar") => ({
    financiamento_id: fid, status, vencimento,
  });

  it("último dia do mês", () => {
    expect(ultimoDiaDoMes(2026, 6)).toBe("2026-07-31");
    expect(ultimoDiaDoMes(2026, 1)).toBe("2026-02-28");
    expect(ultimoDiaDoMes(2026, 11)).toBe("2026-12-31");
  });

  it("parcela do mês que a presunção não cobre (vence depois de hoje) → levanta o aviso", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-05-05" }],
      [parc("c1", "2026-07-25")],
      ANO, MES, "2026-07-20",
    );
    expect(at).toHaveLength(1);
    const msg = mensagemCronogramaAtrasado(at, ANO, MES)!;
    expect(msg).toContain("05/05/2026");
    expect(msg).toContain("julho/2026");
    expect(msg).toContain("CDC Movement");
    expect(msg).toContain("Documento Descritivo do Crédito");
  });

  it("parcelas do mês cobertas pela presunção → a trava não dispara", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-05-05" }],
      [parc("c1", "2026-07-10"), parc("c1", "2026-07-20")],
      ANO, MES, "2026-08-02",
    );
    expect(at).toEqual([]);
    expect(mensagemCronogramaAtrasado(at, ANO, MES)).toBeNull();
  });

  it("posição velha mas nenhuma parcela a_pagar no mês → nada a congelar, não levanta", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-05-05" }],
      [parc("c1", "2026-08-10")], // mês seguinte
      ANO, MES, "2026-08-02",
    );
    expect(at).toEqual([]);
  });

  it("parcela que o banco diz aberta (vencida na posição ou antes) → levanta", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-07-31" }], // posição no fim do mês
      [parc("c1", "2026-07-10")],
      ANO, MES, "2026-08-02",
    );
    expect(at).toHaveLength(1);
  });

  it("cronograma nunca importado: sem baseline não há presunção — parcela do mês levanta", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: null }],
      [parc("c1", "2026-07-10")],
      ANO, MES, "2026-08-02",
    );
    expect(at).toHaveLength(1);
    expect(mensagemCronogramaAtrasado(at, ANO, MES)).toContain("sem data");
  });

  it("parcela já paga ou quitada antecipadamente não dispara a trava", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: null }],
      [parc("c1", "2026-07-10", "paga"), parc("c1", "2026-07-20", "quitada_antecipado")],
      ANO, MES, "2026-08-02",
    );
    expect(at).toEqual([]);
  });

  it("contrato quitado/encerrado não entra", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, status: "quitado", saldo_devedor_em: null }],
      [parc("c1", "2026-07-10")],
      ANO, MES, "2026-08-02",
    );
    expect(at).toEqual([]);
  });

  it("posição a 89 dias: a parcela do mês ainda é presumível — a trava não dispara", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-08-05" }],
      [parc("c1", "2026-10-10")],
      2026, 9, "2026-11-02", // fechando outubro, 89 dias depois da posição
    );
    expect(at).toEqual([]);
  });

  it("posição a 91 dias: a presunção PARA e a trava volta a disparar sozinha", () => {
    const at = contratosComCronogramaAtrasado(
      [{ ...base, saldo_devedor_em: "2026-08-05" }],
      [parc("c1", "2026-10-10")],
      2026, 9, "2026-11-04", // 91 dias: teto de 90 furado
    );
    expect(at).toHaveLength(1);
    expect(mensagemCronogramaAtrasado(at, 2026, 9)).toContain("05/08/2026");
    expect(mensagemCronogramaAtrasado(at, 2026, 9)).toContain("Documento Descritivo do Crédito");
  });

  it("lista cada contrato com a sua data, do mais antigo para o mais novo", () => {
    const msg = mensagemCronogramaAtrasado(
      contratosComCronogramaAtrasado(
        [
          { ...base, id: "a", label: "FGI 600K", saldo_devedor_em: "2026-06-10" },
          { ...base, id: "b", label: "CDC X4", saldo_devedor_em: "2026-02-01" },
        ],
        [parc("a", "2026-07-22"), parc("b", "2026-07-24")],
        ANO, MES, "2026-07-20", // as duas vencem depois de hoje: não presumíveis
      ),
      ANO, MES,
    )!;
    expect(msg).toContain("é de 01/02/2026"); // o mais antigo abre a frase
    expect(msg.indexOf("CDC X4")).toBeLessThan(msg.indexOf("FGI 600K"));
    expect(msg).toContain("FGI 600K (10/06/2026)");
  });

  it("os dois casos juntos → as duas mensagens, nenhuma escolhida no lugar da outra", () => {
    const msgCron = mensagemCronogramaAtrasado(
      contratosComCronogramaAtrasado(
        [{ ...base, saldo_devedor_em: "2026-05-05" }],
        [parc("c1", "2026-07-25")],
        ANO, MES, "2026-07-20",
      ),
      ANO, MES,
    );
    const junto = juntarAvisos(MSG_AMORT, msgCron)!;
    expect(junto).toContain("amortização extraordinária");
    expect(junto).toContain("O cronograma do Santander é de 05/05/2026");
  });

  it("sem nenhum caso, nenhum aviso (o fechamento passa direto)", () => {
    expect(juntarAvisos(null, null)).toBeNull();
  });

  it("só a amortização → só aquela mensagem, como sempre foi", () => {
    expect(juntarAvisos(MSG_AMORT, null)).toBe(MSG_AMORT);
  });

  it("ehAvisoDeFechamento reconhece os três avisos, inclusive colados", () => {
    expect(ehAvisoDeFechamento(MSG_AMORT)).toBe(true);
    expect(ehAvisoDeFechamento("O cronograma do Santander é de 05/08/2026 e você está fechando agosto/2026.")).toBe(true);
    expect(ehAvisoDeFechamento("O saldo devedor registrado não fecha com a soma das parcelas em aberto — ...")).toBe(true);
    expect(ehAvisoDeFechamento(juntarAvisos(null, "O cronograma do Santander é de 05/08/2026 ...")!)).toBe(true);
    expect(ehAvisoDeFechamento("Falha ao fechar")).toBe(false);
    expect(ehAvisoDeFechamento("new row violates row-level security policy")).toBe(false);
  });
});

import { contratosComSaldoDivergente, mensagemSaldoDivergente } from "../fechamentoCronograma";

describe("invariante: saldo devedor × parcelas em aberto", () => {
  const c = { ...base, id: "c1" };
  const saldos = (v: number | null) => new Map<string, number | null>([["c1", v]]);

  it("fechando na vírgula → nada", () => {
    const d = contratosComSaldoDivergente([c], new Map([["c1", 418918.74]]), saldos(418918.74));
    expect(d).toEqual([]);
    expect(mensagemSaldoDivergente(d)).toBeNull();
  });

  it("diferença de centavos fica abaixo da tolerância de R$ 1,00", () => {
    expect(contratosComSaldoDivergente([c], new Map([["c1", 418918.74]]), saldos(418919.20))).toEqual([]);
  });

  it("acima de R$ 1,00 → entra no aviso COM o valor", () => {
    const d = contratosComSaldoDivergente([c], new Map([["c1", 400000]]), saldos(418918.74));
    expect(d[0]!.diferenca).toBeCloseTo(18918.74, 2);
    expect(mensagemSaldoDivergente(d)).toContain("18.918,74");
    expect(mensagemSaldoDivergente(d)).toContain("CDC Movement");
  });

  it("contrato sem cronograma importado não é acusado de inconsistente", () => {
    expect(contratosComSaldoDivergente([c], new Map(), saldos(418918.74))).toEqual([]);
  });
});

import {
  FOLGA_FIM_DO_MES_DIAS, extratoIncompleto, limiteDoExtrato, travaDoExtrato,
} from "../fechamentoCronograma";

// ════════════════════════════════════════════════════════════════════════
// Trava (d) — leva 4b (15/09/2026): o extrato do mês incompleto ou ausente.
// A régua é pura; quem mede é `previaDoFechamento`, quem barra é `setMonthClose`.
// ════════════════════════════════════════════════════════════════════════
describe("trava (d): a régua do extrato", () => {
  it("a folga é de 3 dias, declarada", () => {
    expect(FOLGA_FIM_DO_MES_DIAS).toBe(3);
  });

  it("o limite é o último dia − 3, em mês de 31, 30, 28 e 29 dias — e em dezembro", () => {
    expect(limiteDoExtrato(2026, 6)).toBe("2026-07-28"); // julho, 31 dias
    expect(limiteDoExtrato(2026, 8)).toBe("2026-09-27"); // setembro, 30 dias
    expect(limiteDoExtrato(2026, 1)).toBe("2026-02-25"); // fevereiro, 28 dias
    expect(limiteDoExtrato(2028, 1)).toBe("2028-02-26"); // fevereiro bissexto, 29 dias
    expect(limiteDoExtrato(2026, 11)).toBe("2026-12-28"); // dezembro: o −3 não vira o ano
  });

  it("último dia → inteiro; −3 → inteiro (dentro da folga); −4 → incompleto", () => {
    // setembro/2026 (30 dias)
    expect(extratoIncompleto("2026-09-30", 2026, 8)).toBe(false);
    expect(extratoIncompleto("2026-09-27", 2026, 8)).toBe(false);
    expect(extratoIncompleto("2026-09-26", 2026, 8)).toBe(true);
    // julho/2026 (31 dias)
    expect(extratoIncompleto("2026-07-31", 2026, 6)).toBe(false);
    expect(extratoIncompleto("2026-07-28", 2026, 6)).toBe(false);
    expect(extratoIncompleto("2026-07-27", 2026, 6)).toBe(true);
    // fevereiro/2026 (28 dias)
    expect(extratoIncompleto("2026-02-28", 2026, 1)).toBe(false);
    expect(extratoIncompleto("2026-02-25", 2026, 1)).toBe(false);
    expect(extratoIncompleto("2026-02-24", 2026, 1)).toBe(true);
  });

  it("extrato até o dia 12 é incompleto; timestamp com hora também é lido pela data", () => {
    expect(extratoIncompleto("2026-09-12", 2026, 8)).toBe(true);
    expect(extratoIncompleto("2026-09-30T00:00:00", 2026, 8)).toBe(false);
  });

  it("null (sem linha) NÃO é incompleto — é «sem extrato», outro estado com o próprio aviso (§3)", () => {
    expect(extratoIncompleto(null, 2026, 8)).toBe(false);
  });
});

describe("trava (d): a decisão sobre as medidas do extrato", () => {
  const ANO = 2026, SET = 8;

  it("sem conta bancária → «não tem»: nenhum aviso, nenhuma observação, mesmo sem lançamento", () => {
    const t = travaDoExtrato({ contas: 0, lancamentos: 0, extratoAte: null }, ANO, SET);
    expect(t).toEqual({ estado: "sem-conta", aviso: null, observacao: null });
  });

  it("com conta e sem lançamento → «não sei»: avisa que o caixa iria como «não medido» e o distribuível como «—»", () => {
    const t = travaDoExtrato({ contas: 2, lancamentos: 0, extratoAte: null }, ANO, SET);
    expect(t.estado).toBe("sem-extrato");
    expect(t.aviso).toBe(
      "Não há extrato importado em setembro/2026 — o caixa seria gravado como «não medido» e o distribuível ficaria «—». Importe o extrato antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado sem extrato do mês — caixa não medido.");
  });

  it("extrato até antes do limite → incompleto: o aviso diz até onde vai; a observação do force também", () => {
    const t = travaDoExtrato({ contas: 1, lancamentos: 210, extratoAte: "2026-09-12" }, ANO, SET);
    expect(t.estado).toBe("incompleto");
    expect(t.aviso).toBe(
      "O extrato de setembro/2026 vai até 12/09/2026 — o caixa gravado ficaria parcial. Importe o extrato até o fim do mês antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado com o extrato até 12/09/2026 — caixa parcial.");
  });

  it("extrato até o limite ou depois → inteiro: passa direto", () => {
    expect(travaDoExtrato({ contas: 1, lancamentos: 384, extratoAte: "2026-09-27" }, ANO, SET))
      .toEqual({ estado: "inteiro", aviso: null, observacao: null });
    expect(travaDoExtrato({ contas: 1, lancamentos: 384, extratoAte: "2026-09-30" }, ANO, SET).estado).toBe("inteiro");
  });

  it("🔴 o aviso e a observação andam juntos: um é nulo exatamente quando o outro é", () => {
    for (const m of [
      { contas: 0, lancamentos: 0, extratoAte: null },
      { contas: 1, lancamentos: 0, extratoAte: null },
      { contas: 1, lancamentos: 5, extratoAte: "2026-09-02" },
      { contas: 1, lancamentos: 5, extratoAte: "2026-09-29" },
    ]) {
      const t = travaDoExtrato(m, ANO, SET);
      expect(t.aviso === null).toBe(t.observacao === null);
    }
  });

  it("ehAvisoDeFechamento reconhece os dois avisos da trava (d), sozinhos e colados aos de a/b/c", () => {
    const semExtrato = travaDoExtrato({ contas: 1, lancamentos: 0, extratoAte: null }, ANO, SET).aviso!;
    const incompleto = travaDoExtrato({ contas: 1, lancamentos: 9, extratoAte: "2026-09-12" }, ANO, SET).aviso!;
    expect(ehAvisoDeFechamento(semExtrato)).toBe(true);
    expect(ehAvisoDeFechamento(incompleto)).toBe(true);
    // (d) sozinha, na posição em que `setMonthClose` a junta (depois de a/b/c nulas)
    expect(ehAvisoDeFechamento(juntarAvisos(null, null, null, incompleto)!)).toBe(true);
    // (d) atrás de (a): o primeiro da fila abre a string, e ele já era reconhecido
    expect(ehAvisoDeFechamento(juntarAvisos(MSG_AMORT, null, null, incompleto)!)).toBe(true);
    // o que NÃO é aviso de fechamento continua não sendo
    expect(ehAvisoDeFechamento("Só administradores fecham ou reabrem o mês — nada foi gravado.")).toBe(false);
    expect(ehAvisoDeFechamento("O extrato ficou parcial")).toBe(false); // prefixo exato: «O extrato de »
  });
});

describe("as frases automáticas do «Fechar mesmo assim» saem ao reabrir", () => {
  it("cada uma das dez, sozinha, vira null", () => {
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.amortizacao("CDC Movement, Capital de giro"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.cronograma("agosto/2026", "CDC Movement: 05/08/2026, Giro 2.5: 01/08/2026"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.saldo("CDC Movement, Giro 2.5"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.semExtrato())).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.extratoParcial("18/09/2026"))).toBeNull();
    // as duas da trava (e), leva 2d
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoSemCorrida("setembro/2026"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoAntesDoFim("15/09/2026"))).toBeNull();
    // a terceira da (e) e as duas da (f), leva 2e
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoParcial("março/2026"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoNaoLancado("setembro/2026", "Vendas de 15/09 e Inadimplência em branco"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoPorCima("Vendas", "setembro/2026"))).toBeNull();
    expect(semFrasesAutomaticas(FRASES_DO_FORCE.evoPorCima("Vendas e Inadimplência", "dezembro/2026"))).toBeNull();
  });
  it("as frases da leva 2e saem coladas às outras, e o texto do admin entre elas fica inteiro", () => {
    const obs = [
      FRASES_DO_FORCE.evoNaoLancado("setembro/2026", "Vendas de 15/09"),
      "texto do admin — com travessão no meio",
      FRASES_DO_FORCE.evoParcial("setembro/2026"),
    ].join(" — ");
    expect(semFrasesAutomaticas(obs)).toBe("texto do admin — com travessão no meio");
    const dois = [FRASES_DO_FORCE.evoPorCima("Inadimplência", "setembro/2026"), FRASES_DO_FORCE.extratoParcial("18/09/2026")].join(" — ");
    expect(semFrasesAutomaticas(dois)).toBeNull();
  });
  it("as frases da trava (e) saem também coladas às outras, e o texto do admin fica", () => {
    const obs = ["Fechado com o EVO parcial de propósito.", FRASES_DO_FORCE.extratoParcial("18/09/2026"), FRASES_DO_FORCE.evoAntesDoFim("15/09/2026")].join(" — ");
    expect(semFrasesAutomaticas(obs)).toBe("Fechado com o EVO parcial de propósito.");
    const meio = [FRASES_DO_FORCE.evoSemCorrida("setembro/2026"), "ver com o contador", FRASES_DO_FORCE.saldo("Giro 2.5")].join(" — ");
    expect(semFrasesAutomaticas(meio)).toBe("ver com o contador");
  });
  it("o texto do admin fica, antes e entre as frases, com os separadores limpos", () => {
    const obs = ["Reinvestimento em obra.", FRASES_DO_FORCE.amortizacao("CDC Movement"), FRASES_DO_FORCE.extratoParcial("18/09/2026")].join(" — ");
    expect(semFrasesAutomaticas(obs)).toBe("Reinvestimento em obra.");
    const meio = [FRASES_DO_FORCE.semExtrato(), "ver com o contador", FRASES_DO_FORCE.saldo("Giro 2.5")].join(" — ");
    expect(semFrasesAutomaticas(meio)).toBe("ver com o contador");
  });
  it("texto do admin que começa parecido não é frase automática", () => {
    expect(semFrasesAutomaticas("Fechado com o extrato conferido pelo Gustavo.")).toBe("Fechado com o extrato conferido pelo Gustavo.");
    expect(semFrasesAutomaticas("Fechado sem pendências.")).toBe("Fechado sem pendências.");
  });
  it("null e vazio viram null", () => {
    expect(semFrasesAutomaticas(null)).toBeNull();
    expect(semFrasesAutomaticas("")).toBeNull();
    expect(semFrasesAutomaticas("   ")).toBeNull();
  });
});

import { dataBrSaoPaulo, fimDoMesSp, travaDoEvo } from "../fechamentoCronograma";

// ════════════════════════════════════════════════════════════════════════
// Trava (e) — leva 2d (16/09/2026): o EVO do mês importado por competência DEPOIS do fim do
// mês. Régua pura; quem mede é `previaDoFechamento` (a corrida de `lerCaixaDoMes`), quem barra
// é `setMonthClose`. As datas são as medidas em 16/09: as nove corridas de jul/ago/set
// terminaram entre 01:05 e 02:41 UTC de 16/09 — 22:05 a 23:41 de 15/09 em São Paulo.
// ════════════════════════════════════════════════════════════════════════
describe("trava (e): o EVO do mês, por competência, depois do fim do mês", () => {
  const ANO = 2026, SET = 8, JUL = 6, DEZ = 11;
  const comChave = (corridaCompletaEm: string | null, corridaParcialIniciadaEm: string | null = null) =>
    ({ temChave: true, corridaCompletaEm, corridaParcialIniciadaEm });

  it("o fim do mês é a meia-noite de São Paulo do dia 1 seguinte, em UTC — e dezembro vira o ano", () => {
    expect(fimDoMesSp(2026, SET)).toBe("2026-10-01T03:00:00.000Z");
    expect(fimDoMesSp(2026, DEZ)).toBe("2027-01-01T03:00:00.000Z");
  });

  it("a data do aviso é a civil de São Paulo, não a de UTC: 02:06Z de 16/09 é 15/09 no Brasil", () => {
    expect(dataBrSaoPaulo("2026-09-16T02:06:20.644+00:00")).toBe("15/09/2026");
    expect(dataBrSaoPaulo("2026-09-16T12:00:00Z")).toBe("16/09/2026");
  });

  it("sem chave do EVO → «não tem»: nenhum aviso, nenhuma observação, mesmo sem corrida — nem com parcial", () => {
    expect(travaDoEvo({ temChave: false, corridaCompletaEm: null, corridaParcialIniciadaEm: null }, ANO, SET))
      .toEqual({ estado: "sem-chave", aviso: null, observacao: null });
    expect(travaDoEvo({ temChave: false, corridaCompletaEm: null, corridaParcialIniciadaEm: "2026-09-16T15:00:18.133+00:00" }, ANO, SET).estado)
      .toBe("sem-chave");
  });

  it("corrida PARCIAL (começou e não chegou ao fim) → «parcial»: diz quando começou (data civil SP) e manda continuar", () => {
    // Leva 2e: até a 2d isto caía em «sem-corrida». 15:00Z de 16/09 é 12:00 de 16/09 em SP.
    const t = travaDoEvo(comChave(null, "2026-09-16T15:00:18.133+00:00"), ANO, 2); // março/2026
    expect(t.estado).toBe("parcial");
    expect(t.aviso).toBe(
      "O EVO de março/2026 começou a ser importado por competência em 16/09/2026 e parou pela metade — em Integração EVO, «Continuar de onde parou» antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado com o EVO de março/2026 importado pela metade.");
    // a data civil é a de São Paulo: 02:06Z de 16/09 é 15/09 no Brasil
    expect(travaDoEvo(comChave(null, "2026-09-16T02:06:20.644+00:00"), ANO, 2).aviso).toContain("em 15/09/2026");
  });

  it("🔴 corrida parcial com data ilegível lança, como a completa", () => {
    expect(() => travaDoEvo(comChave(null, "hoje"), ANO, SET)).toThrow(/ilegível/);
  });

  it("sem corrida nenhuma (nem completa nem parcial) → «não sei»: avisa que Vendas e inadimplência iriam como estão em Lançamentos", () => {
    // Sem linha em `evo_dump_runs`: nunca importado por competência, ou só por recebimento (o regime
    // antigo não deixa linha) — por isso «não está importado por inteiro», não «não foi importado» (§3).
    const t = travaDoEvo(comChave(null), ANO, SET);
    expect(t.estado).toBe("sem-corrida");
    expect(t.aviso).toBe(
      "O EVO de setembro/2026 não está importado por inteiro por competência — Vendas e inadimplência seriam gravadas com o que está em Lançamentos. Importe (ou termine de importar) o mês na Integração EVO antes de fechar.",
    );
    expect(t.observacao).toBe(
      "Fechado sem o EVO de setembro/2026 inteiro por competência (Vendas e inadimplência como estavam em Lançamentos).",
    );
  });

  it("🔴 corrida com data ilegível não passa como «ok»: lança, em vez de `NaN < x` virar false em silêncio", () => {
    expect(() => travaDoEvo(comChave("ontem à noite"), ANO, SET)).toThrow(/ilegível/);
    expect(() => travaDoEvo(comChave(""), ANO, SET)).toThrow(/ilegível/);
  });

  it("corrida completa ANTES do fim do mês → avisa com a data (SP) da corrida — setembro/2026 medido em 16/09", () => {
    // rdp set/2026: finished_at 2026-09-16 02:06:20.644+00 (medido em evo_dump_runs)
    const t = travaDoEvo(comChave("2026-09-16T02:06:20.644+00:00"), ANO, SET);
    expect(t.estado).toBe("antes-do-fim");
    expect(t.aviso).toBe(
      // «a partir de 01/10/2026»: antes disso, reimportar devolve o mesmo aviso e gasta cota do EVO
      "O EVO de setembro/2026 foi importado em 15/09/2026, antes do fim do mês — a competência ainda podia mudar. Reimporte na Integração EVO a partir de 01/10/2026, antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado com o EVO importado em 15/09/2026, antes do fim do mês.");
  });

  it("corrida completa depois do fim do mês → ok: julho/2026 importado em 16/09 passa", () => {
    // rdp jul/2026: finished_at 2026-09-16 02:23:42.143+00
    expect(travaDoEvo(comChave("2026-09-16T02:23:42.143+00:00"), ANO, JUL))
      .toEqual({ estado: "ok", aviso: null, observacao: null });
  });

  it("o limite: 23:59 SP de 30/09 → antes-do-fim; 00:00 e 00:01 SP de 01/10 → ok", () => {
    expect(travaDoEvo(comChave("2026-09-30T23:59:00-03:00"), ANO, SET).estado).toBe("antes-do-fim");
    expect(travaDoEvo(comChave("2026-10-01T00:00:00-03:00"), ANO, SET).estado).toBe("ok");
    expect(travaDoEvo(comChave("2026-10-01T00:01:00-03:00"), ANO, SET).estado).toBe("ok");
    // o mesmo instante escrito em UTC (o PostgREST devolve «+00:00») decide igual
    expect(travaDoEvo(comChave("2026-10-01T02:59:00+00:00"), ANO, SET).estado).toBe("antes-do-fim");
    expect(travaDoEvo(comChave("2026-10-01T03:01:00+00:00"), ANO, SET).estado).toBe("ok");
  });

  it("dezembro vira o ano: 23:59 SP de 31/12 → antes-do-fim; 00:01 SP de 01/01 → ok", () => {
    expect(travaDoEvo(comChave("2026-12-31T23:59:00-03:00"), ANO, DEZ).estado).toBe("antes-do-fim");
    expect(travaDoEvo(comChave("2027-01-01T00:01:00-03:00"), ANO, DEZ).estado).toBe("ok");
    const dez = travaDoEvo(comChave("2026-12-31T23:59:00-03:00"), ANO, DEZ).aviso!;
    expect(dez).toContain("O EVO de dezembro/2026 foi importado em 31/12/2026");
    // o «a partir de» é a data civil SP do mesmo instante que decide a régua — e vira o ano
    expect(dez).toContain("a partir de 01/01/2027");
  });

  it("🔴 o aviso e a observação andam juntos: um é nulo exatamente quando o outro é", () => {
    for (const m of [
      { temChave: false, corridaCompletaEm: null, corridaParcialIniciadaEm: null },
      { temChave: false, corridaCompletaEm: "2026-09-16T02:06:20.644+00:00", corridaParcialIniciadaEm: null },
      { temChave: true, corridaCompletaEm: null, corridaParcialIniciadaEm: null },
      { temChave: true, corridaCompletaEm: null, corridaParcialIniciadaEm: "2026-09-16T15:00:18.133+00:00" },
      { temChave: true, corridaCompletaEm: "2026-09-16T02:06:20.644+00:00", corridaParcialIniciadaEm: null },
      { temChave: true, corridaCompletaEm: "2026-10-02T12:00:00.000Z", corridaParcialIniciadaEm: null },
    ]) {
      const t = travaDoEvo(m, ANO, SET);
      expect(t.aviso === null).toBe(t.observacao === null);
    }
  });

  it("ehAvisoDeFechamento reconhece os três avisos da trava (e), sozinhos e colados aos de a/b/c/d", () => {
    const semCorrida = travaDoEvo(comChave(null), ANO, SET).aviso!;
    const antesDoFim = travaDoEvo(comChave("2026-09-16T02:06:20.644+00:00"), ANO, SET).aviso!;
    const parcial = travaDoEvo(comChave(null, "2026-09-16T15:00:18.133+00:00"), ANO, SET).aviso!;
    expect(ehAvisoDeFechamento(semCorrida)).toBe(true);
    expect(ehAvisoDeFechamento(antesDoFim)).toBe(true);
    expect(ehAvisoDeFechamento(parcial)).toBe(true);
    // (e) sozinha, na posição em que `setMonthClose` a junta (depois de a/b/c/d nulas)
    expect(ehAvisoDeFechamento(juntarAvisos(null, null, null, null, antesDoFim)!)).toBe(true);
    // (e) atrás de (d): o primeiro da fila abre a string, e ele já era reconhecido
    const incompleto = travaDoExtrato({ contas: 1, lancamentos: 9, extratoAte: "2026-09-12" }, ANO, SET).aviso!;
    const junto = juntarAvisos(null, null, null, incompleto, semCorrida)!;
    expect(ehAvisoDeFechamento(junto)).toBe(true);
    expect(junto).toContain("O EVO de setembro/2026 não está importado por inteiro");
    // prefixo exato: «O EVO de » — o resto continua não sendo aviso de fechamento
    expect(ehAvisoDeFechamento("O EVO não respondeu")).toBe(false);
    expect(ehAvisoDeFechamento("Credenciais não configuradas para esta unidade.")).toBe(false);
  });
});

import {
  situacaoDaLinhaLancada, travaDoLancamentoEvo, type LinhaLancadaDoEvo,
} from "../fechamentoCronograma";

// ════════════════════════════════════════════════════════════════════════
// Trava (f) — leva 2e (16/09/2026): a corrida está inteira; Lançamentos recebeu o «Substituir»?
// Régua pura; quem mede é `previaDoFechamento` (as entries de `lerCaixaDoMes`), quem barra é
// `setMonthClose`. As datas são as medidas em 16/09: RDP set/2026 — corrida 02:06:20.644Z,
// «Substituir» 02:22:20.626Z; RDP maio/2026 — corrida 15:01:04.647Z e nenhuma linha; RDP junho —
// corrida 14:57:07.327Z e Vendas de 03/07 sem origem.
// ════════════════════════════════════════════════════════════════════════
describe("trava (f): o «Substituir» depois da corrida", () => {
  const ANO = 2026, SET = 8, MAI = 4, JUN = 5;
  const CORRIDA = "2026-09-16T02:06:20.644+00:00";
  const corridaEm = Date.parse(CORRIDA);
  const evo = (updatedAt: string, origem = "evo"): LinhaLancadaDoEvo => ({ origem, updatedAt });
  const medidas = (vendas: LinhaLancadaDoEvo | null, inadimplencia: LinhaLancadaDoEvo | null, corridaCompletaEm: string | null = CORRIDA) =>
    ({ corridaCompletaEm, linhas: { vendas, inadimplencia } });

  it("sem corrida completa → «sem-corrida», sem aviso: a (e) já avisou, não há régua para comparar", () => {
    expect(travaDoLancamentoEvo(medidas(null, null, null), ANO, SET))
      .toEqual({ estado: "sem-corrida", aviso: null, observacao: null });
    expect(travaDoLancamentoEvo(medidas(evo("2026-09-16T02:22:20.626+00:00"), evo("2026-09-16T02:22:20.626+00:00"), null), ANO, SET).estado)
      .toBe("sem-corrida");
  });

  it("as duas linhas do EVO gravadas depois da corrida → ok (RDP setembro, medido)", () => {
    const t = travaDoLancamentoEvo(medidas(evo("2026-09-16T02:22:20.626+00:00"), evo("2026-09-16T02:22:20.626+00:00")), ANO, SET);
    expect(t).toEqual({ estado: "ok", aviso: null, observacao: null });
    // `evo_ajustado` também é origem do EVO
    expect(travaDoLancamentoEvo(medidas(evo("2026-09-16T02:22:20.626+00:00", "evo_ajustado"), evo("2026-09-16T02:22:20.626+00:00")), ANO, SET).estado).toBe("ok");
  });

  it("o limite: updated_at = finished_at exato → ok; 1 s antes → desatualizado («de DD/MM»)", () => {
    expect(situacaoDaLinhaLancada(evo(CORRIDA), corridaEm)).toEqual({ tipo: "ok" });
    expect(situacaoDaLinhaLancada(evo("2026-09-16T02:06:19.644+00:00"), corridaEm)).toEqual({ tipo: "desatualizada", texto: "de 15/09" });
    // o mesmo instante escrito com outro offset decide igual
    expect(situacaoDaLinhaLancada(evo("2026-09-15T23:06:20.644-03:00"), corridaEm)).toEqual({ tipo: "ok" });
  });

  it("cada rótulo de linha desatualizada: em branco · de DD/MM · digitada à mão · marcada «não tem» · sem origem registrada", () => {
    expect(situacaoDaLinhaLancada(null, corridaEm)).toEqual({ tipo: "desatualizada", texto: "em branco" });
    expect(situacaoDaLinhaLancada(evo("2026-09-10T12:00:00Z"), corridaEm)).toEqual({ tipo: "desatualizada", texto: "de 10/09" });
    expect(situacaoDaLinhaLancada(evo("2026-09-10T12:00:00Z", "manual"), corridaEm)).toEqual({ tipo: "desatualizada", texto: "digitada à mão" });
    expect(situacaoDaLinhaLancada(evo("2026-09-10T12:00:00Z", "nao_tem"), corridaEm)).toEqual({ tipo: "desatualizada", texto: "marcada «não tem»" });
    // origem nula (anterior à coluna, 15/09): não se afirma «digitada» — §3
    expect(situacaoDaLinhaLancada({ origem: null, updatedAt: "2026-07-03T17:00:26.621561+00:00" }, corridaEm))
      .toEqual({ tipo: "desatualizada", texto: "de 03/07, sem origem registrada" });
  });

  it("só `manual` DEPOIS da corrida é «por cima»; «não tem» e sem origem têm o mesmo rótulo em qualquer data (§3)", () => {
    expect(situacaoDaLinhaLancada(evo("2026-09-16T10:00:00Z", "manual"), corridaEm)).toEqual({ tipo: "por-cima" });
    // «não tem» depois da importação é afirmação sobre a linha, não digitação por cima — e o aviso o chama pelo nome
    expect(situacaoDaLinhaLancada(evo("2026-09-16T10:00:00Z", "nao_tem"), corridaEm)).toEqual({ tipo: "desatualizada", texto: "marcada «não tem»" });
    // origem nula depois da corrida (teórico: nenhum escritor a deixa nula hoje) é «não sei quem gravou», nunca «digitada»
    expect(situacaoDaLinhaLancada({ origem: null, updatedAt: "2026-09-16T10:00:00Z" }, corridaEm))
      .toEqual({ tipo: "desatualizada", texto: "de 16/09, sem origem registrada" });
  });

  it("🔴 updated_at ilegível lança, em vez de virar «ok» ou «desatualizado» por acidente", () => {
    expect(() => situacaoDaLinhaLancada(evo("ontem"), corridaEm)).toThrow(/ilegível/);
    expect(() => travaDoLancamentoEvo(medidas(evo("ontem"), null), ANO, SET)).toThrow(/ilegível/);
    expect(() => travaDoLancamentoEvo(medidas(null, null, "ontem à noite"), ANO, SET)).toThrow(/ilegível/);
  });

  it("nenhuma linha → desatualizado: «Vendas em branco e Inadimplência em branco» (RDP maio/2026, medido)", () => {
    const t = travaDoLancamentoEvo(medidas(null, null, "2026-09-16T15:01:04.647+00:00"), ANO, MAI);
    expect(t.estado).toBe("desatualizado");
    expect(t.aviso).toBe(
      "O EVO de maio/2026 foi importado em 16/09/2026, mas Lançamentos ainda não recebeu: Vendas em branco e Inadimplência em branco — abra «Conferir e lançar maio no DRE» na Integração EVO antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado com o EVO de maio/2026 importado mas não lançado (Vendas em branco e Inadimplência em branco).");
  });

  it("Vendas sem origem de 03/07 e sem Inadimplência → desatualizado (RDP junho/2026, medido)", () => {
    const t = travaDoLancamentoEvo(
      medidas({ origem: null, updatedAt: "2026-07-03T17:00:26.621561+00:00" }, null, "2026-09-16T14:57:07.327+00:00"),
      ANO, JUN,
    );
    expect(t.estado).toBe("desatualizado");
    expect(t.aviso).toContain("Vendas de 03/07, sem origem registrada e Inadimplência em branco");
    expect(t.aviso).toContain("«Conferir e lançar junho no DRE» na Integração EVO antes de fechar.");
  });

  it("só uma linha atrás → só ela na lista", () => {
    const t = travaDoLancamentoEvo(medidas(evo("2026-09-16T02:22:20.626+00:00"), evo("2026-09-10T12:00:00Z")), ANO, SET);
    expect(t.estado).toBe("desatualizado");
    expect(t.aviso).toBe(
      "O EVO de setembro/2026 foi importado em 15/09/2026, mas Lançamentos ainda não recebeu: Inadimplência de 10/09 — abra «Conferir e lançar setembro no DRE» na Integração EVO antes de fechar.",
    );
    expect(t.observacao).toBe("Fechado com o EVO de setembro/2026 importado mas não lançado (Inadimplência de 10/09).");
  });

  it("digitada por cima depois da corrida → «manual»: pede confirmação; o force registra", () => {
    const t = travaDoLancamentoEvo(medidas(evo("2026-09-16T10:00:00Z", "manual"), evo("2026-09-16T02:22:20.626+00:00")), ANO, SET);
    expect(t.estado).toBe("manual");
    expect(t.aviso).toBe(
      "O EVO de setembro/2026 foi importado em 15/09/2026, mas Vendas foi digitada à mão depois da importação — confirme que é de propósito.",
    );
    expect(t.observacao).toBe("Fechado com Vendas à mão por cima do EVO de setembro/2026.");
    const duas = travaDoLancamentoEvo(medidas(evo("2026-09-16T10:00:00Z", "manual"), evo("2026-09-16T10:00:00Z", "manual")), ANO, SET);
    expect(duas.aviso).toContain("Vendas e Inadimplência foram digitadas à mão depois da importação");
    expect(duas.observacao).toBe("Fechado com Vendas e Inadimplência à mão por cima do EVO de setembro/2026.");
  });

  it("«não tem» marcado DEPOIS da corrida → desatualizado, chamado pelo nome — não «digitada à mão»", () => {
    const t = travaDoLancamentoEvo(medidas(evo("2026-09-16T02:22:20.626+00:00"), evo("2026-09-16T10:00:00Z", "nao_tem")), ANO, SET);
    expect(t.estado).toBe("desatualizado");
    expect(t.aviso).toContain("ainda não recebeu: Inadimplência marcada «não tem» —");
    expect(t.aviso).not.toContain("digitada");
    expect(t.observacao).toBe("Fechado com o EVO de setembro/2026 importado mas não lançado (Inadimplência marcada «não tem»).");
  });

  it("uma desatualizada e a outra por cima → vale «desatualizado», e a lista traz só a desatualizada (uma decisão por vez)", () => {
    const t = travaDoLancamentoEvo(medidas(evo("2026-09-16T10:00:00Z", "manual"), null), ANO, SET);
    expect(t.estado).toBe("desatualizado");
    expect(t.aviso).toContain("ainda não recebeu: Inadimplência em branco —");
    expect(t.aviso).not.toContain("Vendas");
  });

  it("🔴 o aviso e a observação andam juntos: um é nulo exatamente quando o outro é", () => {
    for (const m of [
      medidas(null, null, null),
      medidas(null, null),
      medidas(evo("2026-09-16T02:22:20.626+00:00"), evo("2026-09-16T02:22:20.626+00:00")),
      medidas(evo("2026-09-16T10:00:00Z", "manual"), evo("2026-09-16T02:22:20.626+00:00")),
      medidas(evo("2026-09-10T12:00:00Z"), evo("2026-09-16T02:22:20.626+00:00")),
    ]) {
      const t = travaDoLancamentoEvo(m, ANO, SET);
      expect(t.aviso === null).toBe(t.observacao === null);
    }
  });

  it("ehAvisoDeFechamento reconhece os dois avisos da (f), sozinhos e atrás da (e)", () => {
    const desatualizado = travaDoLancamentoEvo(medidas(null, null), ANO, SET).aviso!;
    const manual = travaDoLancamentoEvo(medidas(evo("2026-09-16T10:00:00Z", "manual"), evo("2026-09-16T02:22:20.626+00:00")), ANO, SET).aviso!;
    expect(ehAvisoDeFechamento(desatualizado)).toBe(true);
    expect(ehAvisoDeFechamento(manual)).toBe(true);
    // (f) sozinha, na posição em que `setMonthClose` a junta (depois de a/b/c/d/e nulas)
    expect(ehAvisoDeFechamento(juntarAvisos(null, null, null, null, null, desatualizado)!)).toBe(true);
    const incompleto = travaDoExtrato({ contas: 1, lancamentos: 9, extratoAte: "2026-09-12" }, ANO, SET).aviso!;
    expect(ehAvisoDeFechamento(juntarAvisos(null, null, null, incompleto, null, manual)!)).toBe(true);
  });
});
