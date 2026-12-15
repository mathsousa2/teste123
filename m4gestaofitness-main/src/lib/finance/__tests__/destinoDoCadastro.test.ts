import { describe, expect, it } from "vitest";
import { GRUPO_IDS, KINDS_DE_GRUPO, KINDS_DE_LINHA, ROW_IDS, propostaDoCadastro } from "../reconhecimento/destino";
import { KIND_LABEL } from "../combine";
import { SCHEMA } from "../schema";

const SEM_CUSTOM: ReadonlySet<string> = new Set();

// ════════════════════════════════════════════════════════════════════════
// 🔴 O ARAME DE TROPEÇO. Decidir o destino pelo id só é seguro enquanto uma
//    string pertencer a UM lado só. Se alguém criar um grupo com nome de
//    linha, a ponte fica ambígua — e o lugar de descobrir isso é aqui, não
//    depois de R$ 300 mil entrarem na linha errada com carimbo de conferido.
// ════════════════════════════════════════════════════════════════════════
describe("a divisa entre grupo e linha", () => {
  it("nenhum id de grupo é também id de linha", () => {
    const nos_dois = [...GRUPO_IDS].filter((g) => ROW_IDS.has(g));
    expect(nos_dois).toEqual([]);
  });

  // Medido em 15/09/2026 no SCHEMA por natureza (eram 8 e 46 em 09/09). Número que
  // muda de propósito se ninguém acrescentar grupo ou linha — e aí a variação é
  // que tem de ser explicada, não o total.
  it("são 11 grupos e 58 linhas", () => {
    expect(GRUPO_IDS.size).toBe(11);
    expect(ROW_IDS.size).toBe(58);
  });

  it("todo grupo do SCHEMA está em GRUPO_IDS e nenhuma linha escapou", () => {
    expect(GRUPO_IDS.size).toBe(SCHEMA.length);
    expect(ROW_IDS.size).toBe(SCHEMA.flatMap((g) => g.rows).length);
  });
});

