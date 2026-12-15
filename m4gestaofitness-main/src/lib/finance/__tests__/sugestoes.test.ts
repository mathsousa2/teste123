import { describe, expect, it } from "vitest";
import { cobertura, sugestoesDoCadastro, type LinhaPendenteParaSugestao } from "../reconhecimento/sugestoes";
import type { Extra } from "../combine";

const extra = (p: { id: string; kind: string; label: string; row_id: string; monthly_value: number; installments_total?: number }): Extra =>
  ({
    id: p.id, unit_id: "rdp", kind: p.kind, label: p.label, row_id: p.row_id,
    monthly_value: p.monthly_value as never,
    start_year: 2026, start_month: 1, end_year: null, end_month: null,
    installments_total: p.installments_total ?? null,
    notes: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    updated_by: null, meta: null, category: null, imovel_id: null,
  }) as Extra;

let n = 0;
const linha = (p: Partial<LinhaPendenteParaSugestao> & { valor: number }): LinhaPendenteParaSugestao => ({
  id: p.id ?? `t${++n}`,
  valor: p.valor,
  resta: p.resta ?? Math.abs(p.valor),
  alocado: p.alocado ?? 0,
  creditoDebito: p.creditoDebito ?? "DEBITO",
  dataLancamento: p.dataLancamento ?? "2026-08-10",
  historico: p.historico ?? "PIX ENVIADO",
  complemento: p.complemento ?? "",
});

const SEM_CUSTOM: ReadonlySet<string> = new Set();

// Os cadastros de produção que a medição de 09/09/2026 encontrou em agosto.
// ⚠️ Financiamento aponta para `principal` desde 15/09/2026 (D1/D25); era `emprestimos`.
const CADASTRO = [
  extra({ id: "fgi2", kind: "financiamento", label: "FGI 2 MILHOES", row_id: "principal", monthly_value: 66193.32 }),
  extra({ id: "alug", kind: "locacao", label: "ACADEMIA", row_id: "aluguel", monthly_value: 38000 }),
  extra({ id: "cesta", kind: "despesa", label: "Cesta básica", row_id: "pessoal", monthly_value: 117.83 }),
  extra({ id: "soft", kind: "fixa", label: "Conciliação Bancária", row_id: "software", monthly_value: 299 }),
];

describe("o cartão é uma seleção já feita", () => {
  it("junta num cartão só todas as linhas que o mesmo cadastro explica", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000 }), linha({ valor: -38000 }), linha({ valor: -1234 })],
      CADASTRO, 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes).toHaveLength(1);
    // ⚠️ Sem complemento, o banco não identifica ninguém — o título continua
    //    sendo o cadastro, que é a melhor coisa que a tela tem para chamá-lo.
    expect(s.cartoes[0].label).toBe("ACADEMIA");
    expect(s.cartoes[0].porque).toContain("ACADEMIA");
    expect(s.cartoes[0].linhas).toHaveLength(2);
    expect(s.cartoes[0].soma).toBe(76000);
  });

  // 🔴 `resta` é o que a gravação usa (`conciliacao.tsx` monta o item com
  //    `p.resta`), então é o que a soma do cartão tem de mostrar. Somar
  //    `valor` faria o cartão prometer um número e gravar outro.
  it("a soma é a dos `resta`, que é o que a gravação escreve", () => {
    const s = sugestoesDoCadastro([linha({ valor: -38000, resta: 38000 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes[0].soma).toBe(38000);
  });

  it("casa pelo valor absoluto — o extrato manda saída com sinal", () => {
    const s = sugestoesDoCadastro([linha({ valor: -66193.32 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes[0].porque).toContain("FGI 2 MILHOES");
  });

  it("os cartões vêm do maior valor para o menor", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000 }), linha({ valor: -66193.32 })],
      CADASTRO, 2026, 7, SEM_CUSTOM, "rdp",
    );
    // A ordem é por valor; o título de ambos é o texto do banco.
    expect(s.cartoes.map((c) => c.soma)).toEqual([66193.32, 38000]);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A propriedade que faz o painel caber na tela que já existe.
//    `destinosPara` (banco.ts:214) corta a oferta quando a seleção mistura
//    entrada e saída: sobram só «Linha do DRE» e «Não é DRE». Um cartão de
//    sinal misto ofereceria menos destinos do que promete.
// ════════════════════════════════════════════════════════════════════════
describe("nenhum cartão mistura entrada com saída", () => {
  it("uma entrada do mesmo valor não entra no cartão de uma despesa", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000 }), linha({ valor: 38000, creditoDebito: "CREDITO" })],
      CADASTRO, 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes).toHaveLength(1);
    expect(s.cartoes[0].linhas).toHaveLength(1);
    expect(s.cartoes[0].entrou).toBe(false);
  });

  it("todo cartão tem um sinal só, sempre", () => {
    const comEntrada = [
      ...CADASTRO,
      extra({ id: "rec", kind: "entrada", label: "Aporte", row_id: "rec", monthly_value: 38000 }),
    ];
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000 }), linha({ valor: 38000, creditoDebito: "CREDITO" })],
      comEntrada, 2026, 7, SEM_CUSTOM, "rdp",
    );
    for (const c of s.cartoes) {
      const sinais = new Set(c.linhas.map((l) => l.creditoDebito !== "DEBITO"));
      expect(sinais.size).toBe(1);
      expect([...sinais][0]).toBe(c.entrou);
    }
  });
});

