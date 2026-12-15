import { describe, expect, it } from "vitest";
import { diaAnterior, diaSeguinte, foraDeHora, reguaDiaria, type LeituraDiaria } from "../reguaDiaria";
import type { LinhaDeCaixa } from "../dfc";

/** 06:10 de São Paulo = 09:10 UTC; a leitura de 09/09/2026 foi às 11:40 SP = 14:40 UTC. */
const leitura = (data: string, caixa: number, contas = 1, lidoEm: string | null = `${data}T09:10:00Z`): LeituraDiaria =>
  ({ data, caixa, contas, lidoEm });
const l = (data: string, valor: number, entrou = false, balde: LinhaDeCaixa["balde"] = "operacao"): LinhaDeCaixa =>
  ({ data, valor, entrou, balde, rowId: null });

describe("diaSeguinte e diaAnterior", () => {
  it("andam um dia civil, inclusive na virada do mês e do ano", () => {
    expect(diaSeguinte("2026-09-09")).toBe("2026-09-10");
    expect(diaSeguinte("2026-09-30")).toBe("2026-10-01");
    expect(diaSeguinte("2026-12-31")).toBe("2027-01-01");
    expect(diaAnterior("2026-10-01")).toBe("2026-09-30");
    expect(diaAnterior("2027-01-01")).toBe("2026-12-31");
  });
});

