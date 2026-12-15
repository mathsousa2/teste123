import { describe, expect, it } from "vitest";
import type { Extra } from "./combine";
import { montarOcupacao, type ImovelOcupacao } from "./ocupacao";

const ex = (p: Partial<Extra>): Extra =>
  ({ id: "x", unit_id: "rdp", kind: "fixa", row_id: "", label: "", monthly_value: 0, installments_total: null, start_year: 2026, start_month: 0, end_year: null, end_month: null, meta: {}, imovel_id: null, ...p }) as unknown as Extra;

const academia: ImovelOcupacao = { id: "A", nome: "Academia", principal: true, regime: "aluguel", status: null, endereco: null, areaConstruidaM2: 1651, acordo: ["imovel_locacao", "imovel_iptu"] };
const estac: ImovelOcupacao = { id: "E", nome: "Estacionamento", principal: false, regime: null, status: null, endereco: null, areaConstruidaM2: null, acordo: ["imovel_locacao"] };

// Números cadastrados em Rio das Pedras (medidos 10/12/2026).
const extras = [
  ex({ id: "la", kind: "locacao", row_id: "aluguel", imovel_id: "A", monthly_value: 38000 as never, start_year: 2024, start_month: 11, end_year: 2029, end_month: 10 }),
  ex({ id: "le", kind: "locacao", row_id: "aluguel", imovel_id: "E", monthly_value: 12000 as never, start_year: 2026, start_month: 2, end_year: 2036, end_month: 1, meta: { steps: [{ year: 2026, month: 2, value: 10000 }, { year: 2027, month: 2, value: 12000 }] } as never }),
  ex({ id: "ia", kind: "iptu", row_id: "iptu", imovel_id: "A", monthly_value: 11857.57 as never, installments_total: 10, start_month: 1, meta: { ano: 2026, modo: "parcelada", dueDay: 20, totalValue: 118575.7 } as never }),
  ex({ id: "ie", kind: "iptu", row_id: "iptu", imovel_id: "E", monthly_value: 1558 as never, installments_total: 10, start_month: 1, meta: { ano: 2026, modo: "parcelada", dueDay: 15, totalValue: 15580 } as never }),
  ex({ id: "f", kind: "fixa", row_id: "evo", monthly_value: 880 as never }),
];
const utilidades = [
  { anchor_row_id: "energia", source_extra_id: "le", name: "Energia (ESTACIONAMENTO)", active_until_year: null, active_until_month: null },
  { anchor_row_id: "agua", source_extra_id: "le", name: "Água (ESTACIONAMENTO)", active_until_year: null, active_until_month: null },
];

describe("Despesas de Ocupação por imóvel", () => {
  const { cartoes, semImovel } = montarOcupacao([academia, estac], extras, utilidades, 2026, 11);
  const [a, e] = cartoes;

  it("soma aluguel do mês + IPTU do ano ÷ 12 e dá o custo por m² só com área", () => {
    expect(a.aluguelMes).toBe(38000);
    expect(a.iptuAno).toBeCloseTo(118575.7);
    expect(a.porMes).toBeCloseTo(38000 + 118575.7 / 12);
    expect(a.porM2).toBeCloseTo(a.porMes / 1651);
    expect(e.aluguelMes).toBe(10000); // escalonado: 12 mil só a partir de mar/2027
    expect(e.porM2).toBeNull();
  });

  it("energia/água: conta própria pela locação, senão a linha principal; seguro e Acordo dizem o que falta", () => {
    expect(a.linhas.find((l) => l.chave === "energia")?.detalhe).toMatch(/^Linha principal/);
    expect(e.linhas.find((l) => l.chave === "agua")?.detalhe).toMatch(/Água \(ESTACIONAMENTO\)/);
    expect(e.linhas.find((l) => l.chave === "iptu")?.noAcordo).toBe(false);
    expect(a.linhas.find((l) => l.chave === "seguros")).toMatchObject({ valor: null, noAcordo: false });
    expect(a.linhas.some((l) => l.chave === "condominio")).toBe(false);
    expect(semImovel).toHaveLength(0);
  });
});
