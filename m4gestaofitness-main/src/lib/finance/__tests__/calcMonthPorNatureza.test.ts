// O motor da DRE por natureza (schema.ts, 15/09/2026) — os arames da escada, do caixa fora do
// resultado e da forma do SCHEMA. Os números são escolhidos à mão e conferidos em node antes de
// virarem asserção: nenhum deles vem do próprio motor.
import { describe, it, expect } from "vitest";
import {
  SCHEMA,
  GROUP_IDS,
  ROW_IDS,
  LINHAS_CALCULADAS,
  GRUPOS_RESULTADO,
  GRUPOS_DESPESA,
  GRUPOS_DESPESA_EXTRA,
  aceitaDespesaExtra,
  groupOf,
  rowOf,
  calcMonth,
  sumGroup,
  type EntriesMap,
  type MonthSummary,
  type Papel,
  type Reconhecimento,
} from "../schema";

// ════════════════════════════════════════════════════════════════════════
// O mês de referência: cada grupo com pelo menos uma linha, e os subtotais
// escolhidos para fecharem em número redondo (MC/RL = 0,8; margem = 20 %).
//
//   receitaBruta  125.000 = 100.000 + 20.000 + 5.000
//   deduções       25.000 =   7.500 + 12.500 + 5.000        → RL 100.000
//   variáveis      20.000 =   8.000 +  7.000 + 2.000 + 1.000 + 2.000 → MC 80.000
//   fixos          50.000 =  25.000 +  5.000 + 10.000 + 4.000 + 1.000 + 2.000 + 2.000 + 1.000 → EBITDA 30.000
//   D&A             5.000 =   3.000 +  2.000                → EBIT 25.000
//   financeiro      5.000 =   4.500 +    300 +   700 − 500  → resultado 20.000
//   caixa          15.000 =   8.000 +  2.000 + 10.000 − 5.000 (fora do resultado)
// ════════════════════════════════════════════════════════════════════════
const MES = 3; // abril — mês sem `onlyMonths`, para o 13º não entrar por acidente

const REFERENCIA: EntriesMap = {
  // rec
  vendas: 100000, gympass: 20000, totalpass: 5000,
  // deducoes
  das: 7500, inadimplencia: 12500, cancelamentos: 5000,
  // variaveis
  royalties: 8000, taxas: 7000, fpp: 2000, evo_rec: 1000, comissoes: 2000,
  // fixos (pessoal · ocup · manut · mkt · oper)
  salarios: 25000, inss: 5000, aluguel: 10000, energia: 4000,
  manut_maq: 1000, mkt_trafego: 2000, evo: 2000, contabil: 1000,
  // da
  deprec_equip: 3000, amort_benfeitorias: 2000,
  // financeiro (rendimentos é `entrada`)
  juros_fin: 4500, tarifas_bancarias: 300, iof_mora: 700, rendimentos: 500,
  // caixa (aportes é `entrada`)
  principal: 8000, amortizacao_extra: 2000, investimentos: 10000, aportes: 5000,
};

const ESCADA_ESPERADA = {
  receitaBruta: 125000,
  deducoes: 25000,
  receitaLiquida: 100000,
  variaveis: 20000,
  margemContribuicao: 80000,
  fixos: 50000,
  ebitda: 30000,
  da: 5000,
  ebit: 25000,
  financeiro: 5000,
  resultado: 20000,
  despesaTotal: 105000,
  margem: 20,
  pontoEquilibrio: 75000,
  abaixoDaLinha: 15000,
};

const CAMPOS_NUMERICOS = Object.keys(ESCADA_ESPERADA) as (keyof typeof ESCADA_ESPERADA)[];

/** os campos da escada (tudo o que entra no resultado) — sem `abaixoDaLinha` e sem `byGroup` */
const CAMPOS_DO_RESULTADO = CAMPOS_NUMERICOS.filter((k) => k !== "abaixoDaLinha");

function semCampo(s: MonthSummary, campos: readonly (keyof MonthSummary)[]) {
  const out: Partial<MonthSummary> = {};
  for (const k of campos) (out as Record<string, unknown>)[k] = s[k];
  return out;
}

