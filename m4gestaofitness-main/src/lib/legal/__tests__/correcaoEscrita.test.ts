import { describe, expect, it } from "vitest";
import { aplicarCorrecao, reverterCorrecao } from "../correcao.server";
import { mesmaVigencia } from "../correcao";

type Res = { data?: unknown; error?: { message: string } | null };

/** Cliente Supabase de mentira: o teste decide o que cada operação devolve. */
function fakeCliente(
  responder: (op: { tabela: string; verbo: string; payload?: unknown }) => Res,
) {
  const chamadas: Array<{ tabela: string; verbo: string; payload?: unknown }> = [];

  function builder(tabela: string, verbo: string, payload?: unknown) {
    const registro = { tabela, verbo, payload };
    chamadas.push(registro);
    const resolver = () => {
      const r = responder(registro);
      return { data: r.data ?? null, error: r.error ?? null };
    };
    const chain: Record<string, unknown> = {
      eq: () => chain,
      in: () => chain,
      is: () => chain,
      order: () => chain,
      select: () => chain,
      maybeSingle: () => resolver(),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(resolver()).then(ok),
    };
    return chain;
  }

  const cliente = {
    from(tabela: string) {
      return {
        select: () => builder(tabela, "select"),
        update: (v: unknown) => builder(tabela, "update", v),
        insert: (v: unknown) => builder(tabela, "insert", v),
      };
    },
  };
  return { cliente, chamadas };
}

const CONTRATO = { id: "c1", unit_id: "u1", extra_id: "x1", regime_pagamento: "mes_de_uso" };
const EXTRA_ACADEMIA = {
  id: "x1",
  label: "ACADEMIA",
  monthly_value: 38000,
  start_year: 2024,
  start_month: 9,
  end_year: 2029,
  end_month: 8,
};
const TRECHO =
  "4. PRAZO DO CONTRATO: Será de 60 (sessenta) meses, com início no dia 11/11/2024, encerrando-se no dia 11/11/2029.";

function camposVigencia(over: Partial<Record<string, unknown>> = {}) {
  const base = {
    valor_texto: null as string | null,
    valor_confirmado: null as string | null,
    trecho: TRECHO,
    pagina: 3,
    documento_id: "d1",
    conferido_em: "2026-01-01T00:00:00Z",
    ...over,
  };
  return [
    { id: "k1", campo: "inicio_vigencia", valor_data: "2024-11-11", valor_num: null, ...base },
    { id: "k2", campo: "prazo_meses", valor_data: null, valor_num: 60, ...base },
  ];
}

function respostaPadrao(over: Partial<Record<string, Res>> = {}) {
  return (op: { tabela: string; verbo: string }): Res => {
    const chave = `${op.tabela}:${op.verbo}`;
    if (over[chave]) return over[chave]!;
    if (chave === "legal_contratos:select") return { data: CONTRATO };
    if (chave === "extras:select") return { data: EXTRA_ACADEMIA };
    if (chave === "legal_campos:select") return { data: camposVigencia() };
    if (chave === "extras:update") return {};
    if (chave === "legal_correcoes:insert") return {};
    return {};
  };
}

