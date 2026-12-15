import { describe, it, expect } from "vitest";
import { pontasDoTrade, frasePrecoDoTrade, fraseAlternativaDoTrade, LIMIAR_CONFLITO_SAIDA } from "../pontasDoTrade";
import type { EscolhaPadrao } from "../amortizacaoSim";

// Candidatos sintéticos: só o que as pontas leem (ordem, fim, saída líquida).
function escolha(cands: { ordem: string; fimAbs: number; saidaLiquida: number }[]): EscolhaPadrao {
  return {
    ordem: cands[0]!.ordem,
    empateNoPrazo: false,
    quantosEmpataram: 1,
    fimYear: 2028,
    fimMonth: 5,
    candidatos: cands.map((c) => ({
      ordem: c.ordem,
      fimAbs: c.fimAbs,
      fimYear: 2028,
      fimMonth: c.fimAbs % 12,
      saidaLiquida: c.saidaLiquida,
      totalPago: c.saidaLiquida,
    })),
  } as unknown as EscolhaPadrao;
}

describe("as duas pontas do trade", () => {
  it("cenário com conflito devolve duas pontas", () => {
    const t = pontasDoTrade(
      escolha([
        { ordem: "mais_distante", fimAbs: 100, saidaLiquida: 5_370_914 },
        { ordem: "maior_taxa", fimAbs: 101, saidaLiquida: 5_330_970 },
      ]),
    )!;
    expect(t.conflito).toBe(true);
    expect(t.maisRapido.ordem).toBe("mais_distante");
    expect(t.maisBarato?.ordem).toBe("maior_taxa");
    expect(t.mesesADiferenca).toBe(1);
    expect(Math.round(t.diferencaSaida)).toBe(39_944);
  });

  it("mesmo critério nas duas pontas devolve uma só", () => {
    const t = pontasDoTrade(
      escolha([
        { ordem: "mais_distante", fimAbs: 100, saidaLiquida: 3_520_160 },
        { ordem: "maior_taxa", fimAbs: 104, saidaLiquida: 3_600_000 },
      ]),
    )!;
    expect(t.conflito).toBe(false);
    expect(t.maisBarato).toBeNull();
    expect(t.frasePreco).toBeNull();
  });

  it("diferença abaixo do limiar é ruído — uma ponta só", () => {
    const t = pontasDoTrade(
      escolha([
        { ordem: "mais_distante", fimAbs: 100, saidaLiquida: 5_000_000 },
        { ordem: "maior_taxa", fimAbs: 101, saidaLiquida: 5_000_000 - (LIMIAR_CONFLITO_SAIDA - 1) },
      ]),
    )!;
    expect(t.conflito).toBe(false);
    expect(fraseAlternativaDoTrade(t)).toBeNull();
  });

  it("a frase do preço concorda o plural", () => {
    expect(frasePrecoDoTrade(1, 39_945)).toMatch(/^Um mês a menos custa /);
    expect(frasePrecoDoTrade(3, 120_000)).toMatch(/^3 meses a menos custam /);
  });

  it("a frase da alternativa é determinística e fala de dinheiro, não da data", () => {
    const t = pontasDoTrade(
      escolha([
        { ordem: "mais_distante", fimAbs: 100, saidaLiquida: 5_370_914 },
        { ordem: "maior_taxa", fimAbs: 102, saidaLiquida: 5_330_970 },
      ]),
    )!;
    const f = fraseAlternativaDoTrade(t)!;
    expect(f).toContain("2 meses depois");
    expect(f).not.toMatch(/recomend|sugiro|o ideal/i);
  });
});
