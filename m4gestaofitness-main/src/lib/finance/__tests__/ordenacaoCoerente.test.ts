// Trava a coerência entre PRECIFICAR e ESCOLHER: o critério `maior_taxa` deve
// ranquear pela mesma taxa implícita que o custo da parcela usa, e o texto lido
// pelo Orion deve descrever o motor, não outra coisa.
import { describe, it, expect } from "vitest";
import {
  simularAmortizacao,
  ESTRATEGIAS,
  type SimContrato,
  type SimParcela,
} from "../amortizacaoSim";
import { CRITERIOS_TEXTO } from "../criteriosTexto";
import { distribuirOrcamento } from "../amortizacaoLote";
import { calcAmortizacaoPrazo } from "../amortizacaoCalc";

/** Cronograma com taxa implícita `i`, independente da taxa cadastrada. */
function contrato(id: string, taxaCad: number, i: number, n = 12, saldo0 = 800) {
  const c: SimContrato = {
    id,
    label: id,
    titular: "X",
    taxa_am: taxaCad,
    saldo_devedor_em: "2026-01-01",
  };
  const p: SimParcela[] = Array.from({ length: n }, (_, k) => ({
    financiamento_id: id,
    vencimento: `${2026 + Math.floor((k + 1) / 12)}-${String(((k + 1) % 12) + 1).padStart(2, "0")}-10`,
    valor_parcela: 120,
    saldo_atual: saldo0 / Math.pow(1 + i, k),
    nro: k + 1,
  }));
  return { c, p };
}

describe("maior_taxa ordena pela taxa implícita", () => {
  it("prefere o contrato de maior taxa IMPLÍCITA, mesmo com cadastro invertido", () => {
    // A: cadastro alto (1,6%) mas implícita baixa (1,0%)
    // B: cadastro baixo (0,8%) e implícita alta (2,0%)
    const a = contrato("a", 1.6, 0.01);
    const b = contrato("b", 0.8, 0.02);
    const s = simularAmortizacao({
      contratos: [a.c, b.c],
      parcelas: [...a.p, ...b.p].map((p) => ({ ...p })),
      baseYear: 2026,
      baseMonth: 0,
      valorMensal: 6000,
      ordem: "maior_taxa",
      reinvestir: false,
      maxMeses: 1,
    });
    const comprados = s.meses[0].compras.map((c) => c.contratoId);
    expect(comprados.length).toBeGreaterThan(0);
    // pela taxa implícita, B é o caro — é ele que deve ser atacado primeiro
    expect(comprados[0]).toBe("b");
  });
});

describe("lote usa a mesma taxa do simulador", () => {
  /** Contrato "a" como ParcelaCalc, com id/status, para o lote e a prévia. */
  const parcelasCalc = () => {
    const a = contrato("a", 12, 0.01); // cadastro absurdo de 12% a.m.
    return a.p.map((p) => ({
      id: `p${p.nro}`,
      financiamento_id: "a",
      nro: p.nro as number,
      vencimento: p.vencimento,
      valor_parcela: p.valor_parcela,
      saldo_atual: p.saldo_atual,
      status: "a_pagar",
    })) as never;
  };

  it("o custo da parcela vem da taxa implícita, não da cadastrada", () => {
    const r = distribuirOrcamento({
      contratos: [{ id: "a", taxa_am: 12, saldo_devedor_em: "2026-01-01" }],
      parcelasPorContrato: { a: parcelasCalc() },
      orcamento: 5000,
      ordem: "mais_distante",
      dataPagamento: "2026-07-01",
    });
    // Números exatos, não um balde: com a implícita (1% a.m.) o fator de 6 meses é
    // 1,01^6 = 1,06152 e cabem exatamente 6 parcelas por R$ 4.682,75.
    // Com a taxa CADASTRADA (12% a.m.) o fator seria 1,9738 e caberiam 3.
    expect(r.parcelas).toBe(6);
    expect(r.alocado).toBeCloseTo(4682.75, 2);
    expect(r.valores["a"]).toBeCloseTo(4682.75, 2);
    expect(r.menorCustoRestante).toBeCloseTo(808, 2);
  });

  it("distribuir e a prévia compram o MESMO número de parcelas", () => {
    // Este é o invariante que amarra os quatro caminhos: o que o "Distribuir"
    // aloca tem que comprar, na prévia (e portanto na gravação), exatamente as
    // mesmas parcelas — mesmo contrato, mesma data.
    const parcelas = parcelasCalc();
    for (const orcamento of [1000, 2500, 4682.75, 5000, 9000]) {
      const r = distribuirOrcamento({
        contratos: [{ id: "a", taxa_am: 12, saldo_devedor_em: "2026-01-01" }],
        parcelasPorContrato: { a: parcelas },
        orcamento,
        ordem: "mais_distante",
        dataPagamento: "2026-07-01",
      });
      const prev = calcAmortizacaoPrazo({
        parcelas,
        valorPago: r.valores["a"] ?? 0,
        dataPagamento: "2026-07-01",
        taxaAm: 12,
        saldoDevedorEm: "2026-01-01",
        saldoDevedor: null,
      });
      expect(prev.parcelasQuitadas).toBe(r.parcelas);
    }
  });
});

describe("criteriosTexto deriva do motor", () => {
  it("os nomes são exatamente os rótulos das estratégias", () => {
    expect(CRITERIOS_TEXTO.map((c) => c.nome)).toEqual(ESTRATEGIAS.map((e) => e.label));
  });

  it("não descreve maior_desconto como ataque por taxa", () => {
    const eco = CRITERIOS_TEXTO.find((c) => c.nome === "Economizar mais")!;
    expect(eco.porque).toContain("desconto por real gasto");
    expect(eco.porque).not.toContain("maior taxa");
  });

  it("descreve maior_taxa como ataque ao contrato de maior taxa", () => {
    const alivio = CRITERIOS_TEXTO.find((c) => c.nome === "Aliviar a parcela")!;
    expect(alivio.porque).toContain("contrato de maior taxa");
    expect(alivio.porque).not.toContain("parcelas mensais maiores");
  });
});