describe("para onde cada cartão aponta", () => {
  it("cadastro de grupo vira destino extra, levando o rótulo junto", () => {
    const s = sugestoesDoCadastro([linha({ valor: -117.83 * 3 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    // R$ 353,49 não é o valor do cadastro; nada casa. O caso do grupo abaixo.
    expect(s.cartoes).toHaveLength(0);

    const c = [extra({ id: "cesta", kind: "despesa", label: "Cesta básica", row_id: "pessoal", monthly_value: 4000 })];
    const g = sugestoesDoCadastro([linha({ valor: -4000 })], c, 2026, 7, SEM_CUSTOM, "rdp");
    expect(g.cartoes[0].proposta.pode && g.cartoes[0].proposta.destino).toBe("extra");
    expect(g.cartoes[0].proposta.pode && g.cartoes[0].proposta.label).toBe("Cesta básica");
  });

  it("cadastro de linha vira destino linha, sem rótulo", () => {
    const s = sugestoesDoCadastro([linha({ valor: -38000 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.destino).toBe("linha");
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.label).toBe(null);
  });

  // 🔴 DESPESA FIXA NÃO PROPÕE MAIS — decisão do Gustavo em 09/09/2026.
  //
  // Ela é recorrente e redonda, e redondo colide com tudo. Medido, os valores
  // dos 13 cadastros `fixa` de Rio das Pedras: 0 · 75 · 299 · 690,87 · 880 ·
  // 1.000 · 1.440 · 1.500 · 2.000 — um só é distintivo. E o de R$ 1.500 casava
  // com 32 débitos de SETE contrapartes diferentes.
  //
  // ⭐ Ela continua no DRE, continua projetando e continua na pergunta
  //    somar × substituir. O que ela deixa de fazer é PROPOR.
  //    A tradução fixa → LINHA do DRE segue testada em destinoDoCadastro.test.ts.
  it("despesa fixa não vira cartão, mesmo com o valor batendo exato", () => {
    const s = sugestoesDoCadastro([linha({ valor: -299 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(0);
  });

  it("e os outros tipos continuam propondo", () => {
    const s = sugestoesDoCadastro([linha({ valor: -38000 })], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.rowId).toBe("aluguel");
  });

  // 🔴 `conciliacao.tsx` não valida o rowId: `confirmarPronto` só testa `!!rowId`
  //    e `nomeLinha` devolve o id cru quando não acha. Quem recusa é aqui.
  it("cadastro com row_id que não existe no DRE vira cartão SEM botão", () => {
    const c = [extra({ id: "x", kind: "despesa", label: "Fantasma", row_id: "nao_existe", monthly_value: 5000 })];
    const s = sugestoesDoCadastro([linha({ valor: -5000 })], c, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(1);
    expect(s.cartoes[0].proposta.pode).toBe(false);
    // E não conta na cobertura: o painel não pode prometer o que não oferece.
    expect(cobertura(s)).toEqual({ linhas: 0, valor: 0 });
  });
});

describe("o que o painel se recusa a sugerir", () => {
  // ⚠️ Dois cadastros do mesmo valor: escolher por quem não sabe é o
  //    casamento por coincidência com aparência de certeza.
  it("valor que bate com dois cadastros vira pergunta, não cartão", () => {
    const c = [
      extra({ id: "a", kind: "despesa", label: "Jurídico", row_id: "oper", monthly_value: 1000 }),
      extra({ id: "b", kind: "despesa", label: "Marketing", row_id: "mkt", monthly_value: 1000 }),
    ];
    const s = sugestoesDoCadastro([linha({ valor: -1000 })], c, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(0);
    expect(s.ambiguas).toHaveLength(1);
    expect(s.ambiguas[0].porque).toContain("Só você sabe qual é");
  });

  // 🔴 Mexer num lançamento já parcialmente classificado pisaria numa decisão
  //    em curso — e obrigaria o cartão a mostrar dois números diferentes.
  it("lançamento com parte já classificada fica de fora, e é contado", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000, alocado: 1000, resta: 37000 })],
      CADASTRO, 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes).toHaveLength(0);
    expect(s.parcialmenteClassificados).toBe(1);
  });

  it("abaixo do piso de R$ 200 não sugere nada, mesmo com cadastro exato", () => {
    const c = [extra({ id: "a", kind: "despesa", label: "Assentos", row_id: "manut", monthly_value: 99.98 })];
    expect(sugestoesDoCadastro([linha({ valor: -99.98 })], c, 2026, 7, SEM_CUSTOM, "rdp").cartoes).toHaveLength(0);
  });

  it("cadastro fora de vigência no mês não sugere", () => {
    const s = sugestoesDoCadastro([linha({ valor: -38000 })], CADASTRO, 2025, 0, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(0);
  });

  it("fila vazia devolve painel vazio, não erro", () => {
    const s = sugestoesDoCadastro([], CADASTRO, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s).toEqual({ cartoes: [], ambiguas: [], parcialmenteClassificados: 0 });
  });

  // ⚠️ §3: cadastro que não veio é «não sei», e quem diz isso é a tela — aqui
  //    a lista vazia só pode significar «nenhum cadastro casou».
  it("sem cadastro nenhum, nenhum cartão — e nenhuma ambiguidade inventada", () => {
    const s = sugestoesDoCadastro([linha({ valor: -38000 })], [], 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(0);
    expect(s.ambiguas).toHaveLength(0);
  });
});

describe("a cobertura que o painel anuncia", () => {
  it("conta linhas e valor só do que tem botão", () => {
    const c = [
      extra({ id: "ok", kind: "locacao", label: "ACADEMIA", row_id: "aluguel", monthly_value: 38000 }),
      extra({ id: "ruim", kind: "despesa", label: "Fantasma", row_id: "nao_existe", monthly_value: 5000 }),
    ];
    const s = sugestoesDoCadastro(
      [linha({ valor: -38000 }), linha({ valor: -38000 }), linha({ valor: -5000 })],
      c, 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(cobertura(s)).toEqual({ linhas: 2, valor: 76000 });
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A UNIDADE, que era o buraco mais sério — e não foi eu que o achei.
//
// `lerCadastro` casa por valor, mês e direção, nunca por unidade; e
// `banco_conciliar` tira o `unit_id` da CONTA, nunca do cadastro. Um débito
// de Rio das Pedras que bata com um cadastro da Aricanduva casaria como
// «casou», com uma justificativa que descreve outra academia.
// ════════════════════════════════════════════════════════════════════════
describe("o cadastro é o da unidade da conta, e de mais nenhuma", () => {
  it("cadastro de outra unidade não explica lançamento desta", () => {
    const outra = [{ ...extra({ id: "a", kind: "locacao", label: "ALUGUEL ARI", row_id: "aluguel", monthly_value: 38000 }), unit_id: "ari" } as Extra];
    expect(sugestoesDoCadastro([linha({ valor: -38000 })], outra, 2026, 7, SEM_CUSTOM, "rdp").cartoes).toHaveLength(0);
    expect(sugestoesDoCadastro([linha({ valor: -38000 })], outra, 2026, 7, SEM_CUSTOM, "ari").cartoes).toHaveLength(1);
  });

  // ⭐ E a unidade efetiva de um financiamento não é `unit_id`: `combine.ts:71`
  //    deixa `meta.paid_by_unit_id` sobrepor, porque quem paga é quem lança.
  //    Usar `unit_id` aqui seria uma versão simplificada da regra do DRE — e
  //    versão simplificada de regra de dinheiro é regra diferente.
  it("financiamento pago por outra unidade segue quem paga", () => {
    const pago = [{
      ...extra({ id: "f", kind: "financiamento", label: "CDC", row_id: "principal", monthly_value: 9846.72 }),
      unit_id: "ari",
      meta: { paid_by_unit_id: "rdp" },
    } as Extra];
    expect(sugestoesDoCadastro([linha({ valor: -9846.72 })], pago, 2026, 7, SEM_CUSTOM, "rdp").cartoes).toHaveLength(1);
    expect(sugestoesDoCadastro([linha({ valor: -9846.72 })], pago, 2026, 7, SEM_CUSTOM, "ari").cartoes).toHaveLength(0);
  });
});
// ════════════════════════════════════════════════════════════════════════
// 🔴 AS DUAS SINTÉTICAS DO CRONOGRAMA (D1/D25, 15/09/2026) viram UM cartão.
//
// `extras.server.ts` emite `principal` (amortização) e `juros_fin` (juros) por
// contrato/mês, as duas com a parcela inteira em `meta.parcela`. O débito do
// banco é a parcela inteira: casa com a do principal, e a proposta é LINHA
// `principal`. A dos juros traz `desdobrada_de` e não casa — senão o mesmo
// débito viraria dois cartões, ou um débito igual aos juros viraria «casou».
// A quebra 7.000 + 2.846,72 é sintética; a parcela R$ 9.846,72 é a real.
// ════════════════════════════════════════════════════════════════════════
describe("o par de sintéticas do financiamento", () => {
  const quebra = { parcela: 9846.72, amortizacao: 7000, juros: 2846.72, contrato_id: "cdc370" };
  const par = [
    { ...extra({ id: "fin-rdp-2026-7-principal-cdc370", kind: "financiamento", label: "CDC 370K", row_id: "principal", monthly_value: 7000 }), meta: quebra } as Extra,
    { ...extra({ id: "fin-rdp-2026-7-juros_fin-cdc370", kind: "financiamento", label: "CDC 370K", row_id: "juros_fin", monthly_value: 2846.72 }), meta: { ...quebra, desdobrada_de: "fin-rdp-2026-7-principal-cdc370" } } as Extra,
  ];

  it("o débito da parcela inteira vira um cartão só, para a linha `principal`", () => {
    const s = sugestoesDoCadastro([linha({ valor: -9846.76 })], par, 2026, 7, SEM_CUSTOM, "rdp");
    expect(s.cartoes).toHaveLength(1);
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.destino).toBe("linha");
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.rowId).toBe("principal");
    expect(s.cartoes[0].valorEsperadoNoMes).toBe(9846.72);
  });

  it("nem a amortização nem os juros sozinhos viram cartão", () => {
    expect(sugestoesDoCadastro([linha({ valor: -7000 })], par, 2026, 7, SEM_CUSTOM, "rdp").cartoes).toHaveLength(0);
    expect(sugestoesDoCadastro([linha({ valor: -2846.72 })], par, 2026, 7, SEM_CUSTOM, "rdp").cartoes).toHaveLength(0);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 AS DUAS FONTES, E O CASO QUE JÁ CUSTOU DINHEIRO.
//
// Medido em 09/09/2026: QUATRO linhas de R$ 66.193,32 e ONZE de R$ 20.189,48,
// todas com `complemento = "lepada"`. Cada uma é, ao mesmo tempo, pagamento
// para empresa do grupo E parcela de financiamento. `PARES_MEDIDOS` guarda a
// inversão com custo de R$ 25.666,39.
// ════════════════════════════════════════════════════════════════════════
import { type Contraparte } from "../reconhecimento/fonteContraparte";

const LEPADA: Contraparte = {
  documento: "31652586000100", nome: "LEPADA", apelido: "LEPADA",
  tipo: "grupo", rowId: null, competenciaOffsetMeses: 0,
};
const WELLHUB: Contraparte = {
  documento: "15664649000184", nome: "GPBR PARTICIPACOES LTDA.", apelido: "Wellhub",
  tipo: "agregador", rowId: "gympass", competenciaOffsetMeses: -1,
};
const FGI = extra({ id: "fgi", kind: "financiamento", label: "FGI 2 MILHOES", row_id: "principal", monthly_value: 66193.32 });

describe("quando as duas fontes respondem a mesma linha", () => {
  it("o cadastro vence a contraparte — é parcela, não transferência", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -66193.32, complemento: "lepada" })],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp", [LEPADA],
    );
    expect(s.cartoes).toHaveLength(1);
    expect(s.cartoes[0].fonte).toBe("cadastro");
    expect(s.cartoes[0].porque).toContain("FGI 2 MILHOES");
    // ⭐ E o título é o que o banco escreveu, que aqui identifica de verdade.
    expect(s.cartoes[0].label).toBe("PIX ENVIADO · lepada");
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.rowId).toBe("principal");
  });

  // 🔴 A perdedora NÃO é descartada: é a segunda leitura, e a tela a mostra.
  it("a leitura perdedora vem junto, dizendo o que ela via", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -66193.32, complemento: "lepada" })],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp", [LEPADA],
    );
    expect(s.cartoes[0].outras.map((o) => o.fonte)).toContain("contraparte");
    expect(s.cartoes[0].outras[0].porque).toContain("LEPADA");
  });

  it("sem cadastro que explique, a contraparte responde sozinha", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -3092.56, complemento: "lepada" })],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp", [LEPADA],
    );
    expect(s.cartoes[0].fonte).toBe("contraparte");
    // ⚠️ E não propõe destino: a LEPADA não tem linha do DRE cadastrada.
    expect(s.cartoes[0].proposta.pode).toBe(false);
  });
});

