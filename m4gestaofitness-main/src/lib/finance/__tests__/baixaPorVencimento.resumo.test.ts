import { describe, it, expect } from "vitest";
import { loadResumoDivida } from "../financiamentos.server";
import { presumirBaixas } from "../baixaPorVencimento";
import { CONTRATOS_RDP, PARCELAS_RDP, HOJE_FIXTURE, type ParcelaRow } from "./fixtures/rioDasPedras20260821";

/**
 * INTEGRAÇÃO — os 8 contratos reais da Rio das Pedras em 21/08/2026.
 *
 * Números conferidos no banco no dia da fixture:
 *  - saldo cru (posição do banco, 05/08): R$ 4.884.408,66
 *  - 4 presumidas: R$ 95.383,03 de parcela / R$ 94.950,53 de saldo_atual
 *  - saldo ajustado: R$ 4.789.458,13
 *  - a pagar ajustado: R$ 6.208.606,52
 *  - juros futuros: R$ 1.419.148,39 (cai R$ 432,50 — o juro embutido nas 4)
 *  - compromisso (já pago + a pagar): R$ 8.029.318,87 — NÃO SE MOVE.
 */

type Row = Record<string, unknown>;

function fakeSb(tables: Record<string, Row[]>) {
  return {
    from(table: string) {
      const filters: Array<(r: Row) => boolean> = [];
      let lim = Infinity;
      const chain: Record<string, unknown> = {};
      const self = chain as {
        select: () => typeof chain; eq: (c: string, v: unknown) => typeof chain;
        in: (c: string, v: unknown[]) => typeof chain; order: () => typeof chain;
        limit: (n: number) => typeof chain;
        then: (onF: (v: { data: Row[]; error: null }) => unknown) => Promise<unknown>;
      };
      self.select = () => chain;
      self.eq = (c, v) => { filters.push((r) => r[c] === v); return chain; };
      self.in = (c, vals) => { const s = new Set(vals); filters.push((r) => s.has(r[c])); return chain; };
      self.order = () => chain;
      self.limit = (n) => { lim = n; return chain; };
      self.then = (onF) => {
        let rows = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
        if (Number.isFinite(lim)) rows = rows.slice(0, lim);
        return Promise.resolve(onF({ data: rows, error: null }));
      };
      return chain;
    },
  };
}

const parcelasRows: Row[] = Object.entries(PARCELAS_RDP).flatMap(([fid, list], ci) =>
  list.map((p: ParcelaRow, i: number) => ({
    id: `p${ci}-${i}`,
    financiamento_id: fid,
    vencimento: p[0],
    valor_parcela: p[1],
    amortizacao: p[2],
    encargos_remuneratorios: p[3],
    encargos_moratorios: p[4],
    total_pago: p[5],
    saldo_atual: p[6],
    status: p[7],
  })),
);

const sb = fakeSb({
  financiamentos: CONTRATOS_RDP as unknown as Row[],
  financiamento_parcelas: parcelasRows,
  financiamento_amortizacoes: [],
}) as never;

// agosto = mês 7 (0-indexed)
const resumo = () => loadResumoDivida(sb, null, 2026, 7, HOJE_FIXTURE);

// Números CRUS (sem presunção), calculados direto da fixture.
const cru = () => {
  const saldo = CONTRATOS_RDP.reduce((s, c) => s + c.saldo_devedor, 0);
  const aPagar = parcelasRows
    .filter((p) => p.status === "a_pagar")
    .reduce((s, p) => s + (p.valor_parcela as number), 0);
  const pagoTotal = parcelasRows
    .filter((p) => p.status === "paga")
    .reduce((s, p) => s + ((p.total_pago as number | null) ?? (p.valor_parcela as number)), 0);
  return { saldo, aPagar, pagoTotal, compromisso: pagoTotal + aPagar };
};

describe("fixture real — Rio das Pedras, 21/08/2026", () => {
  it("presume exatamente as 4 parcelas vencidas entre 05/08 e 21/08", () => {
    const r = presumirBaixas(CONTRATOS_RDP, parcelasRows as never, HOJE_FIXTURE);
    expect(r.quantidade).toBe(4);
    expect(r.valorParcela).toBeCloseTo(95383.03, 2);
    expect(r.amortizacao).toBeCloseTo(51826.27, 2);
    expect(r.encargos).toBeCloseTo(43556.76, 2);
    expect(r.saldoAtual).toBeCloseTo(94950.53, 2);
    expect(r.ultimoVencimento).toBe("2026-08-19");
  });

  it("saldo devedor: R$ 4.789.458,13 (bruto menos o saldo_atual das presumidas)", async () => {
    const r = await resumo();
    expect(r.saldoTotal).toBeCloseTo(4789458.13, 2);
    expect(r.saldoSemPresuncao).toBeCloseTo(4884408.66, 2);
    expect(r.presumidasQtd).toBe(4);
    expect(r.presumidasValor).toBeCloseTo(95383.03, 2);
    expect(r.presumidaUltimoVencimento).toBe("2026-08-19");
    expect(r.posicaoEm).toBe("2026-08-05"); // fato do banco, não estimativa
  });

  it("a pagar: R$ 6.208.606,52 — exclui as presumidas", async () => {
    const r = await resumo();
    expect(r.aPagarTotal).toBeCloseTo(6208606.52, 2);
  });

  it("juros futuros: R$ 1.419.148,39 — o juro das 4 deixou de ser futuro", async () => {
    const r = await resumo();
    expect(r.jurosFuturos).toBeCloseTo(1419148.39, 2);
    expect(cru().saldo).toBeCloseTo(4884408.66, 2);
  });

  it("TRAVA: o compromisso (já pago + a pagar) não se move — R$ 8.029.318,87", async () => {
    const r = await resumo();
    const compromisso = r.pagoTotal + r.aPagarTotal;
    expect(compromisso).toBeCloseTo(8029318.87, 2);
    // e é IDÊNTICO ao compromisso calculado sobre os números crus do banco:
    expect(compromisso).toBeCloseTo(cru().compromisso, 2);
  });

  it("lado pago recebe as presumidas: +4 parcelas, +95.383,03 no total pago", async () => {
    const r = await resumo();
    expect(r.parcelasPagas).toBe(103 + 4);
    expect(r.pagoTotal).toBeCloseTo(cru().pagoTotal + 95383.03, 2);
    // principal + juros das presumidas entram nos lados certos
    expect(r.pagoPrincipal + r.pagoJuros + r.pagoMora).toBeCloseTo(r.pagoTotal, 2);
  });

  it("sem passar `hoje` além da posição, nada é presumido: saldo = posição crua", async () => {
    const r = await loadResumoDivida(sb, null, 2026, 7, "2026-08-05");
    expect(r.presumidasQtd).toBe(0);
    expect(r.saldoTotal).toBeCloseTo(r.saldoSemPresuncao, 2);
    expect(r.presumidaUltimoVencimento).toBeNull();
  });

  it("freio da presunção: posição a 16 dias — nenhum aviso, nenhuma suspensão", async () => {
    const r = await resumo();
    expect(r.posicoesEnvelhecidasQtd).toBe(0);
    expect(r.presuncaoSuspensaQtd).toBe(0);
    expect(r.posicaoMaisAntiga).toBe("2026-08-05");
    expect(r.posicaoMaisAntigaDias).toBe(16);
  });
});
