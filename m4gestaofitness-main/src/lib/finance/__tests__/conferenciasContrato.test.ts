import { describe, it, expect, vi } from "vitest";
import {
  runFinanciamentoChecks,
  checkTaxaReconstroi,
  checkDatasVencimento,
  TOL_TAXA_TOTAL,
  TOL_TAXA_PARCELA,
  type ParcelaCheckInput,
} from "../financiamentoChecks";
import { trocarCronograma } from "../cronogramaSwap";

/* ----------------------------------------------------------------------------
 * Contrato REAL do banco (CDC Life Fitness, Santander, 36 parcelas).
 * Cópia fiel de `financiamentos` + `financiamento_parcelas`. Serve de calibração:
 * conferência que reprove este contrato está errada — o dado é bom.
 * -------------------------------------------------------------------------- */
const HEADER_REAL = {
  valor_liberado: 108792.77,
  valor_iof: 3457.75,
  valor_tac: 1990.0,
  premio_seguro: 0,
  juros_ajuste_carencia: 0,
  valor_financiado: 114240.52,
  prazo_meses: 36,
  saldo_devedor: 99135.33,
  taxa_am: 1.85,
  data_ultimo_vencimento: "2028-12-09",
};

// [amortização, encargos remuneratórios, saldo da parcela, paga?]
const LINHAS: [number, number, number, boolean][] = [
  [2208.61, 2184.57, 0, true], [2250.85, 2142.33, 0, true], [2498.79, 1894.39, 0, true],
  [2341.67, 2051.51, 0, true], [2451.78, 1941.4, 0, true], [2433.33, 1959.85, 0, true],
  [2542.15, 1851.03, 0, true], [2528.48, 1864.7, 4382.46, false], [2576.83, 1816.35, 4300.22, false],
  [2683.63, 1709.55, 4222.12, false], [2677.42, 1715.76, 4142.89, false], [2782.81, 1610.37, 4067.64, false],
  [2781.84, 1611.34, 3991.32, false], [2835.03, 1558.15, 3916.43, false], [3036.04, 1357.14, 3849.99, false],
  [2947.3, 1445.88, 3777.75, false], [3048.9, 1344.28, 3709.13, false], [3061.96, 1331.22, 3639.53, false],
  [3161.95, 1231.23, 3573.43, false], [3180.98, 1212.2, 3506.37, false], [3241.81, 1151.37, 3440.58, false],
  [3339.27, 1053.91, 3378.09, false], [3367.66, 1025.52, 3314.7, false], [3463.34, 929.84, 3254.49, false],
  [3498.28, 894.9, 3193.43, false], [3565.18, 828.0, 3133.51, false], [3682.81, 710.37, 3078.47, false],
  [3703.78, 689.4, 3020.71, false], [3794.74, 598.44, 2965.84, false], [3847.17, 546.01, 2910.19, false],
  [3936.12, 457.06, 2857.33, false], [3996.0, 397.18, 2803.71, false], [4072.42, 320.76, 2751.11, false],
  [4158.2, 234.98, 2701.13, false], [4229.81, 163.37, 2650.45, false], [4313.58, 79.6, 2602.31, false],
];

const PARCELAS_REAIS: ParcelaCheckInput[] = LINHAS.map(([amort, enc, saldo, paga], i) => {
  const mes = 1 + i; // primeira em 2026-01-09
  const ano = 2026 + Math.floor((mes - 1) / 12);
  const m = String(((mes - 1) % 12) + 1).padStart(2, "0");
  return {
    nro: i + 1,
    vencimento: `${ano}-${m}-09`,
    amortizacao: amort,
    encargos_remuneratorios: enc,
    valor_parcela: Math.round((amort + enc) * 100) / 100,
    saldo_atual: saldo,
    status: paga ? "paga" : "a_pagar",
  };
});

