/**
 * O LADO PAGO: a trava contra contagem dupla.
 *
 * A regra que este teste protege: parcela `quitada_antecipado` NÃO entra no
 * "já pago". O dinheiro dela está em `financiamento_amortizacoes.valor_pago`;
 * somar os dois infla o histórico e nunca mais fecha.
 */
import { describe, it, expect } from "vitest";
import { acumularPago, percentualDeJuroPago, percentualDoCompromisso, PAGO_ZERO } from "../pago";
import { conferirPago } from "../ia/invariantes";

const p = (status: string, amort: number, juros: number, mora: number, total: number) => ({
  status, amortizacao: amort, encargos_remuneratorios: juros, encargos_moratorios: mora, total_pago: total,
});

describe("acumularPago", () => {
  it("soma só o que tem status paga", () => {
    const r = acumularPago([
      p("paga", 100, 50, 0, 150),
      p("paga", 200, 80, 5, 285),
      p("a_pagar", 999, 999, 0, 999),
    ]);
    expect(r.parcelasPagas).toBe(2);
    expect(r.pagoPrincipal).toBe(300);
    expect(r.pagoJuros).toBe(130);
    expect(r.pagoMora).toBe(5);
    expect(r.pagoTotal).toBe(435);
  });

  it("ignora parcela comprada por amortização antecipada (sem contagem dupla)", () => {
    const r = acumularPago([p("paga", 100, 50, 0, 150), p("quitada_antecipado", 400, 300, 0, 700)]);
    expect(r.pagoTotal).toBe(150);
    expect(r.parcelasPagas).toBe(1);
  });

  it("trata valor nulo ou não numérico como zero", () => {
    const r = acumularPago([
      { status: "paga", amortizacao: null, encargos_remuneratorios: "abc", encargos_moratorios: undefined, total_pago: "120.50" },
    ]);
    expect(r.pagoPrincipal).toBe(0);
    expect(r.pagoJuros).toBe(0);
    expect(r.pagoTotal).toBeCloseTo(120.5, 2);
  });

  it("sem parcela nenhuma devolve tudo zerado", () => {
    expect(acumularPago([])).toEqual(PAGO_ZERO);
  });
});

describe("percentuais", () => {
  it("percentual de juro pago é juros sobre o total debitado", () => {
    const r = acumularPago([p("paga", 723270.89, 1002011.19, 47.24, 1725329.32)]);
    expect(percentualDeJuroPago(r)).toBeCloseTo(58.08, 1);
  });

  it("percentual do compromisso compara pago com pago + a pagar", () => {
    const r = acumularPago([p("paga", 100, 100, 0, 200)]);
    expect(percentualDoCompromisso(r, 600)).toBeCloseTo(25, 5);
  });

  it("não divide por zero quando nada foi pago", () => {
    expect(percentualDeJuroPago(PAGO_ZERO)).toBe(0);
    expect(percentualDoCompromisso(PAGO_ZERO, 0)).toBe(0);
  });
});

describe("conferirPago", () => {
  it("aceita quando principal + juros + mora fecha com o total", () => {
    expect(conferirPago({ pagoPrincipal: 723270.89, pagoJuros: 1002011.19, pagoMora: 47.24, pagoTotal: 1725329.32 })).toBeNull();
  });

  it("aceita tudo zerado (unidade sem financiamento)", () => {
    expect(conferirPago({ pagoPrincipal: 0, pagoJuros: 0, pagoMora: 0, pagoTotal: 0 })).toBeNull();
  });

  it("acusa quando a soma não bate", () => {
    const inv = conferirPago({ pagoPrincipal: 100, pagoJuros: 50, pagoMora: 0, pagoTotal: 900 });
    expect(inv?.chave).toBe("pago_nao_fecha");
  });
});
