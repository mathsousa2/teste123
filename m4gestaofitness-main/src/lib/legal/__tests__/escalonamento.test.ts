import { describe, expect, it } from "vitest";
import {
  compararEscalonamento,
  lerSteps,
  mesDoPagamento,
  stepsEsperados,
  type Faixa,
} from "../escalonamento";

function faixa(p: Partial<Faixa> & Pick<Faixa, "ordem" | "valor">): Faixa {
  return {
    id: `f${p.ordem}`,
    vencimento: null,
    referenciaAno: null,
    referenciaMes: null,
    documentoId: "doc",
    pagina: 2,
    trecho: "cláusula",
    confianca: "alta",
    observacao: null,
    conferidoEm: null,
    ...p,
  };
}

// As quatro faixas reais do ACADEMIA, vindas do aditivo, página 2.
const ACADEMIA: Faixa[] = [
  faixa({ ordem: 1, valor: 12000, vencimento: "2025-05-11" }),
  faixa({ ordem: 2, valor: 30000, vencimento: "2025-06-11" }),
  faixa({ ordem: 3, valor: 34000, vencimento: "2025-07-11" }),
  faixa({ ordem: 4, valor: 38000, vencimento: "2025-08-11" }),
];

describe("mesDoPagamento", () => {
  it("vencimento é a data do dinheiro: não desloca com regime nenhum", () => {
    const f = faixa({ ordem: 1, valor: 1, vencimento: "2025-05-11" });
    for (const r of ["mes_anterior", "mes_de_uso", "mes_seguinte", null] as const) {
      expect(mesDoPagamento(f, r)).toEqual({ ano: 2025, mes: 4 });
    }
  });
  it("vencimento no começo do ano não vira o ano nem com mes_anterior", () => {
    const f = faixa({ ordem: 1, valor: 1, vencimento: "2025-01-05" });
    expect(mesDoPagamento(f, "mes_anterior")).toEqual({ ano: 2025, mes: 0 });
  });
  it("referência desloca pelo regime", () => {
    const f = faixa({ ordem: 1, valor: 1, referenciaAno: 2025, referenciaMes: 4 });
    expect(mesDoPagamento(f, "mes_seguinte")).toEqual({ ano: 2025, mes: 5 });
    expect(mesDoPagamento(f, "mes_de_uso")).toEqual({ ano: 2025, mes: 4 });
    expect(mesDoPagamento(f, "mes_anterior")).toEqual({ ano: 2025, mes: 3 });
  });
  it("referência sem regime não se adivinha", () => {
    const f = faixa({ ordem: 1, valor: 1, referenciaAno: 2025, referenciaMes: 4 });
    expect(mesDoPagamento(f, null)).toBeNull();
  });
});

describe("stepsEsperados", () => {
  const base = { aluguelBase: 38000, inicio: { ano: 2024, mes: 11 }, regime: null };

  it("ACADEMIA: quatro faixas viram cinco degraus, com a âncora em Dez/2024", () => {
    const { steps, problemas } = stepsEsperados({ ...base, faixas: ACADEMIA });
    expect(steps).toHaveLength(5);
    expect(steps[0]).toEqual({ year: 2024, month: 11, value: 38000 });
    expect(steps[1]).toEqual({ year: 2025, month: 4, value: 12000 });
    expect(steps[4]).toEqual({ year: 2025, month: 7, value: 38000 });
    expect(problemas).toEqual([]);
  });

  it("faixa que cai no próprio mês de início não gera âncora duplicada", () => {
    const { steps } = stepsEsperados({
      ...base,
      faixas: [faixa({ ordem: 1, valor: 12000, vencimento: "2024-12-11" })],
    });
    expect(steps).toEqual([{ year: 2024, month: 11, value: 12000 }]);
  });

  it("faixa anterior ao início entra em problemas, sem sumir da lista", () => {
    const { steps, problemas } = stepsEsperados({
      ...base,
      faixas: [faixa({ ordem: 1, valor: 9000, vencimento: "2024-03-11" })],
    });
    expect(steps).toHaveLength(2);
    expect(problemas.join(" ")).toContain("antes do início da vigência");
  });

  it("faixa por referência sem regime não converte e vira problema", () => {
    const { steps, problemas } = stepsEsperados({
      ...base,
      faixas: [faixa({ ordem: 1, valor: 9000, referenciaAno: 2025, referenciaMes: 4 })],
    });
    expect(steps).toEqual([{ year: 2024, month: 11, value: 38000 }]);
    expect(problemas.join(" ")).toContain("regime de pagamento");
  });

  it("faixa depois do fim da vigência é apontada", () => {
    const { problemas } = stepsEsperados({
      ...base,
      faixas: [faixa({ ordem: 1, valor: 9000, vencimento: "2030-01-11" })],
      fim: { ano: 2025, mes: 7 },
    });
    expect(problemas.join(" ")).toContain("depois do fim da vigência");
  });
});

