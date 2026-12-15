// Auditoria dos LANÇAMENTOS/DRE — trava as correções C1, C2, M2/M6/M7, M9 e M10.
import { describe, it, expect } from "vitest";
import { extrasByRowForMonth, combineEntries, type Extra } from "../combine";
import { calcMonth, customActive, activeCustomRows, LINHAS_CALCULADAS } from "../schema";
import { planSetFixed, planUnfix } from "../fixedPlan";
import { LINHAS_SO_CRONOGRAMA } from "../entries.functions";

const base = {
  id: "x", unit_id: "u1", label: "L", notes: null, category: null,
  created_at: "", updated_at: "", updated_by: null,
  end_year: null, end_month: null, installments_total: null, meta: {},
} as unknown as Extra;

const mk = (o: Partial<Extra>): Extra => ({ ...base, ...o }) as Extra;

describe("M10 — despesa fixa nunca soma duas vigências no mesmo mês", () => {
  it("vence a vigência de início mais recente", () => {
    const extras = [
      mk({ id: "a", kind: "fixa", row_id: "aluguel", monthly_value: 1000, start_year: 2025, start_month: 0 }),
      mk({ id: "b", kind: "fixa", row_id: "aluguel", monthly_value: 1500, start_year: 2026, start_month: 0 }),
    ];
    const ex = extrasByRowForMonth(extras, 2026, 3, "u1");
    expect(ex.fixed["aluguel"]).toBe(1500);
  });

  it("planSetFixed encerra as antigas e reaproveita a do próprio mês", () => {
    const plano = planSetFixed(
      [
        { id: "a", start_year: 2025, start_month: 0, end_year: null, end_month: null },
        { id: "b", start_year: 2026, start_month: 3, end_year: null, end_month: null },
      ],
      2026, 3,
    );
    expect(plano.updateId).toBe("b");
    expect(plano.closeIds).toEqual(["a"]);
    expect(plano.closeAt).toEqual({ year: 2026, month: 2 });
    expect(plano.insert).toBe(false);
  });

  it("planSetFixed apaga duplicatas que começam no mesmo mês", () => {
    const plano = planSetFixed(
      [
        { id: "a", start_year: 2026, start_month: 3, end_year: null, end_month: null },
        { id: "b", start_year: 2026, start_month: 3, end_year: null, end_month: null },
      ],
      2026, 3,
    );
    expect(plano.updateId).toBe("b");
    expect(plano.deleteIds).toEqual(["a"]);
    expect(plano.insert).toBe(false);
  });

  it("planUnfix apaga a do mês e encerra as anteriores", () => {
    const plano = planUnfix(
      [
        { id: "a", start_year: 2025, start_month: 0, end_year: null, end_month: null },
        { id: "b", start_year: 2026, start_month: 3, end_year: null, end_month: null },
      ],
      2026, 3,
    );
    expect(plano.deleteIds).toEqual(["b"]);
    expect(plano.closeIds).toEqual(["a"]);
  });
});

describe("C1 — parcelas do cronograma são sintéticas e só aparecem nos totais", () => {
  // Desde 15/09/2026 a parcela de 5.000 vira DUAS sintéticas (extras.server.ts): `principal` (caixa) e `juros_fin` (financeiro).
  const extras = [
    mk({ id: "s-p", kind: "financiamento", row_id: "principal", monthly_value: 3800,
         start_year: 2026, start_month: 3, meta: { synthetic: true } }),
    mk({ id: "s-j", kind: "financiamento", row_id: "juros_fin", monthly_value: 1200,
         start_year: 2026, start_month: 3, meta: { synthetic: true } }),
    mk({ id: "d", kind: "despesa", row_id: "ocup", monthly_value: 300,
         start_year: 2026, start_month: 3 }),
  ];
  it("ex.items não traz a parcela, mas ex.totals traz", () => {
    const ex = extrasByRowForMonth(extras, 2026, 3, "u1");
    expect(ex.totals["principal"]).toBe(3800);
    expect(ex.totals["juros_fin"]).toBe(1200);
    expect(ex.items.some((e) => e.row_id === "principal" || e.row_id === "juros_fin")).toBe(false);
    expect(ex.synthetic).toHaveLength(2);
  });
  it("somar por ex.items ignoraria a parcela — por isso lemos dos totais", () => {
    const ex = extrasByRowForMonth(extras, 2026, 3, "u1");
    const porItems = ex.items.reduce((s, e) => s + Number(e.monthly_value), 0);
    expect(porItems).toBe(300);
  });
});

