// A escada da DRE como a tela a mostra (leva 2b, 15/09/2026): numeração, faixas por papel, terceiros,
// apoio dos cartões. Por papel, nunca por id — o arame aqui é o mesmo do export-data.ts.
import { describe, it, expect } from "vitest";
import { SCHEMA, GRUPOS_RESULTADO, calcMonth, type DreGroup, type EntriesMap } from "../../schema";
import {
  FAIXA_APOS_PAPEL, faixaDepoisDe, numeroDoGrupo, LEGENDA_CAIXA, tomDoValor, pctDe,
  linhasDoMes, terceirosDoMes, alunosNoPontoDeEquilibrio, comSubRotulo,
} from "../escada";

const grupo = (id: string): DreGroup => {
  const g = SCHEMA.find((x) => x.id === id);
  if (!g) throw new Error(`grupo ${id} não existe`);
  return g;
};

describe("numeroDoGrupo — «01» … «10» na ordem do SCHEMA, caixa sem número", () => {
  it("os dez grupos de resultado recebem 01 a 10", () => {
    expect(GRUPOS_RESULTADO.map((g) => numeroDoGrupo(g))).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]);
  });
  it("o primeiro é a Receita Bruta e o décimo é o financeiro", () => {
    expect(numeroDoGrupo(grupo("rec"))).toBe("01");
    expect(numeroDoGrupo(grupo("financeiro"))).toBe("10");
  });
  it("caixa fica sem número, e o SCHEMA o põe por último", () => {
    expect(numeroDoGrupo(grupo("caixa"))).toBeNull();
    expect(SCHEMA[SCHEMA.length - 1].id).toBe("caixa");
    expect(LEGENDA_CAIXA).toBe("movimenta caixa, não movimenta resultado");
  });
  it("grupo fora da lista devolve null em vez de inventar número", () => {
    const fantasma: DreGroup = { id: "x", label: "x", papel: "fixo", rows: [] };
    expect(numeroDoGrupo(fantasma)).toBeNull();
  });
});

describe("faixaDepoisDe — a faixa fecha DEPOIS do último grupo de cada papel", () => {
  it("cinco faixas, uma por papel de saída — receita e caixa não têm", () => {
    expect(Object.keys(FAIXA_APOS_PAPEL).sort()).toEqual(["da", "deducao", "financeiro", "fixo", "variavel"]);
    expect(FAIXA_APOS_PAPEL.receita).toBeUndefined();
    expect(FAIXA_APOS_PAPEL.caixa).toBeUndefined();
  });

  it("no SCHEMA de hoje as faixas caem depois de deducoes, variaveis, oper, da e financeiro", () => {
    const onde = SCHEMA.map((g) => [g.id, faixaDepoisDe(g)?.campo ?? null] as const);
    expect(onde).toEqual([
      ["rec", null],
      ["deducoes", "receitaLiquida"],
      ["variaveis", "margemContribuicao"],
      ["pessoal", null],
      ["ocup", null],
      ["manut", null],
      ["mkt", null],
      ["oper", "ebitda"],
      ["da", "ebit"],
      ["financeiro", "resultado"],
      ["caixa", null],
    ]);
  });

  it("é por papel: se um grupo fixo novo entrar depois de `oper`, o EBITDA muda de lugar sozinho", () => {
    const novo: DreGroup = { id: "seguranca_grupo", label: "(–) Segurança", papel: "fixo", rows: [] };
    const i = SCHEMA.findIndex((g) => g.id === "oper");
    const grupos = [...SCHEMA.slice(0, i + 1), novo, ...SCHEMA.slice(i + 1)];
    expect(faixaDepoisDe(grupo("oper"), grupos)).toBeNull();
    expect(faixaDepoisDe(novo, grupos)?.campo).toBe("ebitda");
  });

  it("os nomes, as chaves e os tons são os do mockup aprovado", () => {
    expect(FAIXA_APOS_PAPEL.deducao).toEqual({ nome: "= Receita Líquida", campo: "receitaLiquida", tom: "neutro" });
    expect(FAIXA_APOS_PAPEL.variavel).toMatchObject({ nome: "= Margem de Contribuição", chave: true, comBase: true, tom: "positive" });
    expect(FAIXA_APOS_PAPEL.fixo).toMatchObject({ nome: "= EBITDA", chave: true, comBase: true, tom: "sinal", terceiros: true });
    expect(FAIXA_APOS_PAPEL.da).toMatchObject({ nome: "= EBIT (resultado operacional)", comBase: true, tom: "neutro" });
    expect(FAIXA_APOS_PAPEL.financeiro).toMatchObject({ nome: "= Resultado Líquido", chave: true, comBase: true, tom: "sinal" });
    expect(Object.values(FAIXA_APOS_PAPEL).filter((f) => f.terceiros)).toHaveLength(1);
  });

  it("todo campo de faixa existe no MonthSummary", () => {
    const s = calcMonth({}, 3);
    for (const f of Object.values(FAIXA_APOS_PAPEL)) expect(typeof s[f.campo]).toBe("number");
  });
});

