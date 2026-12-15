// TRAVA: mês fechado COM retrato nunca volta ao cálculo vivo.
//
// Se alguém religar o cálculo vivo no mês fechado, este teste quebra — é
// exatamente o silêncio que a tarefa elimina: uma amortização extraordinária
// reescreve `saldo_devedor` e um mês já fechado passaria a mostrar outro número
// para o investidor, retroativamente.
import { describe, it, expect } from "vitest";
import { fonteDaDivida, resumoDoRetrato, type RetratoDividaLinha } from "../dividaCongelada";
import type { ResumoDividaData } from "@/components/finance/ResumoDivida";

const linha = (over: Partial<RetratoDividaLinha> = {}): RetratoDividaLinha => ({
  financiamento_id: "c1",
  label: "FGI 1",
  nro_contrato: "123",
  banco: "Santander",
  titular: "RDP",
  titular_cnpj: null,
  taxa_am: 1.5,
  saldo_devedor: 500_000,
  saldo_devedor_em: "2026-07-31",
  a_pagar_total: 620_000,
  parcela_mes: 20_000,
  amortizacao_mes: 12_000,
  juros_mes: 8_000,
  parcelas_pagas: 10,
  parcelas_total: 48,
  cronograma_importado_em: "2026-07-05",
  mostrar_no_portal: true,
  ...over,
});

const vivoCom = (saldo: number): ResumoDividaData => ({
  contratos: 1,
  saldoTotal: saldo,
  aPagarTotal: 400_000,
  jurosFuturos: 0,
  custoMedioAm: 1.5,
  cetMedioAm: 1.6,
  proximaQuitacao: null,
  parcelaMes: 1,
  amortMes: 1,
  jurosMes: 0,
  jaAmortizado: 0,
  operacoes: 0,
  parcelasEliminadas: 0,
  valorEliminado: 0,
  economia: 0,
  pagoPrincipal: 100,
  pagoJuros: 50,
  pagoMora: 0,
  pagoTotal: 150,
  parcelasPagas: 3,
});

describe("retrato da dívida no mês fechado", () => {
  it("amortização posterior não muda o número do mês fechado", () => {
    const retrato = [linha()];
    const antes = fonteDaDivida({ fechado: true, retrato, vivo: vivoCom(500_000), year: 2026, month: 6 });
    // Amortizou R$ 170 mil depois do fechamento: o cálculo vivo cai.
    const depois = fonteDaDivida({ fechado: true, retrato, vivo: vivoCom(330_000), year: 2026, month: 6 });

    expect(antes.origem).toBe("retrato");
    expect(depois.origem).toBe("retrato");
    expect(depois.data?.saldoTotal).toBe(500_000);
    expect(depois.data?.saldoTotal).toBe(antes.data?.saldoTotal);
    expect(depois.data?.aPagarTotal).toBe(620_000);
    expect(depois.aviso).toBe(
      "Retrato do fechamento de Julho/2026 — não muda com amortizações posteriores.",
    );
  });

  it("contrato fora do portal não entra na soma que o investidor vê", () => {
    const retrato = [linha(), linha({ financiamento_id: "c2", saldo_devedor: 100_000, mostrar_no_portal: false })];
    const f = fonteDaDivida({ fechado: true, retrato, vivo: null, year: 2026, month: 6 });
    expect(f.data?.contratos).toBe(1);
    expect(f.data?.saldoTotal).toBe(500_000);
  });

  it("mês fechado sem retrato cai no cálculo vivo, com aviso", () => {
    const f = fonteDaDivida({ fechado: true, retrato: [], vivo: vivoCom(330_000), year: 2026, month: 5 });
    expect(f.origem).toBe("vivo");
    expect(f.data?.saldoTotal).toBe(330_000);
    expect(f.aviso).toBe("Mês fechado antes do retrato existir — número calculado agora.");
  });

  it("mês aberto continua vivo e sem rótulo", () => {
    const f = fonteDaDivida({ fechado: false, retrato: [linha()], vivo: vivoCom(330_000), year: 2026, month: 7 });
    expect(f.origem).toBe("vivo");
    expect(f.data?.saldoTotal).toBe(330_000);
    expect(f.aviso).toBeNull();
  });

  it("soma do retrato: juros futuros e taxa média saem do próprio retrato", () => {
    const r = resumoDoRetrato([
      linha(),
      linha({ financiamento_id: "c2", saldo_devedor: 500_000, a_pagar_total: 580_000, taxa_am: 1.1, parcela_mes: 10_000, amortizacao_mes: 7_000, juros_mes: 3_000 }),
    ]);
    expect(r.saldoTotal).toBe(1_000_000);
    expect(r.aPagarTotal).toBe(1_200_000);
    expect(r.jurosFuturos).toBe(200_000);
    expect(r.custoMedioAm).toBeCloseTo(1.3, 10);
    expect(r.parcelaMes).toBe(30_000);
    expect(r.jurosMes).toBe(11_000);
  });
});
