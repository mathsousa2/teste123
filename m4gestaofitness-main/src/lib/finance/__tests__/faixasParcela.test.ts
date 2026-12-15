// Faixas de valor por NÚMERO DE PARCELA — investimento/financiamento cuja
// parcela não é sempre a mesma (entrada, resíduo, balão).
//
// Caso que originou tudo, medido no banco em 09/09/2026: `extras` e659e644,
// APORTE ACADEMIA ARICANDUVA, Rio das Pedras — 4 × 49.862,81 e uma 5ª de
// 27.158,76. Soma R$ 226.610,00; o modelo antigo diria R$ 249.314,05.
import { describe, it, expect } from "vitest";
import {
  effectiveMonthlyValue, parcelasDoExtra, totalParcelado, saldoParcelado,
  conferirFaixas, lerFaixas, ehParcelado, extrasByRowForMonth, isActiveInMonth,
  type Extra,
} from "../combine";
import { META_CADASTRO, mesclarMeta } from "../meta";

const base = {
  id: "x", unit_id: "rdp", label: "L", notes: null, category: null,
  created_at: "", updated_at: "", updated_by: null,
  end_year: null, end_month: null, installments_total: null, meta: {},
} as unknown as Extra;
const mk = (o: Partial<Extra>): Extra => ({ ...base, ...o }) as Extra;

const P1 = 49862.81;
const P5 = 27158.76;

/** O aporte real: parcela 1 em mai/2026, 5 parcelas, a última de resíduo. */
const aporte = mk({
  kind: "investimento", row_id: "investimentos",
  monthly_value: P1, start_year: 2026, start_month: 4,
  installments_total: 5,
  meta: { faixas: [{ desde: 1, valor: P1 }, { desde: 5, valor: P5 }] },
});

describe("o caso real do aporte", () => {
  it("as quatro primeiras valem a parcela cheia e a quinta o resíduo", () => {
    expect(parcelasDoExtra(aporte).map((p) => p.valor)).toEqual([P1, P1, P1, P1, P5]);
  });

  it("o total do contrato fecha nos R$ 226.610,00 — número redondo do contrato", () => {
    expect(totalParcelado(aporte)).toBe(226610);
  });

  it("o modelo antigo (total × primeira parcela) erra R$ 22.704,05", () => {
    const antigo = 5 * P1;
    expect(Math.round((antigo - totalParcelado(aporte)) * 100) / 100).toBe(22704.05);
  });

  it("cada parcela cai no mês certo, de mai a set/2026", () => {
    expect(parcelasDoExtra(aporte).map((p) => `${p.month}/${p.year}`))
      .toEqual(["4/2026", "5/2026", "6/2026", "7/2026", "8/2026"]);
  });
});

describe("effectiveMonthlyValue — é ele que o DRE chama", () => {
  it("devolve o resíduo no mês da 5ª parcela", () => {
    expect(effectiveMonthlyValue(aporte, 2026, 8)).toBe(P5);
  });

  it("devolve a parcela cheia nos quatro meses anteriores", () => {
    for (const m of [4, 5, 6, 7]) expect(effectiveMonthlyValue(aporte, 2026, m)).toBe(P1);
  });

  it("🔴 sem faixas, nada muda — o cadastro de valor único segue igual", () => {
    const semFaixa = mk({ ...aporte, meta: {} });
    for (const m of [4, 5, 6, 7, 8]) expect(effectiveMonthlyValue(semFaixa, 2026, m)).toBe(P1);
  });

  it("🔴 locação continua lendo `steps` por mês, intocada", () => {
    const loc = mk({
      kind: "locacao", row_id: "aluguel", monthly_value: 1000,
      start_year: 2026, start_month: 0,
      meta: { steps: [{ year: 2026, month: 0, value: 1000 }, { year: 2026, month: 6, value: 1500 }] },
    });
    expect(effectiveMonthlyValue(loc, 2026, 5)).toBe(1000);
    expect(effectiveMonthlyValue(loc, 2026, 6)).toBe(1500);
  });

  it("🔴 uma locação com `steps` reclassificada para investimento NÃO lê os steps como parcela", () => {
    // O `kind` muda neste projeto — o próprio aporte era `financiamento`.
    // Chave distinta é o que impede o leitor de parcela de comer {year,month}.
    const reclassificada = mk({
      kind: "investimento", row_id: "investimentos", monthly_value: 1000,
      start_year: 2026, start_month: 0, installments_total: 12,
      meta: { steps: [{ year: 2026, month: 6, value: 1500 }] },
    });
    expect(effectiveMonthlyValue(reclassificada, 2026, 6)).toBe(1000);
    expect(lerFaixas(reclassificada)).toBeNull();
  });

  it("mês fora do contrato não inventa valor de faixa", () => {
    expect(isActiveInMonth(aporte, 2026, 9)).toBe(false);
  });
});