describe("aplicarCorrecao", () => {
  it("campo não conferido → recusa e não escreve nada", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({ "legal_campos:select": { data: camposVigencia({ conferido_em: null }) } }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
    ).rejects.toThrow(/Confirme os campos/);
    expect(chamadas.filter((c) => c.verbo !== "select")).toEqual([]);
  });

  it("campo corrigido à mão → recusa", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({
        "legal_campos:select": {
          data: camposVigencia({ valor_texto: "60", valor_confirmado: "72" }),
        },
      }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
    ).rejects.toThrow(/corrigido à mão/);
    expect(chamadas.filter((c) => c.verbo !== "select")).toEqual([]);
  });

  it("trecho com menos de 12 caracteres → recusa", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({ "legal_campos:select": { data: camposVigencia({ trecho: "PRAZO: 60" }) } }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
    ).rejects.toThrow(/Sem trecho de origem/);
    expect(chamadas.filter((c) => c.verbo !== "select")).toEqual([]);
  });

  it("vigência no caso real: UPDATE só nas quatro colunas do alvo, e um trecho só", async () => {
    const { cliente, chamadas } = fakeCliente(respostaPadrao());
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
      // ⭐ `correcaoId` entrou em 08/09: o pedido de correção precisa LIGAR-SE à
      // linha de `legal_correcoes` que registra o que aconteceu. Este teste
      // pegou a mudança de contrato na hora, que é o serviço dele — o `toEqual`
      // é exato de propósito.
      // ⚠️ `null` aqui porque o dublê de `insert` deste teste não devolve linha;
      // em produção vem o uuid. Que ele possa ser null é real e está tratado em
      // quem fecha o pedido: id que não veio nunca é inventado.
    ).resolves.toEqual({ ok: true, alvo: "vigencia", correcaoId: null });

    const upd = chamadas.find((c) => c.tabela === "extras" && c.verbo === "update")!;
    expect(upd.payload).toEqual({
      start_year: 2024,
      start_month: 10,
      end_year: 2029,
      end_month: 9,
      updated_by: "p1",
    });

    const ins = chamadas.find((c) => c.tabela === "legal_correcoes" && c.verbo === "insert")!;
    const linha = ins.payload as { justificativa: Array<{ campos: string[]; trecho: string }> };
    expect(linha.justificativa).toHaveLength(1);
    expect(linha.justificativa[0]!.campos).toEqual(["inicio_vigencia", "prazo_meses"]);
  });

  it("INSERT falha → o rollback roda e devolve o cadastro", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({ "legal_correcoes:insert": { error: { message: "RLS" } } }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
    ).rejects.toThrow(/O cadastro não foi alterado/);

    const updates = chamadas.filter((c) => c.tabela === "extras" && c.verbo === "update");
    expect(updates).toHaveLength(2);
    expect(updates[1]!.payload).toEqual({
      start_year: 2024,
      start_month: 9,
      end_year: 2029,
      end_month: 8,
    });
  });

  it("INSERT e rollback falham → a mensagem diz que o cadastro FOI alterado", async () => {
    let updates = 0;
    const { cliente } = fakeCliente((op) => {
      if (op.tabela === "legal_correcoes" && op.verbo === "insert") return { error: { message: "RLS" } };
      if (op.tabela === "extras" && op.verbo === "update") {
        updates += 1;
        return updates === 2 ? { error: { message: "rede caiu" } } : {};
      }
      return respostaPadrao()(op);
    });
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "vigencia", userId: "p1" }),
    ).rejects.toThrow(/o cadastro FOI alterado[\s\S]*x1[\s\S]*rede caiu/);
  });
});

describe("reverterCorrecao", () => {
  const CORRECAO = {
    id: "r1",
    extra_id: "x1",
    alvo: "vigencia",
    antes: { startYear: 2024, startMonth: 9, endYear: 2029, endMonth: 8 },
    depois: { startYear: 2024, startMonth: 10, endYear: 2029, endMonth: 9 },
    desfeito_em: null,
  };

  it("cadastro fora do estado `depois` → recusa dizendo o que está lá", async () => {
    const { cliente, chamadas } = fakeCliente((op) => {
      if (op.tabela === "legal_correcoes" && op.verbo === "select") return { data: CORRECAO };
      if (op.tabela === "extras" && op.verbo === "select") {
        return { data: { ...EXTRA_ACADEMIA, start_month: 11, end_month: 10 } };
      }
      return {};
    });
    await expect(
      reverterCorrecao(cliente as never, { correcaoId: "r1", userId: "p1" }),
    ).rejects.toThrow(/este cadastro mudou depois desta correção \(hoje está Dez\/2024 → Nov\/2029\)/);
    expect(chamadas.filter((c) => c.verbo === "update")).toEqual([]);
  });

  it("marca a correção antes de restaurar, e zero linhas marcadas aborta", async () => {
    const { cliente, chamadas } = fakeCliente((op) => {
      if (op.tabela === "legal_correcoes" && op.verbo === "select") return { data: CORRECAO };
      if (op.tabela === "extras" && op.verbo === "select") {
        return { data: { ...EXTRA_ACADEMIA, start_month: 10, end_month: 9 } };
      }
      if (op.tabela === "legal_correcoes" && op.verbo === "update") return { data: [] };
      return {};
    });
    await expect(
      reverterCorrecao(cliente as never, { correcaoId: "r1", userId: "p1" }),
    ).rejects.toThrow(/já foi desfeita/);
    expect(chamadas.filter((c) => c.tabela === "extras" && c.verbo === "update")).toEqual([]);
  });
});

describe("mesmaVigencia", () => {
  it("com fim nulo dos dois lados não afirma igualdade", () => {
    const aberta = { startYear: 2023, startMonth: 0, endYear: null, endMonth: null };
    expect(mesmaVigencia(aberta, { ...aberta })).toBe(false);
  });
});

// ---- escalonamento: a única correção que escreve em `meta` ----

const EXTRA_COM_META = {
  ...EXTRA_ACADEMIA,
  meta: { financiamento: { banco: "Santander" }, steps: [{ year: 2024, month: 8, value: 1 }] },
};

function camposEscalonamento(over: Partial<Record<string, unknown>> = {}) {
  const base = {
    valor_texto: null as string | null,
    valor_confirmado: null as string | null,
    trecho: TRECHO,
    pagina: 3,
    documento_id: "d1",
    conferido_em: "2026-01-01T00:00:00Z",
    ...over,
  };
  return [
    { id: "k1", campo: "inicio_vigencia", valor_data: "2024-11-11", valor_num: null, ...base },
    { id: "k3", campo: "aluguel_mensal", valor_data: null, valor_num: 38000, ...base },
  ];
}

