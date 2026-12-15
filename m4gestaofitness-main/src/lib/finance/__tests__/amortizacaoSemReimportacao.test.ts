import { describe, it, expect } from "vitest";
import { amortizacoesSemReimportacao, type ContratoParaFechamento } from "../fechamentoCronograma";

/**
 * O RPC `registrar_amortizacao_lote` grava, no MESMO ato do pagamento:
 *   saldo_devedor_em = _data_pagamento
 * Logo `saldo_devedor_em` não pode servir de baseline: ele é reescrito pelo próprio
 * ato que se quer detectar. A pergunta certa é "o cronograma foi REIMPORTADO depois
 * desta amortização?", e só `cronograma_importado_em` responde.
 */
const contratoDepoisDaAmortizacao: ContratoParaFechamento = {
  id: "c1",
  label: "CDC Movement",
  nro_contrato: "00330001860000037520",
  status: "ativo",
  saldo_devedor_em: "2026-07-10",          // reescrito pelo RPC = data do pagamento
  cronograma_importado_em: "2026-05-05T00:00:00Z", // última importação do PDF: ANTES
};

const amort = {
  financiamento_id: "c1",
  data_pagamento: "2026-07-10",
  created_at: "2026-07-10T14:00:00Z",
};

describe("amortização extraordinária sem reimportação do cronograma", () => {
  it("amortizou e não reimportou → o fechamento avisa", () => {
    expect(amortizacoesSemReimportacao([contratoDepoisDaAmortizacao], [amort]))
      .toEqual(["CDC Movement"]);
  });

  it("reimportou o PDF depois da amortização → nada a avisar", () => {
    const ok = { ...contratoDepoisDaAmortizacao, cronograma_importado_em: "2026-07-11T09:00:00Z" };
    expect(amortizacoesSemReimportacao([ok], [amort])).toEqual([]);
  });

  it("contrato que nunca teve cronograma importado → avisa", () => {
    const nulo = { ...contratoDepoisDaAmortizacao, cronograma_importado_em: null };
    expect(amortizacoesSemReimportacao([nulo], [amort])).toEqual(["CDC Movement"]);
  });

  it("sem amortização no mês → nada", () => {
    expect(amortizacoesSemReimportacao([contratoDepoisDaAmortizacao], [])).toEqual([]);
  });

  it("não repete o mesmo contrato quando houve duas amortizações no mês", () => {
    expect(amortizacoesSemReimportacao(
      [contratoDepoisDaAmortizacao],
      [amort, { ...amort, data_pagamento: "2026-07-20", created_at: "2026-07-20T10:00:00Z" }],
    )).toEqual(["CDC Movement"]);
  });
});