describe("foraDeHora", () => {
  it("06:10 de São Paulo cabe; 11:40 não; sem instante é aceito", () => {
    expect(foraDeHora("2026-09-10T09:10:56Z")).toBe(false);
    expect(foraDeHora("2026-09-09T14:40:29Z")).toBe(true);
    expect(foraDeHora("2026-09-09T12:00:00Z")).toBe(true); // 09:00 SP, o limite, já é fora
    expect(foraDeHora("2026-09-09T11:59:59Z")).toBe(false);
    expect(foraDeHora(null)).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 RIO DAS PEDRAS, 09→15/09/2026, medido em `banco_saldos` e `banco_transacoes` em 15/09 —
//    os únicos sete dias com leitura em produção. A primeira régua reprovava 0 de 6 dias; as
//    três causas eram estruturais, e cada `it` abaixo é uma delas.
//
//    saldo (disponível + aplicado, 06:10 SP salvo 09/09 às 11:40):
//      09/09 103.185,31 · 10/09 94.165,44 · 11/09 102.516,95 · 12/09 109.946,17
//      13/09 109.399,65 · 14/09 109.198,49 · 15/09 101.966,78
//    linhas do extrato (bolso fora): 09/09 17 linhas −1.603,85 · 10/09 6 linhas +8.337,71 ·
//      11/09 4 linhas +7.428,77 · 12 e 13/09 nenhuma · 14/09 23 linhas −7.954,30
// ════════════════════════════════════════════════════════════════════════
const rdp = [
  leitura("2026-09-09", 103_185.31, 1, "2026-09-09T14:40:29Z"),
  leitura("2026-09-10", 94_165.44),
  leitura("2026-09-11", 102_516.95),
  leitura("2026-09-12", 109_946.17),
  leitura("2026-09-13", 109_399.65),
  leitura("2026-09-14", 109_198.49),
  leitura("2026-09-15", 101_966.78),
];
const linhasRdp = [
  ...Array.from({ length: 16 }, () => l("2026-09-09", 100)),
  l("2026-09-09", 3.85),                                     // 17 linhas somando −1.603,85
  l("2026-09-09", 1_603.85, true, "bolso"),                  // CONTAMAX: fora
  ...Array.from({ length: 5 }, () => l("2026-09-10", 1_000, true)),
  l("2026-09-10", 3_337.71, true),                           // 6 linhas: +8.337,71
  l("2026-09-10", 8_337.71, false, "bolso"),
  ...Array.from({ length: 3 }, () => l("2026-09-11", 2_000, true)),
  l("2026-09-11", 1_428.77, true),                           // 4 linhas: +7.428,77
  ...Array.from({ length: 22 }, () => l("2026-09-14", 100)),
  l("2026-09-14", 5_754.30),                                 // 23 linhas: −7.954,30
];

describe("reguaDiaria — Rio das Pedras 09→15/09/2026", () => {
  const r = reguaDiaria(rdp, linhasRdp, 1)!;

  it("(1) a leitura de 09/09 às 11:40 é fora de hora: sai da régua, nomeada, em vez de virar «divergência» de −7.416,02", () => {
    expect(r.foraDeHora).toEqual([{ dia: "2026-09-09", lidoEm: "2026-09-09T14:40:29Z" }]);
    expect(r.janelas.some((j) => j.de === "2026-09-09")).toBe(false);
    expect(r.de).toBe("2026-09-10");
  });

  it("(2) sábado e domingo sem linha se juntam à segunda: a janela 12–14/09 é uma só, e não fecha por −25,09", () => {
    const fds = r.janelas.find((j) => j.de === "2026-09-12")!;
    expect(fds).toEqual({
      de: "2026-09-12", ate: "2026-09-14", dias: 3,
      delta: -7_979.39, mov: -7_954.30, qtd: 23, dif: -25.09, estado: "nao-fecha",
    });
    expect(r.emAberto).toEqual([]);
  });

  it("(3) 11/09 fecha a menos do rendimento (+0,45 com as linhas certas), e 10/09 também (+13,80)", () => {
    expect(r.janelas.find((j) => j.de === "2026-09-11")).toEqual({
      de: "2026-09-11", ate: "2026-09-11", dias: 1, delta: 7_429.22, mov: 7_428.77, qtd: 4, dif: 0.45, estado: "rendimento",
    });
    expect(r.janelas.find((j) => j.de === "2026-09-10")!.dif).toBe(13.80);
    expect(r.comRendimento.map((j) => j.de)).toEqual(["2026-09-10", "2026-09-11"]);
  });

  it("o resumo: 3 janelas, 2 fecham (a menos do rendimento), 5 dias conferidos de 10 a 14/09", () => {
    expect(r.janelas).toHaveLength(3);
    expect(r.fecham).toBe(2);
    expect(r.naoFecham.map((j) => j.de)).toEqual(["2026-09-12"]);
    expect(r.diasConferidos).toBe(5);
    expect(r.ate).toBe("2026-09-14");
  });
});

describe("reguaDiaria — as regras isoladas", () => {
  const leituras = [
    leitura("2026-09-09", 103_185.31),
    leitura("2026-09-10", 94_165.44),
    leitura("2026-09-11", 102_516.95),
    leitura("2026-09-12", 109_946.17),
  ];

  it("um dia fecha quando os lançamentos dele explicam saldo(d+1) − saldo(d); bolso fica fora", () => {
    const linhas = [
      l("2026-09-09", 9_019.87),                              // 103.185,31 − 9.019,87 = 94.165,44 ✓
      l("2026-09-09", 50_000, false, "bolso"),                // CONTAMAX: não mexe no saldo somado
      l("2026-09-10", 8_351.51, true),                        // 94.165,44 + 8.351,51 = 102.516,95 ✓
      l("2026-09-11", 7_000, true),                           // 102.516,95 + 7.000 ≠ 109.946,17 ✗ (faltam 429,22)
    ];
    const r = reguaDiaria(leituras, linhas, 1)!;
    expect(r.janelas).toHaveLength(3);
    expect(r.fecham).toBe(2);
    expect(r.diasConferidos).toBe(3);
    expect(r.naoFecham).toEqual([{ de: "2026-09-11", ate: "2026-09-11", dias: 1, delta: 7_429.22, mov: 7_000, qtd: 1, dif: 429.22, estado: "nao-fecha" }]);
  });

  it("dias sem linha no fim do intervalo ficam EM ABERTO — não são «não fecha» nem «falta leitura»", () => {
    const r = reguaDiaria(leituras, [], 1)!;
    expect(r.janelas).toEqual([]);
    expect(r.diasConferidos).toBe(0);
    expect(r.emAberto).toEqual([{ de: "2026-09-09", ate: "2026-09-11", dias: 3, delta: cent(109_946.17 - 103_185.31) }]);
  });

  it("dia sem linha e sem movimento fecha sozinho", () => {
    const r = reguaDiaria([leitura("2026-09-09", 100), leitura("2026-09-10", 100)], [], 1)!;
    expect(r.janelas).toEqual([{ de: "2026-09-09", ate: "2026-09-09", dias: 1, delta: 0, mov: 0, qtd: 0, dif: 0, estado: "fecha" }]);
  });

  // 🔴 §3: sem leitura não é «não fecha» — é «não dá para conferir».
  it("sem dois dias consecutivos lidos (na hora certa) devolve null, nunca «não fecha»", () => {
    expect(reguaDiaria([], [l("2026-09-09", 1)], 1)).toBeNull();
    expect(reguaDiaria([leitura("2026-09-09", 1), leitura("2026-09-11", 1)], [], 1)).toBeNull();
    expect(reguaDiaria([leitura("2026-09-09", 1, 1, "2026-09-09T14:40:00Z"), leitura("2026-09-10", 1)], [], 1)).toBeNull();
  });

  it("dia com leitura em só uma das contas da unidade não vale — somar metade daria saldo menor sem avisar", () => {
    const duasContas = [
      leitura("2026-09-09", 100, 2),
      leitura("2026-09-10", 60, 1),   // faltou uma conta
      leitura("2026-09-11", 120, 2),
    ];
    expect(reguaDiaria(duasContas, [], 2)).toBeNull();
    expect(reguaDiaria(duasContas, [], 0)).toBeNull();
  });

  it("a tolerância é de centavos; acima dela, diferença POSITIVA até 0,1 % do saldo ao dia é rendimento, negativa nunca é", () => {
    const duas = [leitura("2026-09-09", 100_000), leitura("2026-09-10", 100_010.02)];
    expect(reguaDiaria(duas, [l("2026-09-09", 10.02, true)], 1)!.janelas[0].estado).toBe("fecha");
    expect(reguaDiaria(duas, [l("2026-09-09", 10, true)], 1)!.janelas[0].estado).toBe("rendimento");       // +0,02 em 100 mil
    expect(reguaDiaria(duas, [l("2026-09-09", 10.04, true)], 1)!.janelas[0].estado).toBe("nao-fecha");     // −0,02: falta linha
    expect(reguaDiaria(duas, [l("2026-09-09", 10, true)], 1, 0.05)!.janelas[0].estado).toBe("fecha");     // tolerância maior
    // acima do teto (100 mil × 0,1 % = 100): não é rendimento
    const grande = [leitura("2026-09-09", 100_000), leitura("2026-09-10", 100_150)];
    expect(reguaDiaria(grande, [], 1)!.emAberto).toHaveLength(1);
    expect(reguaDiaria(grande, [l("2026-09-09", 1, true)], 1)!.janelas[0].estado).toBe("nao-fecha");
  });
});

const cent = (n: number) => Number(n.toFixed(2));