describe("saldo — soma das abertas, nunca restantes × valor", () => {
  it("em set/2026 o saldo é o resíduo, não a parcela cheia", () => {
    expect(saldoParcelado(aporte, 2026, 8)).toBe(P5);
  });

  it("em ago/2026 são as duas últimas", () => {
    expect(saldoParcelado(aporte, 2026, 7)).toBe(Math.round((P1 + P5) * 100) / 100);
  });

  it("no primeiro mês o saldo é o contrato inteiro", () => {
    expect(saldoParcelado(aporte, 2026, 4)).toBe(totalParcelado(aporte));
  });

  it("depois de quitado o saldo é zero, não negativo", () => {
    expect(saldoParcelado(aporte, 2027, 0)).toBe(0);
  });
});

describe("o DRE recebe o valor da faixa", () => {
  it("set/2026 soma o resíduo na linha de investimentos", () => {
    const { totals } = extrasByRowForMonth([aporte], 2026, 8, "rdp");
    expect(totals.investimentos).toBe(P5);
  });

  it("jul/2026 soma a parcela cheia", () => {
    const { totals } = extrasByRowForMonth([aporte], 2026, 6, "rdp");
    expect(totals.investimentos).toBe(P1);
  });
});

describe("conferirFaixas — a tela tem de dizer a frase, não imprimir um total", () => {
  it("o caso certo fecha", () => {
    expect(conferirFaixas([{ desde: 1, valor: P1 }, { desde: 5, valor: P5 }], 5)).toEqual([]);
  });

  it("faixa além do total de parcelas é recusada", () => {
    expect(conferirFaixas([{ desde: 1, valor: P1 }, { desde: 6, valor: P5 }], 5).join(" "))
      .toContain("fora do contrato");
  });

  it("faixa que não começa na parcela 1 é recusada", () => {
    expect(conferirFaixas([{ desde: 2, valor: P1 }], 5).join(" ")).toContain("parcela 1");
  });

  it("duas faixas na mesma parcela são recusadas", () => {
    expect(conferirFaixas([{ desde: 1, valor: 1 }, { desde: 1, valor: 2 }], 5).join(" "))
      .toContain("Duas faixas");
  });

  it("faixa sem valor é recusada — zero não é «de graça», é «não preenchi»", () => {
    expect(conferirFaixas([{ desde: 1, valor: 0 }], 5).join(" ")).toContain("sem valor");
  });

  it("lista vazia é recusada", () => {
    expect(conferirFaixas([], 5)).toHaveLength(1);
  });
});

describe("arames de tropeço", () => {
  it("🔴 `faixas` é chave do formulário de cadastro — senão desmarcar não apaga", () => {
    // Sem isto, tirar o visto deixa `meta.faixas` vivo no banco e o DRE segue
    // honrando uma faixa que a tela já não mostra.
    expect(META_CADASTRO).toContain("faixas");
    const depois = mesclarMeta({ faixas: [{ desde: 1, valor: 1 }], outra: "x" }, {}, META_CADASTRO);
    expect(depois.faixas).toBeUndefined();
    expect(depois.outra).toBe("x");
  });

  it("só investimento e financiamento contam parcela", () => {
    expect(ehParcelado("investimento")).toBe(true);
    expect(ehParcelado("financiamento")).toBe(true);
    for (const k of ["locacao", "iptu", "despesa", "entrada", "fixa"]) {
      expect(ehParcelado(k)).toBe(false);
    }
  });

  it("faixa sem total de parcelas não produz parcela nenhuma", () => {
    expect(parcelasDoExtra(mk({ ...aporte, installments_total: null }))).toEqual([]);
    expect(totalParcelado(mk({ ...aporte, installments_total: null }))).toBe(0);
  });

  it("faixa fora de ordem no banco é lida ordenada", () => {
    const bagunçado = mk({ ...aporte, meta: { faixas: [{ desde: 5, valor: P5 }, { desde: 1, valor: P1 }] } });
    expect(parcelasDoExtra(bagunçado).map((p) => p.valor)).toEqual([P1, P1, P1, P1, P5]);
  });

  it("entrada maior na parcela 1 também funciona — não é só resíduo no fim", () => {
    const comEntrada = mk({
      kind: "investimento", row_id: "investimentos", monthly_value: 5000,
      start_year: 2026, start_month: 0, installments_total: 4,
      meta: { faixas: [{ desde: 1, valor: 5000 }, { desde: 2, valor: 1000 }] },
    });
    expect(parcelasDoExtra(comEntrada).map((p) => p.valor)).toEqual([5000, 1000, 1000, 1000]);
    expect(totalParcelado(comEntrada)).toBe(8000);
  });
});
