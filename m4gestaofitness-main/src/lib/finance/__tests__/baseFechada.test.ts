import { describe, it, expect } from "vitest";
import {
  baseDaProjecao, avisoBaseFragil, chaveMes, SEM_BASE_FECHADA, MINIMO_MESES_FECHADOS,
} from "../baseFechada";

// A janela real da Rio das Pedras que envenenou a projeção: junho fechado com
// faturamento cheio, julho ABERTO com faturamento zero e despesa lançada.
const janela = [
  { year: 2026, month: 5, receita: 470366.17, despesaTotal: 518609.61 }, // junho — fechado
  { year: 2026, month: 6, receita: 0, despesaTotal: 282710.05 },        // julho — aberto
];

describe("base da projeção — só meses fechados", () => {
  it("mês aberto com despesa e receita zero NÃO entra na média", () => {
    const base = baseDaProjecao(janela, [chaveMes(2026, 5)]);
    expect(base.quantidade).toBe(1);
    expect(base.usados.map((p) => p.month)).toEqual([5]);
  });

  it("mês aberto com receita parcial TAMBÉM não entra (o filtro antigo deixava passar)", () => {
    const comParcial = [...janela, { year: 2026, month: 7, receita: 120000, despesaTotal: 90000 }];
    const base = baseDaProjecao(comParcial, [chaveMes(2026, 5)]);
    expect(base.quantidade).toBe(1);
    expect(base.usados.some((p) => p.month === 7)).toBe(false);
  });

  it("mês fechado entra", () => {
    const base = baseDaProjecao(janela, [chaveMes(2026, 5), chaveMes(2026, 6)]);
    expect(base.quantidade).toBe(2);
    const media = base.usados.reduce((s, p) => s + p.receita, 0) / base.quantidade;
    expect(media).toBeCloseTo(235183.085, 2);
  });

  it("menos de 3 fechados → o aviso aparece", () => {
    const base = baseDaProjecao(janela, [chaveMes(2026, 5)]);
    expect(base.fragil).toBe(true);
    expect(avisoBaseFragil(base.quantidade)).toBe(
      "Base de 1 mês fechado — projeção pouco confiável com menos de 3.",
    );
  });

  it("3 fechados ou mais → sem aviso de fragilidade", () => {
    const tres = [
      { year: 2026, month: 3, receita: 1, despesaTotal: 1 },
      { year: 2026, month: 4, receita: 1, despesaTotal: 1 },
      { year: 2026, month: 5, receita: 1, despesaTotal: 1 },
    ];
    const base = baseDaProjecao(tres, tres.map((p) => chaveMes(p.year, p.month)));
    expect(base.quantidade).toBe(MINIMO_MESES_FECHADOS);
    expect(base.fragil).toBe(false);
  });

  it("zero fechados → não há projeção, e a mensagem é a de 'sem base'", () => {
    const base = baseDaProjecao(janela, []);
    expect(base.semBase).toBe(true);
    expect(base.quantidade).toBe(0);
    expect(SEM_BASE_FECHADA).toMatch(/não há base para projetar/i);
    expect(SEM_BASE_FECHADA).not.toMatch(/R\$/);
  });
});