describe("compararEscalonamento", () => {
  const esperados = stepsEsperados({
    faixas: ACADEMIA,
    aluguelBase: 38000,
    inicio: { ano: 2024, mes: 11 },
    regime: null,
  }).steps;

  it("confere com a mesma lista fora de ordem", () => {
    const embaralhado = [...esperados].reverse();
    expect(compararEscalonamento(esperados, embaralhado)).toEqual({ tipo: "confere", degraus: 5 });
  });

  it("acusa faltando quando o cadastro tem menos", () => {
    const v = compararEscalonamento(esperados, esperados.slice(0, 2));
    expect(v.tipo).toBe("diverge");
    if (v.tipo === "diverge") expect(v.faltando).toHaveLength(3);
  });

  it("acusa sobrando quando o cadastro tem degrau a mais", () => {
    const v = compararEscalonamento(esperados, [...esperados, { year: 2026, month: 0, value: 1 }]);
    if (v.tipo === "diverge") expect(v.sobrando).toHaveLength(1);
    else throw new Error("deveria divergir");
  });

  it("um centavo de diferença já é divergência", () => {
    const com = esperados.map((s, i) => (i === 1 ? { ...s, value: s.value + 0.01 } : s));
    const v = compararEscalonamento(esperados, com);
    if (v.tipo !== "diverge") throw new Error("deveria divergir");
    expect(v.diferentes).toHaveLength(1);
    expect(v.diferentes[0]!.noCadastro).toBe(12000.01);
  });

  it("cadastro sem escalonamento diverge com tudo faltando", () => {
    const v = compararEscalonamento(esperados, []);
    if (v.tipo !== "diverge") throw new Error("deveria divergir");
    expect(v.noCadastro).toEqual([]);
    expect(v.faltando).toHaveLength(5);
  });

  it("noCadastro esquisito não lança", () => {
    for (const lixo of [null, undefined, {}, "texto", 7, [null, { year: 1 }]]) {
      expect(() => compararEscalonamento(esperados, lixo)).not.toThrow();
    }
  });

  it("sem faixas não há veredito", () => {
    expect(compararEscalonamento([], [])).toEqual({ tipo: "sem_faixas" });
  });
});

describe("carência: R$ 0,00 é um valor, e não a ausência de um", () => {
  /**
   * ⭐ Aberto em 07/09 na instrução do leitor: quando o documento diz que
   * naquele período NÃO SE PAGA — carência, isenção —, o valor não está
   * faltando, ele é zero, e é o documento que afirma isso. Antes disso a
   * carência não entrava, e o sistema contava o aluguel cheio desde o começo.
   *
   * 🔴 O risco não é de regra, é de JAVASCRIPT: zero é falsy. Um `if (valor)`
   * ou um `valor || base` em qualquer ponto do caminho faz a carência sumir em
   * silêncio — e sumir devolve exatamente o defeito que a exceção conserta.
   *
   * ⚠️ Medido em 07/09 antes de abrir a exceção: `ehStep` usa
   * `Number.isFinite(Number(value))`, que aceita 0, e `effectiveMonthlyValue`
   * (finance/combine.ts) faz `val = Number(s.value)` sem teste de verdade. Os
   * dois estão certos hoje. Estes testes existem para que continuem.
   */
  it("🔴 um degrau de zero vira step com value 0 — não é descartado", () => {
    const { steps, problemas } = stepsEsperados({
      faixas: [
        faixa({ ordem: 1, valor: 0, vencimento: "2025-01-11" }),
        faixa({ ordem: 2, valor: 30000, vencimento: "2025-06-11" }),
      ],
      aluguelBase: 30000,
      inicio: { ano: 2025, mes: 0 },
      regime: null,
    });
    expect(problemas).toEqual([]);
    expect(steps).toEqual([
      { year: 2025, month: 0, value: 0 },
      { year: 2025, month: 5, value: 30000 },
    ]);
  });

  it("🔴 `lerSteps` não descarta um degrau de zero", () => {
    // `ehStep` é a peneira do que veio do cadastro, e ela roda sobre dado que
    // «pode ser qualquer coisa». Um `!s.value` ali apagaria a carência gravada.
    expect(lerSteps([{ year: 2025, month: 0, value: 0 }]))
      .toEqual([{ year: 2025, month: 0, value: 0 }]);
  });

  it("uma carência de três meses são três degraus de zero, e nenhum se perde", () => {
    // Nas formas `vencimento` e `referencia` a instrução manda uma faixa POR
    // MÊS — então uma carência de três meses chega como três faixas de zero.
    const { steps } = stepsEsperados({
      faixas: [
        faixa({ ordem: 1, valor: 0, vencimento: "2025-01-11" }),
        faixa({ ordem: 2, valor: 0, vencimento: "2025-02-11" }),
        faixa({ ordem: 3, valor: 0, vencimento: "2025-03-11" }),
        faixa({ ordem: 4, valor: 30000, vencimento: "2025-04-11" }),
      ],
      aluguelBase: 30000,
      inicio: { ano: 2025, mes: 0 },
      regime: null,
    });
    expect(steps.map((s) => s.value)).toEqual([0, 0, 0, 30000]);
  });
});
