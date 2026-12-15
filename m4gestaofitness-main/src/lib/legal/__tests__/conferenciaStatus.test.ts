import { describe, it, expect } from "vitest";
import { acertarStatusDaCadeia } from "../conferencia.server";

/** Cliente Supabase de mentira: campos fixos, status fixo, e registra updates. */
function fakeCliente(campos: Array<{ conferido_em: string | null }>, status: string) {
  const updates: Array<Record<string, unknown>> = [];
  const cliente = {
    from(tabela: string) {
      if (tabela === "legal_campos") {
        return { select: () => ({ eq: () => ({ data: campos, error: null }) }) };
      }
      return {
        select: () => ({ eq: () => ({ maybeSingle: () => ({ data: { status }, error: null }) }) }),
        update: (v: Record<string, unknown>) => {
          updates.push(v);
          return { eq: () => ({ error: null }) };
        },
      };
    },
  };
  return { cliente, updates };
}

describe("acertarStatusDaCadeia", () => {
  it("lido → conferido quando não há pendentes", async () => {
    const { cliente, updates } = fakeCliente([{ conferido_em: "x" }, { conferido_em: "y" }], "lido");
    expect(await acertarStatusDaCadeia(cliente as never, "c1")).toBe("conferido");
    expect(updates).toEqual([{ status: "conferido" }]);
  });

  it("conferido → lido quando sobra pendente", async () => {
    const { cliente, updates } = fakeCliente([{ conferido_em: "x" }, { conferido_em: null }], "conferido");
    expect(await acertarStatusDaCadeia(cliente as never, "c1")).toBe("lido");
    expect(updates).toEqual([{ status: "lido" }]);
  });

  it("arquivado continua arquivado mesmo com tudo conferido", async () => {
    const { cliente, updates } = fakeCliente([{ conferido_em: "x" }], "arquivado");
    expect(await acertarStatusDaCadeia(cliente as never, "c1")).toBe("arquivado");
    expect(updates).toEqual([]);
  });

  it("lendo não é promovido no meio da leitura", async () => {
    const { cliente, updates } = fakeCliente([{ conferido_em: "x" }], "lendo");
    expect(await acertarStatusDaCadeia(cliente as never, "c1")).toBe("lendo");
    expect(updates).toEqual([]);
  });
});
