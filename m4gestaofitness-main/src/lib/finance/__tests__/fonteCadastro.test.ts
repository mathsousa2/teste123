import { describe, expect, it } from "vitest";
import { lerCadastro, porqueDoCadastro } from "../reconhecimento/fonteCadastro";
import type { Extra } from "../combine";

/** Um `extras` mínimo. Os campos que a fonte não lê ficam nulos de propósito. */
const extra = (p: Partial<Extra> & { id: string; kind: string; monthly_value: number }): Extra => ({
  id: p.id, unit_id: "rdp", kind: p.kind, label: p.label ?? p.id,
  row_id: p.row_id ?? null, monthly_value: p.monthly_value as never,
  start_year: p.start_year ?? 2026, start_month: p.start_month ?? 1,
  end_year: p.end_year ?? null, end_month: p.end_month ?? null,
  installments_total: p.installments_total ?? null,
  imovel_id: null,
  // ⚠️ `created_at` e `updated_at` são NOT NULL nos tipos regenerados hoje.
  notes: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  updated_by: null,
  meta: p.meta ?? null, category: null,
} as Extra);

const saida = (valor: number) => ({ valor, entrou: false });
const entrada = (valor: number) => ({ valor, entrou: true });

describe("lerCadastro — os casos reais de agosto/2026", () => {
  // ⚠️ Financiamento aponta para `principal` desde 15/09/2026 (D1/D25); era
  //    `emprestimos`. O valor continua sendo a parcela inteira, que é o que o banco debita.
  const cadastro = [
    extra({ id: "fgi2", kind: "financiamento", label: "FGI 2 MILHOES (PANIFICACAO ROSA)", row_id: "principal", monthly_value: 66193.32 }),
    extra({ id: "aluguel", kind: "locacao", label: "ACADEMIA", row_id: "aluguel", monthly_value: 38000 }),
    extra({ id: "iptu", kind: "iptu", label: "ACADEMIA", row_id: "iptu", monthly_value: 11857.57 }),
    extra({ id: "aporte", kind: "investimento", label: "APORTE ACADEMIA ARICANDUVA", row_id: "investimentos", monthly_value: 49862.81 }),
    extra({ id: "social", kind: "fixa", label: "Social Media", row_id: "mkt_social", monthly_value: 1500 }),
  ];

  it("o FGI 2 Milhões casa e traz a linha do DRE", () => {
    const l = lerCadastro(saida(66193.32), cadastro, 2026, 8);
    expect(l.situacao).toBe("casou");
    expect(l.situacao === "casou" && l.candidato.rowId).toBe("principal");
  });

  // 🔴 O caso que motivou a tolerância de R$ 1,00: 4 centavos de diferença
  //    entre o que o cadastro projeta e o que saiu do banco.
  it("aceita 4 centavos de diferença", () => {
    const c = [extra({ id: "cdc370", kind: "financiamento", row_id: "principal", monthly_value: 9846.72 })];
    expect(lerCadastro(saida(9846.76), c, 2026, 8).situacao).toBe("casou");
  });

  it("mas não aceita R$ 1,50 de diferença", () => {
    const c = [extra({ id: "x", kind: "financiamento", row_id: "principal", monthly_value: 1000 })];
    expect(lerCadastro(saida(1001.5), c, 2026, 8).situacao).toBe("nada");
  });

  // ⭐ O empréstimo/aporte que eu disse que o M4 não conhecia. Conhece.
  it("o APORTE ARICANDUVA de R$ 49.862,81 é reconhecido como investimento", () => {
    const l = lerCadastro(saida(49862.81), cadastro, 2026, 8);
    expect(l.situacao === "casou" && l.candidato.label).toBe("APORTE ACADEMIA ARICANDUVA");
    expect(l.situacao === "casou" && l.candidato.rowId).toBe("investimentos");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 AS DUAS SINTÉTICAS DO CRONOGRAMA (D1/D25, 15/09/2026).
//
// `extras.server.ts` emitia UMA linha `emprestimos` com a parcela inteira. Agora
// emite DUAS por contrato/mês: `principal` (monthly_value = amortização, grupo
// `caixa`) e `juros_fin` (monthly_value = juros, grupo `financeiro`). O banco
// continua debitando a PARCELA INTEIRA — e ela viaja em `meta.parcela` das duas.
// Quem casa é a do principal, pela parcela; a dos juros traz `desdobrada_de` e
// nunca casa: um débito qualquer igual aos juros não pode virar «casou».
//
// ⚠️ A quebra abaixo (7.000 + 2.846,72) é SINTÉTICA; a parcela de R$ 9.846,72
//    é a real do CDC Aricanduva 370K, e o R$ 9.846,76 é o que saiu do banco.
// ════════════════════════════════════════════════════════════════════════
describe("as duas sintéticas do cronograma", () => {
  const quebra = { parcela: 9846.72, amortizacao: 7000, juros: 2846.72, contrato_id: "cdc370" };
  const principal = extra({
    id: "fin-rdp-2026-8-principal-cdc370", kind: "financiamento", label: "CDC 370K",
    row_id: "principal", monthly_value: 7000, meta: quebra as never,
  });
  const jurosFin = extra({
    id: "fin-rdp-2026-8-juros_fin-cdc370", kind: "financiamento", label: "CDC 370K",
    row_id: "juros_fin", monthly_value: 2846.72,
    meta: { ...quebra, desdobrada_de: "fin-rdp-2026-8-principal-cdc370" } as never,
  });

  it("o principal casa pela PARCELA INTEIRA de `meta.parcela`, não pela amortização", () => {
    const l = lerCadastro(saida(9846.76), [principal, jurosFin], 2026, 8);
    expect(l.situacao).toBe("casou");
    expect(l.situacao === "casou" && l.candidato.rowId).toBe("principal");
    expect(l.situacao === "casou" && l.candidato.valorEsperado).toBe(9846.72);
    // E os juros da parcela vêm junto, para quem soma separar juros × amortização.
    expect(l.situacao === "casou" && l.candidato.juros).toBe(2846.72);
  });

  it("a amortização sozinha não é o que o banco debita — não casa", () => {
    expect(lerCadastro(saida(7000), [principal, jurosFin], 2026, 8).situacao).toBe("nada");
  });

  it("a sintética dos juros (`desdobrada_de`) nunca casa, nem com o valor exato dos juros", () => {
    expect(lerCadastro(saida(2846.72), [principal, jurosFin], 2026, 8).situacao).toBe("nada");
    expect(lerCadastro(saida(2846.72), [jurosFin], 2026, 8).situacao).toBe("nada");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A NATUREZA DO `row_id` NÃO SE TESTA MAIS AQUI, e a mudança é a lição.
//
// Este arquivo tinha um `describe` inteiro sobre «as duas namespaces», porque
// `lerCadastro` devolvia um campo `rowIdEhGrupo`. O campo saiu: um booleano só
// diz «é grupo» e «não é grupo», e «não é grupo» era lido como «é linha» —
// então id que não existe em lado nenhum virava linha por omissão.
//
// ⭐ Quem responde agora é `propostaDoCadastro`, que tem TRÊS respostas: grupo,
//    linha e RECUSO. As asserções estão em `destinoDoCadastro.test.ts`, junto
//    com o arame que congela «nenhum id de grupo é também id de linha».
//    Teste que segue o código é teste que continua dizendo a verdade.
// ════════════════════════════════════════════════════════════════════════

describe("o que a fonte se recusa a fazer", () => {
  // 🔴 O piso veio de medição: «Assentos (Vestiário) R$ 99,98» casou com SEIS
  //    linhas diferentes de agosto.
  it("abaixo de R$ 200 não casa com nada, mesmo havendo cadastro exato", () => {
    const c = [extra({ id: "assentos", kind: "despesa", row_id: "manut", monthly_value: 99.98 })];
    expect(lerCadastro(saida(99.98), c, 2026, 8).situacao).toBe("abaixo-do-piso");
  });

  it("dois cadastros com o mesmo valor NÃO viram escolha: viram pergunta", () => {
    const c = [
      extra({ id: "a", kind: "despesa", label: "Jurídico", row_id: "juridico", monthly_value: 1000 }),
      extra({ id: "b", kind: "despesa", label: "Maquinário / Preventiva", row_id: "manut_maq", monthly_value: 1000 }),
    ];
    const l = lerCadastro(saida(1000), c, 2026, 8);
    expect(l.situacao).toBe("varios");
    expect(l.situacao === "varios" && l.candidatos).toHaveLength(2);
    expect(porqueDoCadastro(l)).toContain("Só você sabe qual é");
  });

  // ⚠️ Direção: cadastro de entrada não pode explicar uma saída.
  it("um cadastro de ENTRADA não casa com uma saída do mesmo valor", () => {
    const c = [extra({ id: "e", kind: "entrada", row_id: "outras", monthly_value: 11000 })];
    expect(lerCadastro(saida(11000), c, 2026, 8).situacao).toBe("nada");
    expect(lerCadastro(entrada(11000), c, 2026, 8).situacao).toBe("casou");
  });
});

describe("a vigência do cadastro", () => {
  it("cadastro que começa em setembro não explica agosto", () => {
    const c = [extra({ id: "x", kind: "despesa", row_id: "oper", monthly_value: 5000, start_year: 2026, start_month: 9 })];
    expect(lerCadastro(saida(5000), c, 2026, 8).situacao).toBe("nada");
    expect(lerCadastro(saida(5000), c, 2026, 9).situacao).toBe("casou");
  });

  it("cadastro parcelado morre quando as parcelas acabam", () => {
    const c = [extra({ id: "p", kind: "investimento", row_id: "investimentos", monthly_value: 500, start_year: 2026, start_month: 1, installments_total: 3 })];
    expect(lerCadastro(saida(500), c, 2026, 3).situacao).toBe("casou");
    expect(lerCadastro(saida(500), c, 2026, 4).situacao).toBe("nada");
  });

  // ⭐ A locação tem DEGRAUS: o aluguel muda de valor ao longo do contrato, e
  //    `effectiveMonthlyValue` já sabia disso antes de eu chegar.
  it("a locação com degrau casa pelo valor do mês, não pelo valor base", () => {
    const c = [extra({
      id: "loc", kind: "locacao", row_id: "aluguel", monthly_value: 38000,
      meta: { steps: [{ year: 2026, month: 7, value: 41000 }] } as never,
    })];
    expect(lerCadastro(saida(38000), c, 2026, 6).situacao).toBe("casou");
    expect(lerCadastro(saida(41000), c, 2026, 8).situacao).toBe("casou");
    expect(lerCadastro(saida(38000), c, 2026, 8).situacao).toBe("nada");
  });
});