describe("prova e pista", () => {
  it("casar por documento sai como prova, e pode ir para lote", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: 12000, creditoDebito: "CREDITO", complemento: "TED 15664649000184" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [WELLHUB],
    );
    expect(s.cartoes[0].forca).toBe("prova");
    expect(s.cartoes[0].confirmavelEmLote).toBe(true);
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.rowId).toBe("gympass");
  });

  // 🔴 Substring em nome não vira prova. É o freio do erro de R$ 25.666,39.
  it("casar por nome sai como pista, e NÃO pode ir para lote", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -3092.56, complemento: "lepada" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [LEPADA],
    );
    expect(s.cartoes[0].forca).toBe("pista");
    expect(s.cartoes[0].confirmavelEmLote).toBe(false);
  });

  it("o cadastro é pista por natureza — casa por valor", () => {
    const s = sugestoesDoCadastro([linha({ valor: -66193.32 })], [FGI], 2026, 7, SEM_CUSTOM, "rdp", []);
    expect(s.cartoes[0].forca).toBe("pista");
  });

  // ⚠️ Uma linha do lote que caia para pista rebaixa o cartão inteiro: se a
  //    fonte calou numa, a decisão do lote merece a segunda leitura.
  it("uma linha em pista rebaixa o cartão inteiro", () => {
    const s = sugestoesDoCadastro(
      [
        linha({ valor: 12000, creditoDebito: "CREDITO", complemento: "TED 15664649000184" }),
        linha({ valor: 9000, creditoDebito: "CREDITO", complemento: "credito wellhub" }),
      ],
      [], 2026, 7, SEM_CUSTOM, "rdp", [WELLHUB],
    );
    const c = s.cartoes.find((x) => x.linhas.length === 2);
    expect(c?.forca).toBe("pista");
    expect(c?.confirmavelEmLote).toBe(false);
  });
});

