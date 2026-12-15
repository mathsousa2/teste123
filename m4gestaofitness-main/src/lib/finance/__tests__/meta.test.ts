import { describe, expect, it } from "vitest";
import { mesclarMeta, META_CADASTRO } from "../meta";
import { gravarExtra } from "../extras.server";

type Res = { data?: unknown; error?: { message: string } | null };

function fakeCliente(responder: (op: { tabela: string; verbo: string; payload?: unknown }) => Res) {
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
      single: () => resolver(),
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

const FICHA = {
  banco: "Santander",
  agencia: "0123",
  nro_contrato: "998877",
  taxa_am: 1.42,
  cet_aa: 19.8,
  valor_iof: 3200.5,
  valor_tac: 900,
  valor_liberado: 400000,
  valor_financiado: 420000,
  saldo_devedor: { valor: 310000, consultado_em: "2026-08-10" },
  primeira_parcela: "2025-01-10",
  ultimo_vencimento: "2029-12-10",
  era_kind: "investimento",
  reclassificado_em: "2026-08-10",
  carencia_valores: [1, 2, 3, 4, 5, 6],
  juros_ajuste_carencia: 1234.56,
  quitado_em: null,
  sem_contrato: false,
  steps: [{ year: 2026, month: 2, value: 7000 }],
  vencimento: { dia: 10, ultimo_dia: false, regime: "mes_de_uso" },
};

describe("mesclarMeta", () => {
  it("preserva a ficha inteira quando o formulário não manda nada", () => {
    const out = mesclarMeta(FICHA, {}, META_CADASTRO);
    for (const k of Object.keys(FICHA)) {
      if ((META_CADASTRO as readonly string[]).includes(k)) continue;
      expect(out[k]).toEqual(FICHA[k as keyof typeof FICHA]);
    }
    expect(Object.keys(out).length).toBe(Object.keys(FICHA).length - 2);
  });

  it("remove chave do formulário desligada e mantém o resto", () => {
    const out = mesclarMeta(FICHA, {}, META_CADASTRO);
    expect(out.steps).toBeUndefined();
    expect(out.era_kind).toBe("investimento");
  });

  it("atual inválido vira {} sem lançar", () => {
    for (const v of [null, [], "texto", 7, undefined]) {
      expect(mesclarMeta(v, undefined, META_CADASTRO)).toEqual({});
    }
  });

  it("chave enviada sobrescreve a de mesmo nome", () => {
    expect(mesclarMeta({ dueDay: 5, x: 1 }, { dueDay: 20 }, ["dueDay"])).toEqual({ dueDay: 20, x: 1 });
  });

  it("sem chaves declaradas nada é apagado", () => {
    expect(mesclarMeta(FICHA, { novo: 1 }, undefined).nro_contrato).toBe("998877");
    expect(mesclarMeta(FICHA, {}, []).steps).toEqual(FICHA.steps);
  });
});

describe("gravarExtra", () => {
  const base = {
    unit_id: "u1",
    kind: "financiamento",
    label: "CDC",
    row_id: "principal", // o cadastro de financiamento aponta para `principal` desde 15/09/2026 (D1/D25)
    monthly_value: 100,
    start_year: 2026,
    start_month: 0,
    end_year: null,
    end_month: null,
    installments_total: null,
  };

  it("no UPDATE lê antes de escrever e grava o meta mesclado", async () => {
    const { cliente, chamadas } = fakeCliente((op) =>
      op.verbo === "select" ? { data: { meta: FICHA } } : {},
    );
    await gravarExtra(cliente as never, { ...base, id: "e1", meta: {}, metaChaves: [...META_CADASTRO] }, "user1");
    expect(chamadas[0]?.verbo).toBe("select");
    expect(chamadas[1]?.verbo).toBe("update");
    const payload = chamadas[1]?.payload as Record<string, unknown>;
    const meta = payload.meta as Record<string, unknown>;
    expect(meta.nro_contrato).toBe("998877");
    expect(meta.steps).toBeUndefined();
    expect(payload).not.toHaveProperty("metaChaves");
  });

  it("no INSERT grava data.meta direto, sem SELECT", async () => {
    const { cliente, chamadas } = fakeCliente(() => ({ data: { id: "novo" } }));
    const r = await gravarExtra(
      cliente as never,
      { ...base, meta: { dueDay: 10 }, metaChaves: [...META_CADASTRO] },
      "user1",
    );
    expect(r.id).toBe("novo");
    expect(chamadas.map((c) => c.verbo)).toEqual(["insert"]);
    const payload = chamadas[0]?.payload as Record<string, unknown>;
    expect(payload.meta).toEqual({ dueDay: 10 });
    expect(payload).not.toHaveProperty("metaChaves");
  });

  it("recusa UPDATE de cadastro inexistente", async () => {
    const { cliente } = fakeCliente(() => ({ data: null }));
    await expect(
      gravarExtra(cliente as never, { ...base, id: "e9" }, "user1"),
    ).rejects.toThrow("Cadastro não encontrado.");
  });
});
