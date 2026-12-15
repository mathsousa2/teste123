// CAPITALIZAÇÃO RETIDA — a armadilha é tratá-la como GANHO.
// Ela volta de qualquer jeito: no último vencimento se o contrato correr até o
// fim, antes se for quitado antes. Amortizar não ganha esse dinheiro, ANTECIPA.
// Estes testes travam exatamente isso.
import { describe, it, expect } from "vitest";
import {
  simularAmortizacao,
  capitalizacaoAntecipada,
  fraseCapitalizacaoAntecipada,
  type SimContrato,
  type SimParcela,
} from "../amortizacaoSim";

const CAP = 300_000;

function contrato(capitalizacao: number): SimContrato {
  return {
    id: "c1",
    label: "FGI Teste",
    titular: "Titular",
    taxa_am: 1.4,
    saldo_devedor_em: "2026-08-05",
    prazo_meses: 6,
    capitalizacao,
  };
}

/** 6 parcelas mensais a partir de setembro/2026. */
function parcelas(): SimParcela[] {
  return Array.from({ length: 6 }, (_, i) => ({
    financiamento_id: "c1",
    nro: i + 1,
    // setembro/2026 .. fevereiro/2027
    vencimento: `${2026 + Math.floor((8 + i) / 12)}-${String(((8 + i) % 12) + 1).padStart(2, "0")}-17`,
    valor_parcela: 10_000,
    saldo_atual: 9_500 - i * 100,
  }));
}

const rodar = (cap: number, valorMensal: number, reinvestir = false) =>
  simularAmortizacao({
    contratos: [contrato(cap)],
    parcelas: parcelas(),
    baseYear: 2026,
    baseMonth: 7, // agosto/2026
    valorMensal,
    ordem: "mais_distante",
    reinvestir,
  });

describe("capitalização retida no simulador", () => {
  it("com plano: a entrada aparece no mês da QUITAÇÃO, não no do vencimento original", () => {
    const com = rodar(CAP, 60_000);
    expect(com.capitalizacaoTotal).toBe(CAP);
    const c = com.capitalizacoes[0];
    // quitou antes de fevereiro/2027 (mês da última parcela)
    expect(c.year * 12 + c.month).toBeLessThan(2027 * 12 + 1);
    // e a entrada está registrada no mês em que o contrato morreu
    const mes = com.meses.find((m) => m.year === c.year && m.month === c.month)!;
    expect(mes.capitalizacao).toBe(CAP);
    expect(mes.quitados.some((q) => q.id === "c1")).toBe(true);
  });

  it("sem plano: a entrada existe do mesmo jeito, no mês do último vencimento", () => {
    const sem = rodar(CAP, 0);
    expect(sem.capitalizacaoTotal).toBe(CAP);
    const c = sem.capitalizacoes[0];
    // última parcela vence em fevereiro/2027 (setembro + 5)
    expect(c.year).toBe(2027);
    expect(c.month).toBe(1);
  });

  it("o benefício é só o VALOR DO TEMPO — a antecipação em meses", () => {
    const com = rodar(CAP, 60_000);
    const sem = rodar(CAP, 0);
    const a = capitalizacaoAntecipada(com, sem)!;
    expect(a.total).toBe(CAP);
    expect(a.totalAntecipado).toBe(CAP);
    expect(a.maxMesesAntes).toBeGreaterThan(0);
    const frase = fraseCapitalizacaoAntecipada(a)!;
    expect(frase).toContain("Capitalização antecipada");
    expect(frase).not.toContain("economia de");
  });

  it("a ECONOMIA não muda por causa da capitalização — só a linha nova muda", () => {
    const comCap = rodar(CAP, 60_000);
    const semCap = rodar(0, 60_000);
    const baseComCap = rodar(CAP, 0);
    const baseSemCap = rodar(0, 0);

    const economiaComCap = baseComCap.totalPago - comCap.totalPago;
    const economiaSemCap = baseSemCap.totalPago - semCap.totalPago;
    expect(economiaComCap).toBeCloseTo(economiaSemCap, 6);

    // e a capitalização jamais entra em totalPago (que só conta SAÍDAS)
    expect(comCap.totalPago).toBeCloseTo(semCap.totalPago, 6);
  });

  it("capitalização zero: nada aparece, e nenhum número se altera", () => {
    const zero = rodar(0, 60_000);
    expect(zero.capitalizacaoTotal).toBe(0);
    expect(zero.capitalizacoes).toEqual([]);
    expect(zero.meses.every((m) => m.capitalizacao === 0)).toBe(true);
    expect(capitalizacaoAntecipada(zero, rodar(0, 0))).toBeNull();
    expect(fraseCapitalizacaoAntecipada(null)).toBeNull();

    const comCap = rodar(CAP, 60_000);
    expect(zero.totalPago).toBeCloseTo(comCap.totalPago, 6);
    expect(zero.totalAmortizado).toBeCloseTo(comCap.totalAmortizado, 6);
    expect(zero.fimYear).toBe(comCap.fimYear);
    expect(zero.fimMonth).toBe(comCap.fimMonth);
  });

  it("com reinvestimento ligado, o dinheiro entra no orçamento do mês SEGUINTE", () => {
    // Dois contratos: um pequeno com capitalização, que morre cedo, e um longo.
    const contratos: SimContrato[] = [
      { id: "curto", label: "Curto", titular: "T", taxa_am: 1.4, saldo_devedor_em: "2026-08-05", capitalizacao: 100_000 },
      { id: "longo", label: "Longo", titular: "T", taxa_am: 1.4, saldo_devedor_em: "2026-08-05", capitalizacao: 0 },
    ];
    const ps: SimParcela[] = [
      { financiamento_id: "curto", nro: 1, vencimento: "2026-09-17", valor_parcela: 5_000, saldo_atual: 4_900 },
      ...Array.from({ length: 12 }, (_, i) => ({
        financiamento_id: "longo",
        nro: i + 1,
        vencimento: `${2026 + Math.floor((8 + i) / 12)}-${String(((8 + i) % 12) + 1).padStart(2, "0")}-17`,
        valor_parcela: 8_000,
        saldo_atual: 7_600,
      })),
    ];
    const base = {
      contratos,
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 1_000,
      ordem: "mais_distante" as const,
    };
    const semRe = simularAmortizacao({ ...base, parcelas: ps.map((p) => ({ ...p })), reinvestir: false });
    const comRe = simularAmortizacao({ ...base, parcelas: ps.map((p) => ({ ...p })), reinvestir: true });
    // o mês seguinte à morte do contrato curto tem mais orçamento com reinvestimento
    const capMes = comRe.capitalizacoes[0];
    const abs = capMes.year * 12 + capMes.month + 1;
    const depoisCom = comRe.meses.find((m) => m.year * 12 + m.month === abs);
    const depoisSem = semRe.meses.find((m) => m.year * 12 + m.month === abs);
    expect(depoisCom!.orcamento).toBeGreaterThan(depoisSem!.orcamento);
  });
});
