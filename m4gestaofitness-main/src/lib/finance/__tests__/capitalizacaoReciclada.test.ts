// RECICLAGEM DA CAPITALIZAÇÃO RESGATADA.
//
// Quando um contrato com capitalização retida morre no mês `t`, o título volta
// ao caixa e entra no ORÇAMENTO DE `t+1` — nunca no próprio `t`, porque a
// liquidação precisa acontecer antes de o banco devolver o título.
//
// O caso tem DOIS contratos e o que tem capitalização morre NO MEIO do plano:
// se ele morresse no último mês, não sobraria parcela para comprar e o teste
// não distinguiria nada.
import { describe, it, expect } from "vitest";
import { simularAmortizacao, rotuloQuitados, type SimContrato, type SimParcela } from "../amortizacaoSim";

const CAP = 60_000;

const contratos: SimContrato[] = [
  {
    id: "curto",
    label: "FGI Curto",
    titular: "Titular",
    taxa_am: 1.4,
    saldo_devedor_em: "2026-08-05",
    prazo_meses: 3,
    capitalizacao: CAP,
  },
  {
    id: "longo",
    label: "CDC Longo",
    titular: "Titular",
    taxa_am: 1.4,
    saldo_devedor_em: "2026-08-05",
    prazo_meses: 24,
    capitalizacao: 0,
  },
];

const venc = (i: number) =>
  `${2026 + Math.floor((8 + i) / 12)}-${String((((8 + i) % 12) + 12) % 12 + 1).padStart(2, "0")}-15`;

const parcelas = (): SimParcela[] => [
  ...Array.from({ length: 3 }, (_, i) => ({
    financiamento_id: "curto",
    nro: i + 1,
    vencimento: venc(i),
    valor_parcela: 5_000,
    saldo_atual: 4_800 - i * 50,
  })),
  ...Array.from({ length: 24 }, (_, i) => ({
    financiamento_id: "longo",
    nro: i + 1,
    vencimento: venc(i),
    valor_parcela: 8_000,
    saldo_atual: 7_600 - i * 20,
  })),
];

const rodar = (reinvestir: boolean) =>
  simularAmortizacao({
    contratos,
    parcelas: parcelas(),
    baseYear: 2026,
    baseMonth: 7, // agosto/2026
    valorMensal: 10_000,
    ordem: "mais_distante",
    reinvestir,
  });

describe("capitalização resgatada volta para o orçamento", () => {
  it("entra no mês SEGUINTE ao da quitação, e exatamente pelo valor do título", () => {
    const r = rodar(true);
    const iQuita = r.meses.findIndex((m) => m.quitados.some((q) => q.id === "curto"));
    expect(iQuita).toBeGreaterThanOrEqual(0);
    // morreu no MEIO do plano: ainda há meses (e parcelas) depois dele
    expect(iQuita).toBeLessThan(r.meses.length - 1);

    const mes = r.meses[iQuita]!;
    const seguinte = r.meses[iQuita + 1]!;
    expect(mes.capitalizacao).toBe(CAP);

    // o próprio mês NÃO recebe o dinheiro; o seguinte recebe
    const orcSemCap = simularAmortizacao({
      contratos: contratos.map((c) => ({ ...c, capitalizacao: 0 })),
      parcelas: parcelas(),
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 10_000,
      ordem: "mais_distante",
      reinvestir: true,
    });
    expect(mes.orcamento).toBeCloseTo(orcSemCap.meses[iQuita]!.orcamento, 2);
    expect(seguinte.orcamento - orcSemCap.meses[iQuita + 1]!.orcamento).toBeCloseTo(CAP, 2);
  });

  it("com o reinvestimento desmarcado a capitalização NÃO entra no orçamento", () => {
    const r = rodar(false);
    const iQuita = r.meses.findIndex((m) => m.quitados.some((q) => q.id === "curto"));
    expect(iQuita).toBeGreaterThanOrEqual(0);
    expect(r.meses[iQuita]!.capitalizacao).toBe(CAP);
    const semCap = simularAmortizacao({
      contratos: contratos.map((c) => ({ ...c, capitalizacao: 0 })),
      parcelas: parcelas(),
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 10_000,
      ordem: "mais_distante",
      reinvestir: false,
    });
    for (let i = 0; i < Math.min(r.meses.length, semCap.meses.length); i++) {
      expect(r.meses[i]!.orcamento).toBeCloseTo(semCap.meses[i]!.orcamento, 2);
    }
  });

  it("o export diz de onde veio o dinheiro, ao lado do contrato que morreu", () => {
    const r = rodar(true);
    const mes = r.meses.find((m) => m.quitados.some((q) => q.id === "curto"))!;
    const rotulo = rotuloQuitados(mes);
    expect(rotulo).toContain("FGI Curto");
    expect(rotulo).toContain("capitalização");
    expect(rotulo).toContain("mês seguinte");
  });
});
