import { describe, it, expect } from "vitest";
import {
  ehEntradaAvulsa, receitaRecorrenteDoMes, mediaRecorrente,
  avulsosForaDaMedia, ressalvaForaDaMedia, type EntradaExtraDoMes,
} from "../recorrencia";

// O caso real: junho/2026, Rio das Pedras.
const vendaAvulsa: EntradaExtraDoMes = {
  id: "8666f70a", label: "Venda Elevacoes Pelvicas", valor: 11000,
  start_year: 2026, start_month: 5, end_year: 2026, end_month: 5, installments_total: 1,
};
// Uma entrada extra cadastrada com vigência: recorrente por definição.
const aluguelSala: EntradaExtraDoMes = {
  id: "sala", label: "Aluguel de sala", valor: 2000,
  start_year: 2026, start_month: 0, end_year: 2026, end_month: 11, installments_total: null,
};
const semFim: EntradaExtraDoMes = {
  id: "conv", label: "Convênio", valor: 500,
  start_year: 2026, start_month: 0, end_year: null, end_month: null, installments_total: null,
};

describe("recorrente × avulso", () => {
  it("vigência de um mês só / uma parcela = avulso", () => {
    expect(ehEntradaAvulsa(vendaAvulsa)).toBe(true);
    expect(ehEntradaAvulsa({ ...vendaAvulsa, installments_total: null })).toBe(true);
  });

  it("entrada extra com vigência (e sem fim) é recorrente", () => {
    expect(ehEntradaAvulsa(aluguelSala)).toBe(false);
    expect(ehEntradaAvulsa(semFim)).toBe(false);
  });

  it("avulso NÃO entra na média, mas continua inteiro no resultado do mês", () => {
    const mes = { receita: 470366.17, entradas: [vendaAvulsa] };
    // média limpa = só o operacional
    expect(receitaRecorrenteDoMes(mes)).toBeCloseTo(459366.17, 2);
    // o mês em si não foi tocado: o DRE do mês segue com os R$ 11.000 dentro
    expect(mes.receita).toBeCloseTo(470366.17, 2);
  });

  it("entrada extra com vigência sai da média porque volta pela vigência (nunca contada duas vezes)", () => {
    const mes = { receita: 461366.17, entradas: [aluguelSala] };
    expect(receitaRecorrenteDoMes(mes)).toBeCloseTo(459366.17, 2);
    // e ela NÃO aparece como excluída: não foi descartada, foi projetada por vigência
    expect(avulsosForaDaMedia([mes])).toEqual([]);
  });

  it("média de vários meses fechados usa só o recorrente", () => {
    const meses = [
      { receita: 470366.17, entradas: [vendaAvulsa] },
      { receita: 459366.17, entradas: [] },
    ];
    expect(mediaRecorrente(meses)).toBeCloseTo(459366.17, 2);
  });

  it("a ressalva diz o que ficou de fora e por quê", () => {
    const fora = avulsosForaDaMedia([{ receita: 470366.17, entradas: [vendaAvulsa, aluguelSala] }]);
    expect(fora).toHaveLength(1);
    const frase = ressalvaForaDaMedia(fora);
    expect(frase).toContain("Venda Elevacoes Pelvicas");
    expect(frase).toContain("11.000,00");
    expect(frase).toContain("não se repete");
  });

  it("nada excluído não gera ressalva vazia", () => {
    expect(ressalvaForaDaMedia([])).toBeNull();
    expect(ressalvaForaDaMedia(avulsosForaDaMedia([{ receita: 100, entradas: [semFim] }]))).toBeNull();
  });

  it("base vazia devolve zero, não NaN", () => {
    expect(mediaRecorrente([])).toBe(0);
  });
});
