import { describe, expect, it } from "vitest";
import { cadastroDoCarne, lerCarne, type CampoCarne } from "./iptuAConfirmar";

// Carnê de Aricanduva (Academia), IPTU 2025, como o Acordo leu (medido 10/12/2026).
const ari: CampoCarne[] = [
  { campo: "exercicio", valor: "2025", valorNum: 2025, conferido: true },
  { campo: "total_a_pagar", valor: "69.746,00", valorNum: 69746, conferido: false },
  { campo: "vencimento_primeira", valor: "09/05/2025", valorNum: null, conferido: false },
  { campo: "notificacao_numero", valor: "02", valorNum: null, conferido: false },
];
const alvo = { unitId: "ari", imovelId: "i1", imovelNome: "Academia", contratoId: "c1" };

describe("IPTU a confirmar", () => {
  it("lê exercício, total, 1º vencimento e notificação do carnê", () => {
    expect(lerCarne(ari)).toEqual({ exercicio: 2025, total: 69746, totalConferido: false, vencimento1: "2025-05-09", notificacao: "02" });
    expect(lerCarne(ari.filter((c) => c.campo !== "total_a_pagar"))).toBeNull();
  });

  it("monta o mesmo cadastro do formulário: à vista no mês do vencimento; parcelado com as parcelas digitadas", () => {
    const c = lerCarne(ari)!;
    expect(cadastroDoCarne(c, alvo, { modo: "avista" })).toMatchObject({ monthly_value: 69746, start_year: 2025, start_month: 4, end_month: 4, installments_total: 1, meta: { ano: 2025, dueDay: 9, nl: "02", totalValue: 69746 } });
    expect(cadastroDoCarne(c, alvo, { modo: "parcelada", parcelas: 10 })).toMatchObject({ monthly_value: 6974.6, installments_total: 10, end_year: null });
    expect(() => cadastroDoCarne(c, alvo, { modo: "parcelada", parcelas: 0 })).toThrow();
  });
});