describe("(1) a escada fecha — cada subtotal é o anterior menos o grupo seguinte", () => {
  const s = calcMonth(REFERENCIA, MES, []);

  it("os quinze números batem com a conta feita à mão", () => {
    expect(semCampo(s, CAMPOS_NUMERICOS)).toEqual(ESCADA_ESPERADA);
  });

  it("receitaLiquida = receitaBruta − deducoes", () => {
    expect(s.receitaLiquida).toBe(s.receitaBruta - s.deducoes);
  });
  it("margemContribuicao = receitaLiquida − variaveis", () => {
    expect(s.margemContribuicao).toBe(s.receitaLiquida - s.variaveis);
  });
  it("ebitda = margemContribuicao − fixos", () => {
    expect(s.ebitda).toBe(s.margemContribuicao - s.fixos);
  });
  it("ebit = ebitda − da", () => {
    expect(s.ebit).toBe(s.ebitda - s.da);
  });
  it("resultado = ebit − financeiro", () => {
    expect(s.resultado).toBe(s.ebit - s.financeiro);
  });

  // D3: UMA fórmula — o que saiu da receita bruta até chegar ao resultado; sem principal, sem CAPEX.
  it("despesaTotal = receitaBruta − resultado, e é a soma dos cinco grupos de saída do resultado", () => {
    expect(s.despesaTotal).toBe(s.receitaBruta - s.resultado);
    expect(s.despesaTotal).toBe(s.deducoes + s.variaveis + s.fixos + s.da + s.financeiro);
    expect(s.despesaTotal).toBe(105000);
    expect(s.despesaTotal).not.toBe(105000 + s.abaixoDaLinha); // o caixa não é despesa
  });

  // D4: a margem é sobre a receita LÍQUIDA — sobre a bruta daria 16 %, e 16 ≠ 20.
  it("margem = resultado / receitaLiquida, em %, não sobre a bruta", () => {
    expect(s.margem).toBe(20);
    expect(s.margem).toBe((s.resultado / s.receitaLiquida) * 100);
    expect((s.resultado / s.receitaBruta) * 100).toBe(16);
  });

  it("byGroup tem uma chave por grupo e a soma por papel é o que a escada usa", () => {
    expect(Object.keys(s.byGroup).sort()).toEqual([...GROUP_IDS].sort());
    const porPapel = (p: Papel) =>
      SCHEMA.filter((g) => g.papel === p).reduce((acc, g) => acc + s.byGroup[g.id], 0);
    expect(porPapel("receita")).toBe(s.receitaBruta);
    expect(porPapel("deducao")).toBe(s.deducoes);
    expect(porPapel("variavel")).toBe(s.variaveis);
    expect(porPapel("fixo")).toBe(s.fixos);
    expect(porPapel("da")).toBe(s.da);
    expect(porPapel("financeiro")).toBe(s.financeiro);
    expect(porPapel("caixa")).toBe(s.abaixoDaLinha);
    // os cinco grupos fixos, um a um — o que cada um vale no mês de referência
    expect(s.byGroup["pessoal"]).toBe(30000);
    expect(s.byGroup["ocup"]).toBe(14000);
    expect(s.byGroup["manut"]).toBe(1000);
    expect(s.byGroup["mkt"]).toBe(2000);
    expect(s.byGroup["oper"]).toBe(3000);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O caixa NUNCA entra no resultado. Principal, CAPEX, amortização extra e
// aporte movem dinheiro, não resultado — foi a decisão que matou o botão
// «Com/Sem financiamentos» (registros 1551 e 1603 de 15/09).
// ════════════════════════════════════════════════════════════════════════
describe("(2) caixa nunca entra no resultado", () => {
  const base = calcMonth(REFERENCIA, MES, []);

  it.each([
    ["principal", 8000, 50000, +42000],
    ["amortizacao_extra", 2000, 30000, +28000],
    ["investimentos", 10000, 90000, +80000],
    ["aportes", 5000, 60000, -55000], // entrada: aporte maior REDUZ a saída de caixa
  ] as const)("mudar %s de %d para %d deixa a escada inteira igual e move abaixoDaLinha em %d", (linha, _de, para, delta) => {
    const s = calcMonth({ ...REFERENCIA, [linha]: para }, MES, []);
    expect(semCampo(s, CAMPOS_DO_RESULTADO)).toEqual(semCampo(base, CAMPOS_DO_RESULTADO));
    expect(s.abaixoDaLinha).toBe(base.abaixoDaLinha + delta);
    expect(s.resultado).toBe(20000);
    expect(s.despesaTotal).toBe(105000);
  });

  it("zerar o caixa inteiro não muda o resultado nem a despesa total", () => {
    const s = calcMonth({ ...REFERENCIA, principal: 0, amortizacao_extra: 0, investimentos: 0, aportes: 0 }, MES, []);
    expect(s.abaixoDaLinha).toBe(0);
    expect(semCampo(s, CAMPOS_DO_RESULTADO)).toEqual(semCampo(base, CAMPOS_DO_RESULTADO));
  });

  it("um caixa maior que a receita não faz o resultado ficar negativo", () => {
    const s = calcMonth({ ...REFERENCIA, investimentos: 500000 }, MES, []);
    expect(s.resultado).toBe(20000);
    expect(s.abaixoDaLinha).toBe(505000);
  });
});

describe("(3) linha `entrada` soma com sinal contrário", () => {
  it("rendimentos reduz o financeiro — e sobe o resultado no mesmo tanto", () => {
    const com = calcMonth(REFERENCIA, MES, []);
    const sem = calcMonth({ ...REFERENCIA, rendimentos: 0 }, MES, []);
    expect(sem.financeiro).toBe(5500);
    expect(com.financeiro).toBe(5000);
    expect(com.resultado - sem.resultado).toBe(500);
    expect(com.byGroup["financeiro"]).toBe(5000);
  });

  it("rendimento maior que os juros vira financeiro negativo, e o resultado passa do EBIT", () => {
    const s = calcMonth({ ...REFERENCIA, rendimentos: 6000 }, MES, []);
    expect(s.financeiro).toBe(-500);
    expect(s.resultado).toBe(25500);
    expect(s.resultado).toBeGreaterThan(s.ebit);
  });

  it("aportes reduz abaixoDaLinha", () => {
    const com = calcMonth(REFERENCIA, MES, []);
    const sem = calcMonth({ ...REFERENCIA, aportes: 0 }, MES, []);
    expect(sem.abaixoDaLinha).toBe(20000);
    expect(com.abaixoDaLinha).toBe(15000);
  });

  it("sumGroup aplica o sinal na linha certa: só rendimentos e aportes são `entrada`", () => {
    const entradas = SCHEMA.flatMap((g) => g.rows.filter((r) => r.entrada).map((r) => `${g.id}/${r.id}`));
    expect(entradas).toEqual(["financeiro/rendimentos", "caixa/aportes"]);
    const financeiro = SCHEMA.find((g) => g.id === "financeiro")!;
    expect(sumGroup(financeiro, { juros_fin: 100, rendimentos: 30 }, MES)).toBe(70);
    const caixa = SCHEMA.find((g) => g.id === "caixa")!;
    expect(sumGroup(caixa, { principal: 100, aportes: 130 }, MES)).toBe(-30);
  });
});

describe("(4) onlyMonths — o 13º só soma em novembro e dezembro (meses 10 e 11, base zero)", () => {
  const pessoal = SCHEMA.find((g) => g.id === "pessoal")!;
  const entries: EntriesMap = { decimo: 9000 };

  it("a ficha do 13º diz [10, 11]", () => {
    expect(rowOf("decimo")?.onlyMonths).toEqual([10, 11]);
    expect(groupOf("decimo")?.id).toBe("pessoal");
  });

  it("soma em 10 e 11; não soma em 9 nem em 0", () => {
    expect(sumGroup(pessoal, entries, 10)).toBe(9000);
    expect(sumGroup(pessoal, entries, 11)).toBe(9000);
    expect(sumGroup(pessoal, entries, 9)).toBe(0);
    expect(sumGroup(pessoal, entries, 0)).toBe(0);
  });

  it("nos doze meses, exatamente dois carregam o 13º — e calcMonth vê o mesmo", () => {
    const meses = Array.from({ length: 12 }, (_, m) => m);
    const comDecimo = meses.filter((m) => sumGroup(pessoal, entries, m) === 9000);
    expect(comDecimo).toEqual([10, 11]);
    expect(calcMonth(entries, 9, []).fixos).toBe(0);
    expect(calcMonth(entries, 10, []).fixos).toBe(9000);
    expect(calcMonth(entries, 10, []).byGroup["pessoal"]).toBe(9000);
  });

  it("nenhuma outra linha do SCHEMA tem onlyMonths", () => {
    const comRestricao = SCHEMA.flatMap((g) => g.rows.filter((r) => r.onlyMonths !== undefined).map((r) => r.id));
    expect(comRestricao).toEqual(["decimo"]);
  });
});

describe("(5) a chave sintética __g_<grupo> e as custom rows do grupo entram em sumGroup", () => {
  const ocup = SCHEMA.find((g) => g.id === "ocup")!;
  const customRows = [
    { id: "cr-ocup-1", group_id: "ocup", name: "Jardinagem" },
    { id: "cr-oper-1", group_id: "oper", name: "Cartório" },
  ];
  const entries: EntriesMap = {
    aluguel: 10000,
    __g_ocup: 700,       // despesas extras lançadas no grupo
    __g_oper: 999,       // de OUTRO grupo — não pode entrar em ocup
    "cr-ocup-1": 300,
    "cr-oper-1": 555,    // custom row de OUTRO grupo — não pode entrar em ocup
  };

  it("linha + __g_ + custom row do grupo = 11.000; o resto fica de fora", () => {
    expect(sumGroup(ocup, entries, MES, customRows)).toBe(11000);
  });

  it("sem a lista de custom rows, a custom row não soma — mas a __g_ soma", () => {
    expect(sumGroup(ocup, entries, MES)).toBe(10700);
    expect(sumGroup(ocup, entries, MES, [])).toBe(10700);
  });

  it("calcMonth leva as duas para o byGroup e para os fixos", () => {
    const s = calcMonth(entries, MES, customRows);
    expect(s.byGroup["ocup"]).toBe(11000);
    expect(s.byGroup["oper"]).toBe(999 + 555);
    expect(s.fixos).toBe(11000 + 1554);
  });

  it("custom row num grupo de receita soma como receita; __g_rec também", () => {
    const s = calcMonth(
      { vendas: 1000, __g_rec: 200, "cr-rec": 50 },
      MES,
      [{ id: "cr-rec", group_id: "rec", name: "Locação de armário" }],
    );
    expect(s.receitaBruta).toBe(1250);
    expect(s.byGroup["rec"]).toBe(1250);
  });

  it("custom row de um grupo de caixa fica abaixo da linha — não vira despesa", () => {
    const s = calcMonth({ "cr-cx": 400, __g_caixa: 100 }, MES, [{ id: "cr-cx", group_id: "caixa", name: "Reforma" }]);
    expect(s.abaixoDaLinha).toBe(500);
    expect(s.despesaTotal).toBe(0);
    expect(s.resultado).toBe(0);
  });
});

// ════════════════════════════════════════════════════════════════════════
// A forma do SCHEMA — 11 grupos e 58 linhas medidos em 15/09/2026 (folha
// de decisões). Grupo ou linha nova é decisão, e este arame obriga a nomeá-la.
// ════════════════════════════════════════════════════════════════════════
describe("(6) a forma do SCHEMA", () => {
  const PAPEIS: readonly Papel[] = ["receita", "deducao", "variavel", "fixo", "da", "financeiro", "caixa"];
  const RECONHECIMENTOS: readonly Reconhecimento[] = ["venda", "vigencia", "consumo", "anual", "receita", "calculado", "fato", "caixa"];
  const todasAsLinhas = SCHEMA.flatMap((g) => g.rows);

  it("11 grupos, nesta ordem", () => {
    expect(SCHEMA.map((g) => g.id)).toEqual([
      "rec", "deducoes", "variaveis", "pessoal", "ocup", "manut", "mkt", "oper", "da", "financeiro", "caixa",
    ]);
    expect(GROUP_IDS.size).toBe(11);
  });

  it("58 linhas — 3+3+5+13+11+4+3+6+2+4+4", () => {
    expect(SCHEMA.map((g) => g.rows.length)).toEqual([3, 3, 5, 13, 11, 4, 3, 6, 2, 4, 4]);
    expect(todasAsLinhas).toHaveLength(58);
    expect(ROW_IDS.size).toBe(58);
  });

  it("ids de linha únicos, e nenhum id de grupo é id de linha", () => {
    const ids = todasAsLinhas.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of SCHEMA) expect(ROW_IDS.has(g.id)).toBe(false);
    const idsDeGrupo = SCHEMA.map((g) => g.id);
    expect(new Set(idsDeGrupo).size).toBe(idsDeGrupo.length);
  });

  it("todo grupo tem papel válido — e o papel de cada grupo é o decidido", () => {
    for (const g of SCHEMA) expect(PAPEIS).toContain(g.papel);
    expect(Object.fromEntries(SCHEMA.map((g) => [g.id, g.papel]))).toEqual({
      rec: "receita",
      deducoes: "deducao",
      variaveis: "variavel",
      pessoal: "fixo",
      ocup: "fixo",
      manut: "fixo",
      mkt: "fixo",
      oper: "fixo",
      da: "da",
      financeiro: "financeiro",
      caixa: "caixa",
    });
  });

  it("toda linha tem reconhecimento válido", () => {
    for (const r of todasAsLinhas) {
      expect(typeof r.reconhecimento).toBe("string");
      expect(RECONHECIMENTOS).toContain(r.reconhecimento);
    }
  });

  it("os ids que trocaram: das, tarifas_bancarias, juros_fin e principal existem; imposto, juros, emprestimos, darf e ecad não", () => {
    expect(groupOf("das")?.id).toBe("deducoes");
    expect(groupOf("tarifas_bancarias")?.id).toBe("financeiro");
    expect(groupOf("juros_fin")?.id).toBe("financeiro");
    expect(groupOf("principal")?.id).toBe("caixa");
    for (const morto of ["imposto", "juros", "emprestimos", "darf", "ecad"]) {
      expect(ROW_IDS.has(morto)).toBe(false);
      expect(groupOf(morto)).toBeUndefined();
      expect(rowOf(morto)).toBeUndefined();
    }
    for (const morto of ["encargos", "naoop"]) expect(GROUP_IDS.has(morto)).toBe(false);
  });

  it("os ids que só mudaram de grupo estão no grupo novo", () => {
    expect(groupOf("comissoes")?.id).toBe("variaveis");
    for (const id of ["inss", "fgts", "sindicato"]) expect(groupOf(id)?.id).toBe("pessoal");
    for (const id of ["royalties", "taxas", "fpp", "evo_rec"]) expect(groupOf(id)?.id).toBe("variaveis");
    for (const id of ["amortizacao_extra", "investimentos"]) expect(groupOf(id)?.id).toBe("caixa");
  });
});

describe("(7) as listas derivadas", () => {
  it("LINHAS_CALCULADAS = {juros_fin, principal, amortizacao_extra}", () => {
    expect([...LINHAS_CALCULADAS].sort()).toEqual(["amortizacao_extra", "juros_fin", "principal"]);
    for (const id of LINHAS_CALCULADAS) expect(rowOf(id)?.calculada).toBe(true);
  });

  it("GRUPOS_RESULTADO é tudo menos caixa (10)", () => {
    expect(GRUPOS_RESULTADO.map((g) => g.id)).toEqual([
      "rec", "deducoes", "variaveis", "pessoal", "ocup", "manut", "mkt", "oper", "da", "financeiro",
    ]);
  });

  it("GRUPOS_DESPESA exclui rec e caixa (9)", () => {
    expect(GRUPOS_DESPESA.map((g) => g.id)).toEqual([
      "deducoes", "variaveis", "pessoal", "ocup", "manut", "mkt", "oper", "da", "financeiro",
    ]);
    expect(GRUPOS_DESPESA.some((g) => g.papel === "receita")).toBe(false);
    expect(GRUPOS_DESPESA.some((g) => g.papel === "caixa")).toBe(false);
  });

  it("GRUPOS_DESPESA_EXTRA exclui também da (8) — D7", () => {
    expect(GRUPOS_DESPESA_EXTRA.map((g) => g.id)).toEqual([
      "deducoes", "variaveis", "pessoal", "ocup", "manut", "mkt", "oper", "financeiro",
    ]);
    const porId = (id: string) => SCHEMA.find((g) => g.id === id)!;
    expect(aceitaDespesaExtra(porId("rec"))).toBe(false);
    expect(aceitaDespesaExtra(porId("da"))).toBe(false);
    expect(aceitaDespesaExtra(porId("caixa"))).toBe(false);
    expect(aceitaDespesaExtra(porId("financeiro"))).toBe(true);
    expect(aceitaDespesaExtra(porId("deducoes"))).toBe(true);
  });
});

describe("(8) ponto de equilíbrio = (fixos + da + financeiro) / (MC / RL)", () => {
  it("no mês de referência: 60.000 / 0,8 = 75.000 de receita líquida", () => {
    const s = calcMonth(REFERENCIA, MES, []);
    expect(s.pontoEquilibrio).toBe(75000);
    expect(s.pontoEquilibrio).toBe((s.fixos + s.da + s.financeiro) / (s.margemContribuicao / s.receitaLiquida));
  });

  it("é uma receita: com RL = 75.000 e a mesma estrutura, o resultado fecha em zero", () => {
    // no equilíbrio a MC (80 % de RL = 60.000) cobre exatamente fixos + da + financeiro (60.000)
    const s = calcMonth({
      vendas: 93750,                      // bruta
      das: 18750,                         // 20 % da bruta → 93.750 − 18.750 = 75.000 de receita líquida
      royalties: 15000,                   // 20 % da líquida → MC = 60.000
      salarios: 50000, deprec_equip: 5000, juros_fin: 5000,
    }, MES, []);
    expect(s.receitaLiquida).toBe(75000);
    expect(s.margemContribuicao).toBe(60000);
    expect(s.resultado).toBe(0);
    expect(s.pontoEquilibrio).toBe(75000);
  });

  it("sem receita líquida, é 0 — não Infinity nem NaN", () => {
    const s = calcMonth({ salarios: 50000, deprec_equip: 5000, juros_fin: 5000 }, MES, []);
    expect(s.receitaLiquida).toBe(0);
    expect(s.pontoEquilibrio).toBe(0);
  });

  it("com margem de contribuição zero ou negativa, é 0 — não há volume que cubra os fixos", () => {
    const zero = calcMonth({ vendas: 1000, royalties: 1000, salarios: 500 }, MES, []);
    expect(zero.margemContribuicao).toBe(0);
    expect(zero.pontoEquilibrio).toBe(0);
    const negativa = calcMonth({ vendas: 1000, royalties: 1500, salarios: 500 }, MES, []);
    expect(negativa.margemContribuicao).toBe(-500);
    expect(negativa.pontoEquilibrio).toBe(0);
  });

  it("deduções que engolem a receita: RL ≤ 0 devolve margem 0 e ponto de equilíbrio 0", () => {
    const s = calcMonth({ vendas: 1000, das: 1200, salarios: 100 }, MES, []);
    expect(s.receitaLiquida).toBe(-200);
    expect(s.margem).toBe(0);
    expect(s.pontoEquilibrio).toBe(0);
    expect(Number.isNaN(s.margem)).toBe(false);
  });
});

describe("(9) um mês vazio devolve tudo 0, sem NaN", () => {
  it.each([
    ["sem custom rows", undefined],
    ["com lista vazia", []],
  ])("%s", (_nome, customRows) => {
    const s = calcMonth({}, 0, customRows);
    for (const k of CAMPOS_NUMERICOS) {
      expect(s[k]).toBe(0);
      expect(Number.isNaN(s[k])).toBe(false);
    }
    expect(Object.keys(s.byGroup)).toHaveLength(11);
    for (const g of SCHEMA) expect(s.byGroup[g.id]).toBe(0);
  });

  it("chave que não é linha nem grupo nem custom row é ignorada", () => {
    const s = calcMonth({ darf: 500, emprestimos: 700, qualquer_coisa: 9 }, MES, []);
    for (const k of CAMPOS_NUMERICOS) expect(s[k]).toBe(0);
  });

  it("sumGroup de um grupo sem lançamento é 0 — inclusive com __g_ ausente", () => {
    for (const g of SCHEMA) expect(sumGroup(g, {}, MES, [])).toBe(0);
  });
});
