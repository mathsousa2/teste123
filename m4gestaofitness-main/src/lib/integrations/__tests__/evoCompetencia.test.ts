import { describe, expect, it } from "vitest";
import { agregarDump, janelaCompetencia, paraTimestampSp, FUSO_EVO } from "../evoCompetencia";

/**
 * A leva 2a da DRE por natureza: o importador do EVO passa a andar por
 * COMPETÊNCIA (regime A, 15/09/2026). Estes arames medem o módulo puro — fuso,
 * janela do mês e a agregação que decide o que é venda, dedução e nada.
 */

describe("paraTimestampSp — o EVO manda hora local sem fuso", () => {
  it("carimba −03:00 na hora local sem fuso (o Brasil não tem horário de verão desde 2019)", () => {
    expect(FUSO_EVO).toBe("-03:00");
    expect(paraTimestampSp("2026-08-19T12:24:48")).toBe("2026-08-19T12:24:48-03:00");
    expect(paraTimestampSp("2026-08-19T00:00:00")).toBe("2026-08-19T00:00:00-03:00");
    expect(paraTimestampSp("2026-08-19T12:24")).toBe("2026-08-19T12:24-03:00");
    expect(paraTimestampSp("2026-08-19T12:24:48.123")).toBe("2026-08-19T12:24:48.123-03:00");
  });
  it("não mexe no que já tem fuso", () => {
    expect(paraTimestampSp("2026-08-19T15:24:48Z")).toBe("2026-08-19T15:24:48Z");
    expect(paraTimestampSp("2026-08-19T12:24:48-03:00")).toBe("2026-08-19T12:24:48-03:00");
    expect(paraTimestampSp("2026-08-19T12:24:48+00:00")).toBe("2026-08-19T12:24:48+00:00");
  });
  it("só a data vira meia-noite de São Paulo; vazio e nulo viram null", () => {
    expect(paraTimestampSp("2026-08-19")).toBe("2026-08-19T00:00:00-03:00");
    expect(paraTimestampSp("")).toBeNull();
    expect(paraTimestampSp(null)).toBeNull();
    expect(paraTimestampSp(undefined)).toBeNull();
  });
  it("a meia-noite local carimbada NÃO cai no dia anterior quando o Postgres a lê", () => {
    // o defeito medido em 15/09: «2026-08-19T00:00:00» lido como UTC virava 18/08 21:00 em São Paulo
    const d = new Date(paraTimestampSp("2026-08-19T00:00:00")!);
    expect(d.toISOString()).toBe("2026-08-19T03:00:00.000Z");
    expect(d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })).toBe("19/08/2026");
  });
});

describe("janelaCompetencia — datas civis para a API, instantes UTC para o banco", () => {
  it("agosto/2026 (mês base zero = 7)", () => {
    const j = janelaCompetencia(2026, 7);
    expect(j.start).toBe("2026-08-01");
    expect(j.end).toBe("2026-08-31");
    expect(j.iniIso).toBe("2026-08-01T03:00:00.000Z"); // meia-noite de São Paulo
    expect(j.fimIso).toBe("2026-09-01T03:00:00.000Z");
  });
  it("dezembro vira o ano na ponta de cima; fevereiro bissexto tem 29", () => {
    const dez = janelaCompetencia(2026, 11);
    expect(dez.end).toBe("2026-12-31");
    expect(dez.fimIso).toBe("2027-01-01T03:00:00.000Z");
    const fev = janelaCompetencia(2028, 1);
    expect(fev.end).toBe("2028-02-29");
  });
  it("a janela do banco é [ini, fim): a última hora do mês está dentro, a meia-noite seguinte fora", () => {
    const j = janelaCompetencia(2026, 7);
    const ultimaHora = new Date(paraTimestampSp("2026-08-31T23:59:59")!).toISOString();
    const primeiraDoSeguinte = new Date(paraTimestampSp("2026-09-01T00:00:00")!).toISOString();
    expect(ultimaHora >= j.iniIso && ultimaHora < j.fimIso).toBe(true);
    expect(primeiraDoSeguinte < j.fimIso).toBe(false);
  });
});