describe("conferências do contrato — dado real", () => {
  it("as sete conferências passam no contrato real importado", () => {
    const { results, allOk } = runFinanciamentoChecks(HEADER_REAL, PARCELAS_REAIS);
    expect(results).toHaveLength(7);
    expect(results.filter((r) => !r.ok).map((r) => r.id)).toEqual([]);
    expect(allOk).toBe(true);
  });

  /**
   * Piores desvios MEDIDOS nos oito contratos reais do banco (420 parcelas):
   * 6,724% numa parcela isolada e 1,418% no somatório. O banco cobra por dias
   * corridos, então a taxa nominal nunca bate na casa do centavo.
   */
  it("as tolerâncias cobrem o pior desvio medido nos oito contratos, com folga", () => {
    const PIOR_PARCELA_MEDIDO = 0.06724;
    const PIOR_TOTAL_MEDIDO = 0.01418;
    expect(PIOR_PARCELA_MEDIDO).toBeLessThan(TOL_TAXA_PARCELA);
    expect(PIOR_TOTAL_MEDIDO).toBeLessThan(TOL_TAXA_TOTAL);
    // folga de pelo menos 2x — firme o bastante para pegar erro de formato de taxa
    expect(TOL_TAXA_PARCELA / PIOR_PARCELA_MEDIDO).toBeGreaterThan(2);
    expect(TOL_TAXA_TOTAL / PIOR_TOTAL_MEDIDO).toBeGreaterThan(2);
  });
});

describe("sexta conferência — a taxa reconstrói o cronograma", () => {
  it("reprova taxa lida com ponto/vírgula trocados (1,85% virando 18,5%)", () => {
    const r = checkTaxaReconstroi({ ...HEADER_REAL, taxa_am: 18.5 }, PARCELAS_REAIS);
    expect(r.ok).toBe(false);
  });

  it("reprova taxa modestamente errada (1,85% lida como 1,50%)", () => {
    const r = checkTaxaReconstroi({ ...HEADER_REAL, taxa_am: 1.5 }, PARCELAS_REAIS);
    expect(r.ok).toBe(false);
  });

  it("não se aplica quando o cabeçalho não traz taxa", () => {
    const r = checkTaxaReconstroi({ ...HEADER_REAL, taxa_am: null }, PARCELAS_REAIS);
    expect(r.ok).toBe(true);
    expect(r.detalhe).toMatch(/não se aplica/);
  });
});

describe("sétima conferência — as datas", () => {
  it("aceita vencimento que escorrega de dia (feriado/fim de semana)", () => {
    const escorregado = PARCELAS_REAIS.map((p, i) =>
      i === 5 ? { ...p, vencimento: String(p.vencimento).replace(/-09$/, "-11") } : p,
    );
    expect(checkDatasVencimento(HEADER_REAL, escorregado).ok).toBe(true);
  });

  it("reprova buraco na sequência de meses", () => {
    const comBuraco = PARCELAS_REAIS.map((p, i) =>
      i === 10 ? { ...p, vencimento: "2027-02-09" } : p,
    );
    const r = checkDatasVencimento(HEADER_REAL, comBuraco);
    expect(r.ok).toBe(false);
    expect(r.detalhe).toMatch(/buraco|repetido/);
  });

  it("reprova mês repetido", () => {
    const repetido = PARCELAS_REAIS.map((p, i) =>
      i === 3 ? { ...p, vencimento: PARCELAS_REAIS[2].vencimento } : p,
    );
    expect(checkDatasVencimento(HEADER_REAL, repetido).ok).toBe(false);
  });

  it("reprova último vencimento diferente do mês do cabeçalho", () => {
    const r = checkDatasVencimento({ ...HEADER_REAL, data_ultimo_vencimento: "2029-03-09" }, PARCELAS_REAIS);
    expect(r.ok).toBe(false);
  });
});

describe("troca de cronograma é atômica", () => {
  it("usa uma única chamada ao banco, nunca apagar e inserir separados", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn();
    const n = await trocarCronograma({ rpc, from } as never, "id-1", PARCELAS_REAIS as never);
    expect(n).toBe(36);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][0]).toBe("substituir_parcelas");
    expect(from).not.toHaveBeenCalled();
  });

  it("falha na gravação não deixa o contrato vazio — o erro sobe e nada foi apagado", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: { message: "timeout" } });
    await expect(trocarCronograma({ rpc } as never, "id-1", PARCELAS_REAIS as never)).rejects.toThrow("timeout");
    expect(rpc).toHaveBeenCalledTimes(1); // única operação: ou tudo, ou nada
  });

  it("recusa cronograma vazio antes de tocar no banco", async () => {
    const rpc = vi.fn();
    await expect(trocarCronograma({ rpc } as never, "id-1", [])).rejects.toThrow(/vazio/);
    expect(rpc).not.toHaveBeenCalled();
  });
});
