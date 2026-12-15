// Trava a CORREÇÃO 1: só se desfaz a amortização mais recente do contrato, e a
// devolução das parcelas usa os ids gravados no próprio registro.
import { describe, it, expect } from "vitest";
import { existeMaisRecente, modoRestauracao, type AmortRef } from "../amortizacaoDesfazer";

const a: AmortRef = { id: "a", data_pagamento: "2026-08-10", created_at: "2026-08-10T10:00:00Z" };
const b: AmortRef = { id: "b", data_pagamento: "2026-09-10", created_at: "2026-09-10T10:00:00Z" };
const a2: AmortRef = { id: "a2", data_pagamento: "2026-08-10", created_at: "2026-08-10T18:00:00Z" };

describe("existeMaisRecente — bloqueio de exclusão fora de ordem", () => {
  it("bloqueia a antiga quando existe uma mais recente", () => {
    expect(existeMaisRecente(a, [a, b])).toBe(true);
  });

  it("libera a mais recente", () => {
    expect(existeMaisRecente(b, [a, b])).toBe(false);
  });

  it("registro único é sempre liberado", () => {
    expect(existeMaisRecente(a, [a])).toBe(false);
  });

  it("empate na data desempata por created_at", () => {
    expect(existeMaisRecente(a, [a, a2])).toBe(true);
    expect(existeMaisRecente(a2, [a, a2])).toBe(false);
  });
});

describe("modoRestauracao — devolução das parcelas", () => {
  it("registro novo restaura pelos ids gravados", () => {
    expect(modoRestauracao(["p1", "p2"])).toEqual({ modo: "por_ids", ids: ["p1", "p2"] });
  });

  it("registro antigo (sem parcela_ids) cai no critério por data", () => {
    expect(modoRestauracao(null)).toEqual({ modo: "fallback_data" });
    expect(modoRestauracao(undefined)).toEqual({ modo: "fallback_data" });
  });

  it("redução de parcela (array vazio) não devolve parcela nenhuma", () => {
    expect(modoRestauracao([])).toEqual({ modo: "nada" });
  });
});
