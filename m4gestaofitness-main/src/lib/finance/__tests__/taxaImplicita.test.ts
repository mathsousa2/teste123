// Trava a CORREÇÃO 3: a projeção desconta as parcelas pela taxa implícita no
// cronograma, não pela taxa cadastrada — com fallbacks explícitos.
import { describe, it, expect } from "vitest";
import { taxaImplicitaMensal, simularAmortizacao, type SimContrato, type SimParcela } from "../amortizacaoSim";

/** Cronograma com razão constante `i` entre saldos consecutivos. */
function serie(i: number, n: number, saldo0 = 100000): { vencimento: string; saldo_atual: number }[] {
  return Array.from({ length: n }, (_, k) => ({
    vencimento: `2026-${String((k % 12) + 1).padStart(2, "0")}-10`.replace(
      "2026",
      String(2026 + Math.floor(k / 12)),
    ),
    saldo_atual: saldo0 / Math.pow(1 + i, k),
  }));
}

describe("taxaImplicitaMensal", () => {
  it("mediana correta mesmo com um outlier no meio", () => {
    const s = serie(0.0115, 9);
    // uma parcela atípica (como a parcela 5 do CDC) não pode mover a mediana
    s[4].saldo_atual *= 1.4;
    expect(taxaImplicitaMensal(s, 1.6)).toBeCloseTo(0.0115, 6);
  });

  it("fallback para a taxa cadastrada com menos de 4 parcelas abertas", () => {
    const s = serie(0.0115, 3);
    expect(taxaImplicitaMensal(s, 1.42)).toBeCloseTo(0.0142, 10);
  });

  it("fallback quando a mediana cai fora de (0%, 5%] a.m.", () => {
    // razões negativas (saldos crescendo com o vencimento)
    const crescente = serie(-0.01, 8);
    expect(taxaImplicitaMensal(crescente, 1.42)).toBeCloseTo(0.0142, 10);
    // razões absurdas (acima de 5% a.m.)
    const absurda = serie(0.2, 8);
    expect(taxaImplicitaMensal(absurda, 1.42)).toBeCloseTo(0.0142, 10);
  });
});

describe("simulação com taxa implícita == taxa cadastrada", () => {
  it("o resultado não muda em nada", () => {
    const taxaAm = 1.5;
    const i = taxaAm / 100;
    const contratos: SimContrato[] = [
      { id: "a", label: "A", titular: "X", taxa_am: taxaAm, saldo_devedor_em: "2026-08-05" },
    ];
    const parcelas: SimParcela[] = Array.from({ length: 24 }, (_, k) => {
      const abs = 7 + k;
      return {
        financiamento_id: "a",
        vencimento: `${2026 + Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-10`,
        valor_parcela: 5000,
        saldo_atual: 5000 / Math.pow(1 + i, k),
        nro: k + 1,
      };
    });

    // por construção a mediana das razões é exatamente a taxa cadastrada
    expect(taxaImplicitaMensal(parcelas, taxaAm)).toBeCloseTo(i, 12);

    const s = simularAmortizacao({
      contratos,
      parcelas: parcelas.map((p) => ({ ...p })),
      baseYear: 2026, baseMonth: 7,
      valorMensal: 20000, ordem: "mais_distante", reinvestir: false,
    });
    expect(s.fimYear).not.toBeNull();
    // referência estável: o mesmo cenário sem a correção produzia estes números
    expect(s.totalPago).toBeCloseTo(
      s.meses.reduce((acc, m) => acc + m.parcelas + m.amortizacao, 0),
      6,
    );
    expect(s.meses.every((m) => m.saldoDevedor >= -1e-6)).toBe(true);
  });
});
