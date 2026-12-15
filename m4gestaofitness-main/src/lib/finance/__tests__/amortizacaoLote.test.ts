import { describe, it, expect } from "vitest";
import { distribuirOrcamento } from "../amortizacaoLote";

const parcela = (nro: number, saldo: number, venc: string) => ({
  id: `p${nro}-${venc}`, financiamento_id: "", nro, vencimento: venc,
  valor_parcela: saldo * 1.2, saldo_atual: saldo, status: "a_pagar",
}) as never;

describe("distribuirOrcamento", () => {
  const contratos = [
    { id: "A", taxa_am: 0, saldo_devedor_em: "2026-01-01" },
    { id: "B", taxa_am: 0, saldo_devedor_em: "2026-01-01" },
  ];
  const parcelasPorContrato = {
    // A: a mais distante é cara (900); B tem parcelas baratas (100)
    A: [parcela(1, 100, "2026-02-01"), parcela(2, 900, "2027-01-01")],
    B: [parcela(1, 100, "2026-03-01"), parcela(2, 100, "2026-04-01")],
  } as never;

  it("não para na primeira candidata que não cabe — segue para as próximas", () => {
    const r = distribuirOrcamento({
      contratos, parcelasPorContrato, orcamento: 300, ordem: "mais_distante",
      dataPagamento: "2026-01-01",
    });
    // a candidata do topo (A/900) não cabe; em vez de encerrar, compra as
    // duas parcelas de 100 do contrato B
    expect(r.parcelas).toBe(2);
    expect(r.alocado).toBeCloseTo(200, 2);
    // a sobra restante (100) é menor que a única candidata viva (A/900)
    expect(r.menorCustoRestante).toBeCloseTo(900, 2);
    expect(r.sobra).toBeLessThan(r.menorCustoRestante as number);
  });

  it("não deixa sobra evitável: a sobra é sempre menor que a parcela restante mais barata", () => {
    const r = distribuirOrcamento({
      contratos, parcelasPorContrato, orcamento: 350, ordem: "maior_taxa",
      dataPagamento: "2026-01-01",
    });
    expect(r.menorCustoRestante).not.toBeNull();
    expect(r.sobra).toBeLessThan(r.menorCustoRestante as number);
  });
});