// 🔴 `lerCadastro` casa por direção; `lerContraparte` NÃO. Sem o sinal na
//    chave, a LEPADA faria um cartão com entrada e saída — e `destinosPara`
//    corta a oferta para «Linha do DRE» e «Não é DRE» quando os sinais se
//    misturam, ou seja o cartão prometeria mais do que entrega.
describe("nenhum cartão de contraparte mistura sinal", () => {
  it("entrada e saída da mesma contraparte viram DOIS cartões", () => {
    const s = sugestoesDoCadastro(
      [
        linha({ valor: -5000, complemento: "lepada" }),
        linha({ valor: 5000, creditoDebito: "CREDITO", complemento: "lepada" }),
      ],
      [], 2026, 7, SEM_CUSTOM, "rdp", [LEPADA],
    );
    expect(s.cartoes).toHaveLength(2);
    expect(new Set(s.cartoes.map((c) => c.entrou))).toEqual(new Set([true, false]));
    for (const c of s.cartoes) {
      expect(new Set(c.linhas.map((l) => l.creditoDebito !== "DEBITO")).size).toBe(1);
    }
  });
});

describe("a competência que o agregador desloca", () => {
  // ⭐ Wellhub e TotalPass pagam em M o que foi consumido em M−1.
  it("o cartão do Wellhub carrega o deslocamento de um mês", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: 12000, creditoDebito: "CREDITO", complemento: "TED 15664649000184" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [WELLHUB],
    );
    expect(s.cartoes[0].competenciaOffsetMeses).toBe(-1);
  });

  it("cartão de cadastro não desloca nada", () => {
    const s = sugestoesDoCadastro([linha({ valor: -66193.32 })], [FGI], 2026, 7, SEM_CUSTOM, "rdp", []);
    expect(s.cartoes[0].competenciaOffsetMeses).toBe(0);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 «ELE PEGOU O PRIMEIRO VALOR DE 1500 QUE VIU E MARCOU?» — pegou.
//
// A fonte `cadastro` casa por VALOR, direção e mês, e mais nada: nunca olha
// com quem foi o lançamento. Medido em Rio das Pedras em 09/09/2026: 32
// débitos de ~R$ 1.500,00, de SETE contrapartes diferentes, 3 a 5 por mês —
// e nenhuma se chama «Social Media». O cartão dizia «Está no cadastro do
// Finance como «Social Media»», que é afirmação de identidade.
//
// A lógica estava certa (`ordem.ts` chama esta fonte de PISTA). A FRASE é que
// prometia o que a fonte não sabe — e o cartão precisava de um número.
// ════════════════════════════════════════════════════════════════════════
describe("o cadastro casa por valor, e a tela tem de dizer isso", () => {
  // ⚠️ Era um cadastro `fixa` até 09/09/2026 — justamente o «Social Media»
  //    que fez o Gustavo mandar tirar a proposta por valor. Fixa não propõe
  //    mais; o defeito que estes testes descrevem continua valendo para os
  //    outros tipos, que ainda casam por valor.
  const SOCIAL = extra({ id: "sm", kind: "despesa", label: "Material de escritório", row_id: "oper", monthly_value: 1500 });

  it("um cadastro mensal casa com TODOS os lançamentos do mesmo valor", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -1500 }), linha({ valor: -1500 }), linha({ valor: -1500 })],
      [SOCIAL], 2026, 7, SEM_CUSTOM, "rdp", [],
    );
    expect(s.cartoes).toHaveLength(1);
    // 🔴 Três lançamentos de contrapartes que podem não ter relação nenhuma.
    expect(s.cartoes[0].linhas).toHaveLength(3);
  });

  it("o cartão carrega o que o cadastro espera, para a tela poder comparar", () => {
    const s = sugestoesDoCadastro([linha({ valor: -1500 })], [SOCIAL], 2026, 7, SEM_CUSTOM, "rdp", []);
    expect(s.cartoes[0].valorEsperadoNoMes).toBe(1500);
  });

  it("a frase NÃO afirma identidade — diz que o valor bate", () => {
    const s = sugestoesDoCadastro([linha({ valor: -1500 })], [SOCIAL], 2026, 7, SEM_CUSTOM, "rdp", []);
    const porque = s.cartoes[0].porque;
    expect(porque).toContain("espera este valor neste mês");
    expect(porque).toContain("Casou pelo VALOR");
    // O que ela não pode mais dizer.
    expect(porque).not.toContain("Está no cadastro do Finance como");
  });

  // ⚠️ A contraparte não casa por valor, então não tem o que comparar.
  it("cartão de contraparte não carrega valor esperado", () => {
    const wellhub = {
      documento: "15664649000184", nome: "GPBR", apelido: "Wellhub",
      tipo: "agregador", rowId: "gympass", competenciaOffsetMeses: -1,
    };
    const s = sugestoesDoCadastro(
      [linha({ valor: 900, creditoDebito: "CREDITO", complemento: "15664649000184" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [wellhub],
    );
    expect(s.cartoes[0].valorEsperadoNoMes).toBe(null);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A TERCEIRA FONTE, E A TENSÃO QUE ELA EXPÕE.
//
// `historico` é PROVA — é o rótulo que o Santander imprime, não um nome que
// alguém digitou. `cadastro` é PISTA — casa por valor. E ainda assim o
// cadastro vem ANTES na ordem.
//
// ⭐ `ordem.ts` já explica por quê: «a ordem diz QUAL pergunta responde a
// linha; a força diz QUANTA confiança a resposta merece». Um cadastro é a
// decisão de uma PESSOA sobre aquele dinheiro; o histórico é o rótulo do
// banco. Quando os dois falam, a decisão da pessoa ganha.
//
// ⚠️ E o preço disso fica VISÍVEL: a leitura perdedora vai para `outras`, e a
// tela mostra «Também: O banco escreveu …». Quem conferir vê as duas.
// ════════════════════════════════════════════════════════════════════════
describe("o histórico, e a ordem contra a força", () => {
  it("o banco identificando a linha é prova, e vale sozinho", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: 4_200, creditoDebito: "CREDITO", historico: "PAGAMENTO CARTAO DE CREDITO" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [],
    );
    expect(s.cartoes[0].fonte).toBe("historico");
    expect(s.cartoes[0].forca).toBe("prova");
    expect(s.cartoes[0].confirmavelEmLote).toBe(true);
    expect(s.cartoes[0].proposta.pode && s.cartoes[0].proposta.rowId).toBe("vendas");
  });

  // 🔴 A tensão: pista de ordem superior vence prova de ordem inferior.
  it("o cadastro vence o histórico — e o histórico aparece como segunda leitura", () => {
    const aporte = extra({ id: "ap", kind: "entrada", label: "Aporte do sócio", row_id: "rec", monthly_value: 4_200 });
    const s = sugestoesDoCadastro(
      [linha({ valor: 4_200, creditoDebito: "CREDITO", historico: "PAGAMENTO CARTAO DE CREDITO" })],
      [aporte], 2026, 7, SEM_CUSTOM, "rdp", [],
    );
    expect(s.cartoes[0].fonte).toBe("cadastro");
    // ⚠️ E o preço fica visível: quem conferir vê o que o banco escreveu.
    expect(s.cartoes[0].outras.map((o) => o.fonte)).toContain("historico");
    expect(s.cartoes[0].outras.find((o) => o.fonte === "historico")?.porque)
      .toContain("PAGAMENTO CARTAO DE CREDITO");
  });

  // ⚠️ Estorno não é destino. Uma tarifa que ENTRA é devolução de tarifa, e
  //    mandá-la para «Tarifas bancárias» somaria despesa onde houve crédito.
  it("histórico na direção contrária não vira cartão", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: 169.5, creditoDebito: "CREDITO", historico: "TARIFA MENSALIDADE PACOTE SERVICOS" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [],
    );
    expect(s.cartoes).toHaveLength(0);
  });

  it("o rótulo do cartão é o que o BANCO escreveu, não um nome meu", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: 300, historico: "TARIFA AVULSA ENVIO PIX" })],
      [], 2026, 7, SEM_CUSTOM, "rdp", [],
    );
    expect(s.cartoes[0].label).toBe("TARIFA AVULSA ENVIO PIX");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O TÍTULO DO CARTÃO — pedido do Gustavo, e duas voltas até acertar.
