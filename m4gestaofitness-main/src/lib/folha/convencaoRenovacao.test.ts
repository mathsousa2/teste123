import { describe, expect, it } from "vitest";
import { anteriorDaFamilia, avisosDeRenovacao, compararClausulas, familia, type ConvencaoResumo } from "./convencaoRenovacao";

const sinpe2026: ConvencaoResumo = { id: "a", uf: "SP", nome: "CCT Sinpefesp × SEEAATESP 2026/2027", sindicatoLaboral: "SINPEFESP – Sindicato dos Profissionais de Educação Física do Estado de São Paulo", desde: "2026-03-01", ate: "2027-02-28", dataBaseMes: 3 };
const sinde2026: ConvencaoResumo = { id: "b", uf: "SP", nome: "CCT Sindesporte × SEEAATESP 2026/2027", sindicatoLaboral: "Sindesporte", desde: "2026-03-01", ate: "2027-02-28", dataBaseMes: 3 };

describe("família da convenção", () => {
  it("o mesmo sindicato escrito de outro jeito é a mesma família; outro estado não é", () => {
    expect(familia({ uf: "SP", sindicatoLaboral: "Sinpefesp - Sindicato dos Profissionais de Educacao Fisica do Estado de Sao Paulo", nome: "x" })).toBe(familia(sinpe2026));
    expect(familia({ ...sinpe2026, uf: "RJ" })).not.toBe(familia(sinpe2026));
    expect(familia(sinde2026)).not.toBe(familia(sinpe2026));
  });
  it("sem sindicato, vale o nome sem os anos", () => {
    expect(familia({ uf: "SP", sindicatoLaboral: null, nome: "CCT Academias 2026/2027" })).toBe(familia({ uf: "SP", sindicatoLaboral: null, nome: "CCT Academias 2027/2028" }));
  });
  it("a anterior é a mais recente da mesma família que começou antes", () => {
    const velha = { ...sinpe2026, id: "v", desde: "2025-03-01", ate: "2026-02-28" };
    const lista = [velha, sinpe2026, sinde2026];
    expect(anteriorDaFamilia(lista, { ...sinpe2026, desde: "2027-03-01" })?.id).toBe("a");
    expect(anteriorDaFamilia(lista, { uf: "MG", sindicatoLaboral: "Sinpefesp", nome: "x", desde: "2027-03-01" })).toBeNull();
  });
});

describe("o que mudou", () => {
  const c = (tipo: string, valor: number | null, percentual: number | null, unidade: string | null, cargo: string | null = null, descricao = "") => ({ tipo, valor, percentual, unidade, cargo, descricao });
  it("mostra o piso que subiu com a variação; o que não mudou fica de fora", () => {
    const m = compararClausulas(
      [c("piso", 3423.62, null, "R$/mês", "Professor"), c("vale_refeicao", 31.63, null, "R$/dia"), c("reajuste", null, 5.8, null)],
      [c("piso", 3622.19, null, "R$/mês", "Professor"), c("vale_refeicao", 31.63, null, "R$/dia"), c("reajuste", null, 5.8, null)],
    );
    expect(m).toEqual([{ rotulo: "Piso salarial · Professor", antes: "R$ 3.423,62/mês", depois: "R$ 3.622,19/mês", variacao: 5.8 }]);
  });
  it("cláusula que saiu e que entrou aparecem com o outro lado vazio", () => {
    const m = compararClausulas([c("adicional", null, 20, null, null, "Adicional noturno")], [c("adicional", 150, null, "R$/mês", null, "Auxílio creche")]);
    expect(m).toHaveLength(2);
    expect(m.find((x) => x.antes === "20%")?.depois).toBeNull();
    expect(m.find((x) => x.depois === "R$ 150,00/mês")?.antes).toBeNull();
  });
  it("cláusula sem número não entra na comparação", () => {
    expect(compararClausulas([c("outro", null, null, null, null, "Seguro de vida")], [])).toEqual([]);
  });
});

describe("avisos de renovação", () => {
  it("fora da janela, nada", () => {
    expect(avisosDeRenovacao([sinpe2026, sinde2026], "2026-12-14")).toEqual([]);
  });
  it("em fevereiro (vence em ≤ 31 dias) avisa uma vez por convenção, com chave estável", () => {
    const a = avisosDeRenovacao([sinpe2026, sinde2026], "2027-02-01");
    expect(a.map((x) => x.chave)).toEqual(["convencao|a|vence", "convencao|b|vence"]);
    expect(a[0].texto).toContain("28/02/2027");
    expect(a[0].texto).toContain("faltam 27 dias");
  });
  it("vencida avisa «venceu»; com a nova cadastrada, a antiga se cala", () => {
    expect(avisosDeRenovacao([sinpe2026], "2027-03-05")[0].chave).toBe("convencao|a|venceu");
    const nova = { ...sinpe2026, id: "n", desde: "2027-03-01", ate: "2028-02-29" };
    expect(avisosDeRenovacao([sinpe2026, nova], "2027-03-05")).toEqual([]);
  });
  it("sem data de fim, avisa no mês anterior à data-base, uma vez por ano", () => {
    const semFim = { ...sinpe2026, ate: null };
    const a = avisosDeRenovacao([semFim], "2027-02-10");
    expect(a[0].chave).toBe("convencao|a|database-2027");
    expect(a[0].titulo).toContain("março");
    expect(avisosDeRenovacao([{ ...semFim, dataBaseMes: 1, desde: "2026-01-01" }], "2026-12-10")[0].chave).toBe("convencao|a|database-2027");
  });
});