describe("C2 — consolidado combina por unidade antes de somar", () => {
  const extras = [
    mk({ id: "f1", unit_id: "u1", kind: "fixa", row_id: "aluguel", monthly_value: 1000,
         start_year: 2026, start_month: 0 }),
    mk({ id: "f2", unit_id: "u2", kind: "fixa", row_id: "aluguel", monthly_value: 2000,
         start_year: 2026, start_month: 0 }),
  ];
  // u1 digitou o aluguel do mês; u2 não digitou (usa a fixa).
  const byUnit = { u1: { aluguel: 900 }, u2: {} as Record<string, number> };

  it("agregado errado (fixa aplicada sobre o total) perderia a fixa de u2", () => {
    const exTudo = extrasByRowForMonth(extras, 2026, 3, null);
    const total = { aluguel: 900 };
    const errado = combineEntries(total, exTudo.totals, exTudo.fixed);
    expect(errado["aluguel"]).toBe(900); // fixa descartada — o bug
  });

  it("agregado por unidade soma 900 + 2000", () => {
    let out = 0;
    for (const uid of ["u1", "u2"]) {
      const ex = extrasByRowForMonth(extras, 2026, 3, uid);
      const c = combineEntries(byUnit[uid as "u1"], ex.totals, ex.fixed);
      out += c["aluguel"] ?? 0;
    }
    expect(out).toBe(2900);
  });
});

describe("M9 — custom rows expiram", () => {
  const cr = { id: "c1", group_id: "ocup", name: "Extra", active_until_year: 2026, active_until_month: 5 };
  it("customActive respeita o mês limite", () => {
    expect(customActive(cr, 2026, 5)).toBe(true);
    expect(customActive(cr, 2026, 6)).toBe(false);
    expect(customActive(cr, 2027, 0)).toBe(false);
    expect(customActive({ ...cr, active_until_year: null, active_until_month: null }, 2030, 11)).toBe(true);
  });
  it("activeCustomRows filtra e o total do mês seguinte não conta a linha", () => {
    const entries = { c1: 500 };
    const dentro = calcMonth(entries, 5, activeCustomRows([cr], 2026, 5));
    const fora = calcMonth(entries, 6, activeCustomRows([cr], 2026, 6));
    expect(dentro.byGroup["ocup"]).toBe(500);
    expect(fora.byGroup["ocup"] ?? 0).toBe(0);
  });
});

describe("M2/M6/M7 — invariantes de calcMonth (a fórmula nova, D3 de 15/09/2026)", () => {
  // A parcela de 7.000 do teste antigo (`emprestimos`) desdobrada em juros 1.200 + principal 5.800;
  // `aportes` entra para provar que a linha `entrada` do caixa soma com sinal contrário.
  const entries = {
    vendas: 100000, salarios: 20000, aluguel: 5000,
    investimentos: 3000, juros_fin: 1200, principal: 5800, amortizacao_extra: 9000, aportes: 2000,
  };
  it("investimentos (CAPEX) NÃO entra em despesaTotal nem no resultado", () => {
    const s = calcMonth(entries, 3, []);
    const semCapex = calcMonth({ ...entries, investimentos: 0 }, 3, []);
    expect(s.despesaTotal).toBe(semCapex.despesaTotal);
    expect(s.resultado).toBe(semCapex.resultado);
    expect(s.despesaTotal).toBe(25000 + 1200); // fixos + juros; nem os 3.000 de CAPEX, nem o principal
    expect(s.resultado).toBe(100000 - (25000 + 1200));
    expect(s.despesaTotal).toBe(s.receitaBruta - s.resultado); // D3: UMA fórmula
  });
  it("juros_fin entra no resultado (financeiro) e no despesaTotal; principal não entra em nenhum dos dois", () => {
    const s = calcMonth(entries, 3, []);
    expect(s.financeiro).toBe(1200); // só juros: sem principal, sem CAPEX, sem amortização
    expect(s.resultado).toBe(s.ebit - s.financeiro);
    const fatias = s.deducoes + s.variaveis + s.fixos + s.da + s.financeiro;
    expect(fatias).toBeCloseTo(s.despesaTotal, 6);
    const semPrincipal = calcMonth({ ...entries, principal: 0 }, 3, []);
    expect(semPrincipal.resultado).toBe(s.resultado);
    expect(semPrincipal.despesaTotal).toBe(s.despesaTotal);
  });
  it("abaixoDaLinha = principal + amortização extra + investimentos − aportes, e fica fora do resultado", () => {
    const s = calcMonth(entries, 3, []);
    expect(s.abaixoDaLinha).toBe(5800 + 9000 + 3000 - 2000);
    expect(s.byGroup["caixa"]).toBe(s.abaixoDaLinha);
    expect(s.ebitda).toBe(100000 - 25000);
    expect(s.resultado).toBe(100000 - (25000 + 1200)); // nada do caixa mexe aqui
    expect(s.margem).toBeCloseTo(73.8, 6); // sobre a receita líquida (D4)
  });
});

describe("M8 — linhas calculadas recusam lançamento manual", () => {
  it("a lista cobre juros e principal do financiamento e a amortização extraordinária", () => {
    expect([...LINHAS_SO_CRONOGRAMA]).toEqual(["juros_fin", "principal", "amortizacao_extra"]);
    expect(LINHAS_SO_CRONOGRAMA).toBe(LINHAS_CALCULADAS); // apelido, não cópia (§2.1)
  });
});
