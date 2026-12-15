import { describe, expect, it } from "vitest";
import {
  categorizar,
  confirmacaoGasto,
  lerData,
  lerDescricao,
  lerForma,
  lerGasto,
  lerValor,
  mesAnterior,
  nomeMes,
  numeroBr,
  reais,
  resumoDoMes,
  textoResumoGastos,
  limitesDoMes,
  categoriaValida,
} from "../despesas";

const HOJE = "2026-12-06"; // domingo

describe("valor", () => {
  it.each([
    ["gastei 20 em sorvete", 2000],
    ["gastei 20$ em sorvete", 2000],
    ["gastei R$ 20 em sorvete", 2000],
    ["gastei R$20", 2000],
    ["gastei 20 reais em sorvete", 2000],
    ["uber 32,50", 3250],
    ["uber 32.50", 3250],
    ["paguei 1.200,00 de aluguel", 120000],
    ["paguei 1.200 de aluguel", 120000],
    ["paguei R$ 150 de luz", 15000],
    ["almoço 45 no cartão", 4500],
    ["comprei 2 cafés por 15", 1500],
    ["dia 3 paguei 80 de internet", 8000],
    ["03/12 farmácia 37,90", 3790],
    ["aluguel 2 mil", 200000],
    ["estacionamento 2h 18 reais", 1800],
  ])("%s → %i", (frase, centavos) => {
    expect(lerValor(frase)).toBe(centavos);
  });

  it("sem número não há valor", () => {
    expect(lerValor("gastei com sorvete")).toBeNull();
    expect(lerGasto("comprei sorvete", HOJE)).toBeNull();
  });

  it("números brasileiros", () => {
    expect(numeroBr("1.234,56")).toBe(1234.56);
    expect(numeroBr("1,5")).toBe(1.5);
    expect(numeroBr("abc")).toBeNull();
  });
});

describe("descrição", () => {
  it.each([
    ["gastei 20 em sorvete", "sorvete"],
    ["paguei R$ 150 de luz", "luz"],
    ["uber 32,50", "uber"],
    ["almoço 45 no cartão", "almoço"],
    ["ontem gastei 60 no mercado no pix", "mercado"],
    ["gastei 30 de gasolina sexta", "gasolina"],
    ["comprei um tênis por 300 no crédito", "tênis"],
  ])("%s → %s", (frase, desc) => {
    expect(lerDescricao(frase)).toBe(desc);
  });
});

describe("categoria", () => {
  it.each([
    ["sorvete", "Alimentação"],
    ["almoço", "Alimentação"],
    ["mercado", "Alimentação"],
    ["uber", "Transporte"],
    ["gasolina", "Transporte"],
    ["luz", "Casa"],
    ["aluguel", "Casa"],
    ["farmácia", "Saúde"],
    ["cinema", "Lazer"],
    ["netflix", "Assinaturas"], // 06/12: streaming saiu de Lazer
    ["curso de inglês", "Educação"],
    ["tênis", "Compras"],
    ["presente da Ana", "Compras"],
    ["doação", "Outros"],
  ])("%s → %s", (desc, cat) => {
    expect(categorizar(desc)).toBe(cat);
  });

  it("não casa pedaço de palavra («bar» em «barbeiro» é Compras)", () => {
    expect(categorizar("barbeiro")).toBe("Compras");
    expect(categorizar("luzes da árvore")).toBe("Casa");
  });

  it("aceita o nome sem acento e sem caixa", () => {
    expect(categoriaValida("alimentacao")).toBe("Alimentação");
    expect(categoriaValida("Viagem")).toBeNull();
  });
});