describe("tomDoValor e pctDe", () => {
  it("positive é sempre positive; sinal segue o sinal; neutro não pinta", () => {
    expect(tomDoValor({ tom: "positive" }, -1)).toBe("positive");
    expect(tomDoValor({ tom: "sinal" }, 0)).toBe("positive");
    expect(tomDoValor({ tom: "sinal" }, -0.01)).toBe("negative");
    expect(tomDoValor({ tom: "neutro" }, 100)).toBeUndefined();
  });
  it("pctDe imprime com vírgula e uma casa; sem base é «—», não «0,0%»", () => {
    expect(pctDe(20000, 100000)).toBe("20,0%");
    expect(pctDe(1, 3)).toBe("33,3%");
    expect(pctDe(-5, 100)).toBe("-5,0%");
    expect(pctDe(0, 0)).toBe("—");
    expect(pctDe(10, -50)).toBe("—");
  });
});

describe("linhasDoMes e terceirosDoMes", () => {
  it("o 13º só existe em outubro e novembro", () => {
    const pessoal = grupo("pessoal");
    expect(linhasDoMes(pessoal, 3).map((r) => r.id)).not.toContain("decimo");
    expect(linhasDoMes(pessoal, 10).map((r) => r.id)).toContain("decimo");
    expect(linhasDoMes(pessoal, 11).map((r) => r.id)).toContain("decimo");
  });

  it("as linhas `terceiro` do SCHEMA são 10 e todas de papel fixo", () => {
    const terceiros = SCHEMA.flatMap((g) => g.rows.filter((r) => r.terceiro).map((r) => ({ id: r.id, papel: g.papel })));
    expect(terceiros).toHaveLength(10);
    expect(terceiros.every((t) => t.papel === "fixo")).toBe(true);
    expect(terceiros.map((t) => t.id).sort()).toEqual(
      ["contabil", "evo", "evo_nf", "juridico", "manut_ar", "manut_maq", "mkt_gestor", "mkt_social", "ponto", "software"],
    );
  });

  it("n conta as linhas, com ou sem valor; total soma só o que há", () => {
    const entries: EntriesMap = { evo: 1890, evo_nf: 75, contabil: 1500, salarios: 69814.2, comissoes: 500 };
    expect(terceirosDoMes(entries, 3)).toEqual({ n: 10, total: 3465 });
    expect(terceirosDoMes({}, 3)).toEqual({ n: 10, total: 0 });
  });
});

describe("alunosNoPontoDeEquilibrio", () => {
  it("ponto de equilíbrio dividido pela receita líquida por aluno, para cima", () => {
    // RL 100.000 com 1.000 alunos = R$ 100 por aluno; PE 75.000 → 750 alunos
    expect(alunosNoPontoDeEquilibrio(75000, 100000, 1000)).toBe(750);
    // 75.001 → arredonda para cima: 751
    expect(alunosNoPontoDeEquilibrio(75001, 100000, 1000)).toBe(751);
  });
  it("sem alunos, sem receita ou sem ponto de equilíbrio não há conta — null, não zero", () => {
    expect(alunosNoPontoDeEquilibrio(75000, 100000, 0)).toBeNull();
    expect(alunosNoPontoDeEquilibrio(75000, 0, 1000)).toBeNull();
    expect(alunosNoPontoDeEquilibrio(0, 100000, 1000)).toBeNull();
  });
});

describe("comSubRotulo — imprime quando `sub` muda em relação à linha anterior", () => {
  it("no grupo pessoal só ENCARGOS abre sub-rótulo, uma vez", () => {
    const marcados = comSubRotulo(grupo("pessoal").rows).filter((x) => x.subNovo);
    expect(marcados.map((x) => [x.row.id, x.subNovo])).toEqual([["inss", "Encargos"]]);
  });
  it("no administrativo são dois: SISTEMAS e SERVIÇOS PROFISSIONAIS", () => {
    const marcados = comSubRotulo(grupo("oper").rows).filter((x) => x.subNovo);
    expect(marcados.map((x) => [x.row.id, x.subNovo])).toEqual([["evo", "Sistemas"], ["contabil", "Serviços profissionais"]]);
  });
  it("linha sem sub depois de uma com sub não imprime nada; sub repetido só na volta", () => {
    const rows = [{ id: "a", sub: "X" }, { id: "b" }, { id: "c", sub: "X" }, { id: "d", sub: "X" }];
    expect(comSubRotulo(rows).map((x) => x.subNovo)).toEqual(["X", null, "X", null]);
  });
  it("lista vazia devolve lista vazia", () => {
    expect(comSubRotulo([])).toEqual([]);
  });
});