const FAIXAS = [
  {
    id: "f1", ordem: 1, valor: 40000, vencimento: "2025-01-10",
    referencia_ano: null, referencia_mes: null, documento_id: "d1", pagina: 4,
    trecho: "O aluguel passa a R$ 40.000,00 a partir de janeiro de 2025.",
    conferido_em: "2026-01-01T00:00:00Z",
  },
  {
    id: "f2", ordem: 2, valor: 42000, vencimento: "2026-01-10",
    referencia_ano: null, referencia_mes: null, documento_id: "d1", pagina: 4,
    trecho: "O aluguel passa a R$ 42.000,00 a partir de janeiro de 2026.",
    conferido_em: "2026-01-01T00:00:00Z",
  },
];

function respostaEscalonamento(over: Partial<Record<string, Res>> = {}) {
  return respostaPadrao({
    "extras:select": { data: EXTRA_COM_META },
    "legal_campos:select": { data: camposEscalonamento() },
    "legal_faixas:select": { data: FAIXAS },
    ...over,
  });
}

describe("aplicarCorrecao — escalonamento", () => {
  it("grava steps por mesclarMeta e preserva o resto do meta", async () => {
    const { cliente, chamadas } = fakeCliente(respostaEscalonamento());
    await aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "escalonamento", userId: "u" });
    const upd = chamadas.find((c) => c.tabela === "extras" && c.verbo === "update")!;
    const meta = (upd.payload as { meta: Record<string, unknown> }).meta;
    expect(meta["financiamento"]).toEqual({ banco: "Santander" });
    expect(meta["steps"]).toEqual([
      { year: 2024, month: 9, value: 38000 },
      { year: 2025, month: 0, value: 40000 },
      { year: 2026, month: 0, value: 42000 },
    ]);
    expect((upd.payload as Record<string, unknown>)["monthly_value"]).toBeUndefined();
  });

  it("degrau não conferido → recusa e não escreve", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaEscalonamento({ "legal_faixas:select": { data: [FAIXAS[0], { ...FAIXAS[1], conferido_em: null }] } }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "escalonamento", userId: "u" }),
    ).rejects.toThrow(/1 de 2/);
    expect(chamadas.some((c) => c.verbo === "update")).toBe(false);
  });

  it("aluguel do cadastro divergente → manda corrigir o aluguel primeiro", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaEscalonamento({ "extras:select": { data: { ...EXTRA_COM_META, monthly_value: 30000 } } }),
    );
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "escalonamento", userId: "u" }),
    ).rejects.toThrow(/aluguel primeiro/);
    expect(chamadas.some((c) => c.verbo === "update")).toBe(false);
  });

  it("sem faixa nenhuma → recusa", async () => {
    const { cliente } = fakeCliente(respostaEscalonamento({ "legal_faixas:select": { data: [] } }));
    await expect(
      aplicarCorrecao(cliente as never, { contratoId: "c1", alvo: "escalonamento", userId: "u" }),
    ).rejects.toThrow(/degraus/);
  });
});

describe("reverterCorrecao — escalonamento", () => {
  const CORRECAO = {
    id: "r1",
    extra_id: "x1",
    alvo: "escalonamento",
    antes: { steps: [] },
    depois: { steps: [{ year: 2025, month: 0, value: 40000 }] },
    desfeito_em: null,
  };

  it("cadastro ainda no estado depois → apaga a chave steps e mantém o resto", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({
        "legal_correcoes:select": { data: CORRECAO },
        "extras:select": { data: { ...EXTRA_ACADEMIA, meta: { financiamento: { banco: "X" }, steps: [{ year: 2025, month: 0, value: 40000 }] } } },
        "legal_correcoes:update": { data: [{ id: "r1" }] },
      }),
    );
    await reverterCorrecao(cliente as never, { correcaoId: "r1", userId: "u" });
    const upd = chamadas.find((c) => c.tabela === "extras" && c.verbo === "update")!;
    const meta = (upd.payload as { meta: Record<string, unknown> }).meta;
    expect(meta).toEqual({ financiamento: { banco: "X" } });
  });

  it("cadastro mudou depois → recusa sem marcar nem escrever", async () => {
    const { cliente, chamadas } = fakeCliente(
      respostaPadrao({
        "legal_correcoes:select": { data: CORRECAO },
        "extras:select": { data: { ...EXTRA_ACADEMIA, meta: { steps: [{ year: 2027, month: 0, value: 1 }] } } },
      }),
    );
    await expect(reverterCorrecao(cliente as never, { correcaoId: "r1", userId: "u" })).rejects.toThrow(/mudou/);
    expect(chamadas.some((c) => c.verbo === "update")).toBe(false);
  });
});