//
// Ele apontou um cartão que dizia «CDC Life Fitness» e escondia o «PREST.
// EMPREST/FINANC. C/ GARANTIA» no rodapé: «não deveria ser o nome [do banco]
// e embaixo: está no cadastro do Finance como…?». Liderar com a conclusão é o
// defeito de identificação inteiro — a fonte casa por VALOR e não olha com
// quem foi, então o título dizia o que a fonte não sabe.
//
// ⚠️ Mas «sempre o banco» ficou PIOR: com PIX ele escreve «PIX ENVIADO», que
//    não identifica ninguém. Quem identifica é o COMPLEMENTO.
// ════════════════════════════════════════════════════════════════════════
describe("o título é o fato quando o fato identifica", () => {
  const FGI = extra({ id: "f", kind: "financiamento", label: "FGI 2 MILHOES", row_id: "principal", monthly_value: 66193.32 });

  it("com complemento, o título é o que o banco escreveu", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -66193.32, historico: "PIX ENVIADO", complemento: "lepada" })],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes[0].label).toBe("PIX ENVIADO · lepada");
    // E a conclusão do M4 continua ali, uma linha abaixo.
    expect(s.cartoes[0].porque).toContain("FGI 2 MILHOES");
  });

  it("sem complemento, o título continua sendo o cadastro", () => {
    const s = sugestoesDoCadastro(
      [linha({ valor: -66193.32, historico: "PIX ENVIADO", complemento: "" })],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes[0].label).toBe("FGI 2 MILHOES");
  });

  // ⚠️ Textos diferentes no mesmo cartão: o título de uma linha não pode valer
  //    por todas — é o mesmo defeito que a chave do cartão já corrige.
  it("com textos diferentes, o título volta a ser o cadastro", () => {
    const s = sugestoesDoCadastro(
      [
        linha({ valor: -66193.32, historico: "PIX ENVIADO", complemento: "lepada" }),
        linha({ valor: -66193.32, historico: "TED ENVIADA", complemento: "outro" }),
      ],
      [FGI], 2026, 7, SEM_CUSTOM, "rdp",
    );
    expect(s.cartoes[0].linhas).toHaveLength(2);
    expect(s.cartoes[0].label).toBe("FGI 2 MILHOES");
  });
});