describe("agregarDump — regime A: o que o mês vendeu, cancelado fora, não recebido é inadimplência", () => {
  // números escolhidos à mão: 3 recebidos (100 + 200 + 40), 1 em aberto (150, Balance due),
  // 2 cancelados (300 pago e 50 não pago), 1 Sales credit (fora), 1 forma desconhecida
  const rows = [
    { payment_type: "Credit card", amount: 100, amount_paid: 98, status: "received", cancellation_date: null },
    { payment_type: "Debit card", amount: 200, amount_paid: 198.5, status: "received", cancellation_date: null },
    { payment_type: "Cash", amount: 40, amount_paid: 40, status: "received", cancellation_date: null },
    { payment_type: "Balance due", amount: 150, amount_paid: 0, status: "Expired", cancellation_date: null },
    { payment_type: "Credit card", amount: 300, amount_paid: 294, status: "Canceled", cancellation_date: "2026-08-20T10:00:00" },
    { payment_type: "Credit card", amount: 50, amount_paid: 0, status: "received", cancellation_date: "2026-08-21T10:00:00" },
    { payment_type: "Sales credit", amount: 80, amount_paid: 80, status: "received", cancellation_date: null },
    { payment_type: "Voucher", amount: 70, amount_paid: 70, status: "received", cancellation_date: null },
  ];
  const ag = agregarDump(rows);

  it("vendas = bruto dos não cancelados com destino de linha: recebidos E em aberto", () => {
    expect(ag.lineTotals.vendas).toBe(100 + 200 + 40 + 150);
    expect(ag.lineTotals.gympass).toBe(0);
    expect(ag.lineTotals.totalpass).toBe(0);
  });
  it("inadimplência = o que é venda do mês e não foi recebido", () => {
    expect(ag.inadimplencia).toBe(150);
  });
  it("a taxa é bruto − pago SÓ dos recebidos que viram faturamento", () => {
    expect(ag.totalFees).toBeCloseTo(2 + 1.5 + 0, 10);
  });
  it("cancelado fica fora de tudo e é contado à parte (com o que já tinha sido pago)", () => {
    expect(ag.cancelados).toEqual({ count: 2, gross: 350, pago: 294 });
    expect(ag.count).toBe(6);
    // cancelado por `cancellation_date` OU por status
    expect(agregarDump([{ payment_type: "Credit card", amount: 10, amount_paid: 10, status: "received", cancellation_date: "x" }]).lineTotals.vendas).toBe(0);
    expect(agregarDump([{ payment_type: "Credit card", amount: 10, amount_paid: 10, status: "Canceled", cancellation_date: null }]).lineTotals.vendas).toBe(0);
  });
  it("forma fora (Sales credit) e desconhecida (Voucher) não entram em linha nenhuma, mas aparecem por forma", () => {
    expect(ag.byType.get("Sales credit")).toEqual({ paymentType: "Sales credit", count: 1, gross: 80, cancelados: 0 });
    expect(ag.byType.get("Voucher")).toEqual({ paymentType: "Voucher", count: 1, gross: 70, cancelados: 0 });
    expect(ag.byType.get("Credit card")).toEqual({ paymentType: "Credit card", count: 1, gross: 100, cancelados: 2 });
  });
  it("mês vazio devolve zeros, sem NaN", () => {
    const z = agregarDump([]);
    expect(z.lineTotals).toEqual({ vendas: 0, gympass: 0, totalpass: 0 });
    expect(z.inadimplencia).toBe(0);
    expect(z.totalFees).toBe(0);
    expect(z.cancelados).toEqual({ count: 0, gross: 0, pago: 0 });
    expect(z.count).toBe(0);
  });
  it("a régua da competência de ago/26 (RDP, medida em 15/09): líquido = recebido + não recebido", () => {
    // 240.207,89 bruto − 24.257,30 cancelados = 215.950,59 = 205.713,29 recebidos + 10.237,30 em aberto
    const ago = [
      { payment_type: "Credit card", amount: 205713.29, amount_paid: 201599.02, status: "received", cancellation_date: null },
      { payment_type: "Balance due", amount: 10237.3, amount_paid: 0, status: "Expired", cancellation_date: null },
      { payment_type: "Credit card", amount: 24257.3, amount_paid: 23272.94, status: "Canceled", cancellation_date: "2026-08-30T00:00:00" },
    ];
    const a = agregarDump(ago);
    expect(a.lineTotals.vendas).toBeCloseTo(215950.59, 2);
    expect(a.inadimplencia).toBeCloseTo(10237.3, 2);
    expect(a.cancelados.gross).toBeCloseTo(24257.3, 2);
    expect(a.lineTotals.vendas - a.inadimplencia).toBeCloseTo(205713.29, 2);
  });
});
