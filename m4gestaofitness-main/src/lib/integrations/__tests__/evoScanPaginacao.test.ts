import { describe, it, expect } from "vitest";
import { scanReceivables } from "../evoScan";

/** Servidor que devolve no máximo `teto` itens por página, ignorando take maior. */
function servidorComTeto(total: number, teto: number) {
  const chamadas: { skip: number; take: number }[] = [];
  const fetchImpl = (async (url: string) => {
    const u = new URL(url);
    const skip = Number(u.searchParams.get("skip"));
    const take = Number(u.searchParams.get("take"));
    chamadas.push({ skip, take });
    const n = Math.max(0, Math.min(teto, take, total - skip));
    const body = Array.from({ length: n }, (_, i) => ({ idReceivable: skip + i }));
    return { status: 200, json: async () => body, text: async () => "", headers: new Headers() };
  }) as unknown as typeof fetch;
  return { fetchImpl, chamadas };
}

const base = {
  headers: {},
  campo: "receivingDate" as const,
  start: "2026-07-01",
  end: "2026-07-31",
};

describe("scanReceivables — paginação", () => {
  it("lê a lista inteira quando o servidor limita a página em 50 e pedimos take=200", async () => {
    const { fetchImpl, chamadas } = servidorComTeto(1871, 50);
    const scan = await scanReceivables({
      ...base,
      deps: { fetchImpl, sleepImpl: async () => {}, intervalMs: 0 },
    });

    expect(scan.items.length).toBe(1871);
    expect(scan.partial).toBe(false);
    expect(scan.nextSkip).toBe(null);
    expect(scan.paginaMaxObservada).toBe(50);
    expect(scan.pagesFetched).toBeGreaterThan(1);
    // avanço pelo que veio, nunca por take
    expect(chamadas.slice(0, 3).map((c) => c.skip)).toEqual([0, 50, 100]);
    expect(new Set(chamadas.map((c) => c.take))).toEqual(new Set([200]));
  });

  it("não confunde página menor que o take com fim de lista", async () => {
    const { fetchImpl } = servidorComTeto(120, 50);
    const scan = await scanReceivables({
      ...base,
      deps: { fetchImpl, sleepImpl: async () => {}, intervalMs: 0 },
    });
    expect(scan.items.length).toBe(120);
    expect(scan.partial).toBe(false);
  });

  it("devolve nextSkip coerente com o avanço real quando estoura o orçamento", async () => {
    const { fetchImpl } = servidorComTeto(1000, 50);
    let t = 0;
    const scan = await scanReceivables({
      ...base,
      budgetMs: 10,
      deps: { fetchImpl, sleepImpl: async () => {}, intervalMs: 0, agora: () => (t += 4) },
    });
    expect(scan.partial).toBe(true);
    expect(scan.nextSkip).toBe(scan.items.length);
  });
});