describe("a tradução do cadastro em destino", () => {
  // 🔴 Os 60 cadastros de produção, medidos em 09/09/2026 por
  //    `select kind, string_agg(distinct row_id) from extras group by kind`.
  //    Cada linha desta tabela é dado real, não exemplo inventado.
  //
  // ⚠️ MENOS UMA: as linhas `financiamento` da TABELA `extras` nunca chegam
  //    à tela — `extras.server.ts` faz `filter(r => r.kind !== "financiamento")`
  //    e as substitui por linhas SINTÉTICAS geradas de `financiamento_parcelas`,
  //    que carregam o mesmo `kind` e, desde 15/09/2026, os row_id `principal`,
  //    `juros_fin` e `amortizacao_extra` (era uma só, `emprestimos`). Por isso
  //    os três estão aqui: são os que a consulta ao banco não mostrava, e existem.
  //    O cadastro persistido de financiamento grava `principal` (D1/D25).
  // ⚠️ «despesa · encargos» saiu em 15/09/2026: `encargos` não é mais grupo (INSS, FGTS e sindicato entraram em `pessoal`).
  it.each([
    // despesa e entrada gravam GRUPO → destino "extra"
    ["despesa", "ocup", "extra"],
    ["despesa", "pessoal", "extra"],
    ["despesa", "manut", "extra"],
    ["despesa", "mkt", "extra"],
    ["despesa", "oper", "extra"],
    ["entrada", "rec", "extra"],
    // os demais gravam LINHA → destino "linha"
    ["locacao", "aluguel", "linha"],
    ["iptu", "iptu", "linha"],
    ["financiamento", "principal", "linha"],
    ["financiamento", "juros_fin", "linha"],
    ["financiamento", "amortizacao_extra", "linha"],
    ["investimento", "investimentos", "linha"],
    ["investimento", "manut_estrutura", "linha"],
  ])("%s · %s → %s", (kind, row_id, destino) => {
    const p = propostaDoCadastro({ kind, row_id, label: "X" }, SEM_CUSTOM);
    expect(p.pode && p.destino).toBe(destino);
  });

  // ⭐ A CORREÇÃO MEDIDA. `fonteCadastro` mandava `fixa` para grupo «por
  //    precaução», porque `combine.ts` não o lista. Os 10 `row_id` distintos
  //    dos 13 cadastros `fixa` de produção são todos LINHA do SCHEMA.
  it.each([
    "contabil", "evo", "evo_nf", "fpp", "juridico",
    "manut_ar", "manut_maq", "mkt_gestor", "mkt_social", "software",
  ])("fixa · %s é LINHA do DRE, não grupo", (row_id) => {
    expect(ROW_IDS.has(row_id)).toBe(true);
    const p = propostaDoCadastro({ kind: "fixa", row_id, label: "Y" }, SEM_CUSTOM);
    expect(p.pode && p.destino).toBe("linha");
    expect(p.pode && p.ehGrupo).toBe(false);
  });

  it("no destino extra o rótulo do cadastro viaja junto; no destino linha, não", () => {
    const g = propostaDoCadastro({ kind: "despesa", row_id: "oper", label: "Cesta básica" }, SEM_CUSTOM);
    expect(g.pode && g.label).toBe("Cesta básica");
    const l = propostaDoCadastro({ kind: "locacao", row_id: "aluguel", label: "ACADEMIA" }, SEM_CUSTOM);
    expect(l.pode && l.label).toBe(null);
  });

  it("uma custom row da unidade é linha legítima, mesmo fora do SCHEMA", () => {
    const custom = new Set(["9f1c-uma-linha-criada-pelo-usuario"]);
    const p = propostaDoCadastro(
      { kind: "fixa", row_id: "9f1c-uma-linha-criada-pelo-usuario", label: "Z" },
      custom,
    );
    expect(p.pode && p.destino).toBe("linha");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O que a ponte RECUSA. Recusar é o trabalho dela tanto quanto traduzir:
//    §3 — «não sei» nunca pode virar um destino.
// ════════════════════════════════════════════════════════════════════════
describe("o que a ponte se recusa a propor", () => {
  it("cadastro sem row_id não vira destino nenhum", () => {
    const p = propostaDoCadastro({ kind: "despesa", row_id: null, label: "Sem linha" }, SEM_CUSTOM);
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("não tem linha do DRE gravada");
  });

  it("row_id só com espaço conta como vazio", () => {
    expect(propostaDoCadastro({ kind: "despesa", row_id: "   ", label: "A" }, SEM_CUSTOM).pode).toBe(false);
  });

  it("row_id que não é nem grupo nem linha é recusado, não adivinhado", () => {
    const p = propostaDoCadastro({ kind: "despesa", row_id: "inexistente", label: "A" }, SEM_CUSTOM);
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("Não reconheço");
  });

  // 🔴 A conferência. Duas fontes discordando é «não sei» — e «não sei» não
  //    escolhe o lado mais tímido, ele para.
  it("kind de grupo com row_id de linha é recusado", () => {
    const p = propostaDoCadastro({ kind: "despesa", row_id: "aluguel", label: "A" }, SEM_CUSTOM);
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("Confira o cadastro");
  });

  it("kind de linha com row_id de grupo é recusado", () => {
    const p = propostaDoCadastro({ kind: "locacao", row_id: "ocup", label: "A" }, SEM_CUSTOM);
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("Confira o cadastro");
  });

  it("kind desconhecido não passa por engano como linha", () => {
    const p = propostaDoCadastro({ kind: "trabalhista", row_id: "ocup", label: "A" }, SEM_CUSTOM);
    expect(p.pode).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O ARAME DA EXAUSTIVIDADE. Sem ele, um `kind` novo entra em silêncio.
//
// A folha vinda do M4 Legal vai trazer um oitavo tipo de cadastro. Se as
// duas listas não o conhecerem, a ponte não pode decidir — e o certo é ela
// PARAR, não escolher o lado mais cômodo. Este teste faz o dia em que o
// tipo novo chega ser o dia em que alguém decide para onde ele aponta.
// ════════════════════════════════════════════════════════════════════════
describe("todo tipo de cadastro tem lado declarado", () => {
  it("a união das duas listas é exatamente o que ExtraKind declara", () => {
    const declarados = Object.keys(KIND_LABEL).sort();
    const cobertos = [...KINDS_DE_GRUPO, ...KINDS_DE_LINHA].sort();
    expect(cobertos).toEqual(declarados);
  });

  it("as duas listas não se sobrepõem", () => {
    const nos_dois = [...KINDS_DE_GRUPO].filter((k) => KINDS_DE_LINHA.has(k));
    expect(nos_dois).toEqual([]);
  });

  // 🔴 O caso que passava até 09/09/2026: kind que ninguém ensinou, com um
  //    row_id que por acaso é LINHA. A conferência só pegava quando o id era
  //    grupo — metade da guarda, e a metade que faltava era a permissiva.
  it("kind desconhecido com row_id de LINHA também é recusado", () => {
    const p = propostaDoCadastro({ kind: "trabalhista", row_id: "aluguel", label: "Folha" }, new Set());
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("ninguém me ensinou");
  });
});

describe("o rótulo que o banco exige", () => {
  // 🔴 `banco_conciliacoes_forma_ck` exige label não-branco no destino `extra`
  //    (medido no banco em 09/09/2026). Recusar aqui evita que o lote inteiro
  //    — que é tudo-ou-nada — falhe no item 7 de 14.
  it("cadastro de grupo sem nome é recusado, não gravado sem rótulo", () => {
    const p = propostaDoCadastro({ kind: "despesa", row_id: "oper", label: "   " }, new Set());
    expect(p.pode).toBe(false);
    expect(!p.pode && p.motivo).toContain("não tem nome");
  });

  it("o rótulo viaja aparado", () => {
    const p = propostaDoCadastro({ kind: "despesa", row_id: "oper", label: "  Cesta básica  " }, new Set());
    expect(p.pode && p.label).toBe("Cesta básica");
  });
});