describe("data", () => {
  it("hoje por padrão; ontem; anteontem", () => {
    expect(lerData("gastei 20 em sorvete", HOJE)).toBe(HOJE);
    expect(lerData("ontem gastei 20", HOJE)).toBe("2026-12-05");
    expect(lerData("anteontem uber 30", HOJE)).toBe("2026-12-04");
  });
  it("dia da semana é o mais recente", () => {
    expect(lerData("sexta jantei 90", HOJE)).toBe("2026-12-04");
    expect(lerData("segunda-feira farmácia 20", HOJE)).toBe("2026-11-30");
    expect(lerData("domingo pizza 50", HOJE)).toBe(HOJE);
  });
  it("«dia N» e «dd/mm» nunca caem no futuro", () => {
    expect(lerData("dia 3 internet 80", HOJE)).toBe("2026-12-03");
    expect(lerData("dia 20 luz 150", HOJE)).toBe("2026-11-20");
    expect(lerData("28/11 cinema 40", HOJE)).toBe("2026-11-28");
    expect(lerData("25/12 presente 40", HOJE)).toBe("2025-12-25");
  });
});

describe("forma de pagamento", () => {
  it.each([
    ["almoço 45 no cartão", "cartão"],
    ["tênis 300 no crédito", "cartão de crédito"],
    ["mercado 60 no débito", "cartão de débito"],
    ["uber 30 no pix", "pix"],
    ["feira 40 em dinheiro", "dinheiro"],
    ["sorvete 20", null],
  ])("%s → %s", (frase, forma) => {
    expect(lerForma(frase)).toBe(forma);
  });
});

describe("a frase inteira e a confirmação", () => {
  it("gastei 20 em sorvete", () => {
    const g = lerGasto("gastei 20 em sorvete", HOJE)!;
    expect(g).toEqual({ valorCentavos: 2000, descricao: "sorvete", categoria: "Alimentação", data: HOJE, forma: null, marca: null });
    expect(confirmacaoGasto(g, HOJE)).toBe("Anotei: R$ 20,00 · sorvete · Alimentação · hoje");
  });
  it("almoço 45 no cartão, ontem", () => {
    const g = lerGasto("ontem almoço 45 no cartão", HOJE)!;
    expect(confirmacaoGasto(g, HOJE)).toBe("Anotei: R$ 45,00 · almoço · Alimentação · ontem · cartão");
  });
  it("reais com milhar", () => {
    expect(reais(123456)).toBe("R$ 1.234,56");
    expect(reais(5)).toBe("R$ 0,05");
  });
});

describe("mês e resumo", () => {
  const ds = [
    { valorCentavos: 2000, categoria: "Alimentação" as const, data: "2026-11-02", descricao: "sorvete" },
    { valorCentavos: 15000, categoria: "Casa" as const, data: "2026-11-10", descricao: "luz" },
    { valorCentavos: 3000, categoria: "Alimentação" as const, data: "2026-11-11", descricao: "almoço" },
    { valorCentavos: 9999, categoria: "Lazer" as const, data: "2026-12-01", descricao: "cinema" },
  ];
  it("soma só o mês e ordena as categorias", () => {
    const r = resumoDoMes(ds, "2026-11");
    expect(r.totalCentavos).toBe(20000);
    expect(r.quantos).toBe(3);
    expect(r.porCategoria.map((l) => [l.categoria, l.totalCentavos])).toEqual([
      ["Casa", 15000],
      ["Alimentação", 5000],
    ]);
    expect(r.maior?.descricao).toBe("luz");
  });
  it("texto do resumo e de uma categoria", () => {
    const r = resumoDoMes(ds, "2026-11");
    expect(textoResumoGastos(r)).toBe(
      "Gastos em novembro de 2026: *R$ 200,00* em 3 lançamentos.\n• Casa: R$ 150,00 (75%)\n• Alimentação: R$ 50,00 (25%)",
    );
    expect(textoResumoGastos(r, { categoria: "Alimentação", mesAtual: true })).toBe(
      "Alimentação este mês: *R$ 50,00* em 2 gastos (25% do total de R$ 200,00).",
    );
    expect(textoResumoGastos(resumoDoMes([], "2026-10"))).toBe("Nenhum gasto anotado em outubro de 2026.");
  });
  it("mês anterior, nome e limites", () => {
    expect(mesAnterior("2026-12-01")).toBe("2026-11");
    expect(mesAnterior("2027-01-01")).toBe("2026-12");
    expect(nomeMes("2026-03")).toBe("março de 2026");
    expect(limitesDoMes("2028-02")).toEqual({ de: "2028-02-01", ate: "2028-02-29" });
  });
});
