// O aporte pontual vale nos TRÊS modos do motor e o `efeitoDosAportes` mede
// exatamente a diferença que ele faz dentro do mesmo cenário.
import { describe, it, expect } from "vitest";
import {
  simularAmortizacao,
  efeitoDosAportes,
  type SimContrato,
  type SimParcela,
  type ModoSim,
} from "../amortizacaoSim";

const baseYear = 2026;
const baseMonth = 7;

const contratos: SimContrato[] = [
  { id: "a", label: "A", titular: "X", taxa_am: 1.5, saldo_devedor_em: "2026-08-05" },
  { id: "b", label: "B", titular: "Y", taxa_am: 1.2, saldo_devedor_em: "2026-08-05" },
];

function cronograma(id: string, taxaAm: number, parcela: number, n: number): SimParcela[] {
  return Array.from({ length: n }, (_, k) => {
    const abs = baseMonth + k;
    return {
      financiamento_id: id,
      vencimento: `${baseYear + Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-10`,
      valor_parcela: parcela,
      saldo_atual: parcela / Math.pow(1 + taxaAm / 100, k),
      nro: k + 1,
    };
  });
}

const parcelas: SimParcela[] = [...cronograma("a", 1.5, 20000, 36), ...cronograma("b", 1.2, 30000, 40)];
const clone = () => parcelas.map((p) => ({ ...p }));
const fimAbs = (y: number | null, m: number | null) => (y === null ? Infinity : y * 12 + (m ?? 0));

const aportes = [{ year: 2027, month: 2, valor: 300000 }];

const CENARIOS: { modo: ModoSim; valorMensal: number; tetoMensal: number; faixas: { year: number; month: number; valor: number }[] }[] = [
  { modo: "valor_fixo", valorMensal: 20000, tetoMensal: 0, faixas: [] },
  { modo: "teto_saida", valorMensal: 0, tetoMensal: 80000, faixas: [] },
  { modo: "escalonado", valorMensal: 20000, tetoMensal: 0, faixas: [{ year: baseYear, month: baseMonth, valor: 20000 }] },
];

describe("aportes pontuais", () => {
  for (const c of CENARIOS) {
    it(`valem no modo ${c.modo} — antecipam ou economizam`, () => {
      const args = { contratos, baseYear, baseMonth, ordem: "maior_desconto" as const, reinvestir: false, ...c };
      const sem = simularAmortizacao({ ...args, parcelas: clone() });
      const com = simularAmortizacao({ ...args, parcelas: clone(), aportes });

      expect(com.totalAportesPontuais).toBe(300000);
      expect(sem.totalAportesPontuais).toBe(0);
      // nunca atrasa a quitação e nunca paga mais no total
      expect(fimAbs(com.fimYear, com.fimMonth)).toBeLessThanOrEqual(fimAbs(sem.fimYear, sem.fimMonth));
      expect(com.totalPago).toBeLessThanOrEqual(sem.totalPago);
      // e faz alguma diferença de fato
      expect(sem.totalPago - com.totalPago).toBeGreaterThan(0);
    });
  }

  it("efeitoDosAportes bate com a diferença entre as duas simulações", () => {
    const args = {
      contratos, parcelas: clone(), baseYear, baseMonth,
      ordem: "maior_desconto" as const, reinvestir: false,
      modo: "valor_fixo" as const, valorMensal: 20000,
    };
    const sem = simularAmortizacao({ ...args, parcelas: clone() });
    const com = simularAmortizacao({ ...args, parcelas: clone(), aportes });
    const ef = efeitoDosAportes({ ...args, parcelas: clone(), aportes })!;

    expect(ef).not.toBeNull();
    expect(ef.total).toBe(300000);
    expect(ef.fimYear).toBe(com.fimYear);
    expect(ef.fimSemYear).toBe(sem.fimYear);
    expect(ef.economiaExtra).toBeCloseTo(sem.totalPago - com.totalPago, 6);
    expect(ef.mesesAntes).toBe(fimAbs(sem.fimYear, sem.fimMonth) - fimAbs(com.fimYear, com.fimMonth));
    expect(ef.mesesAntes).toBeGreaterThan(0);
  });

  it("sem aporte, não há efeito a relatar", () => {
    const ef = efeitoDosAportes({
      contratos, parcelas: clone(), baseYear, baseMonth,
      ordem: "maior_desconto", reinvestir: false, modo: "valor_fixo", valorMensal: 20000,
      aportes: [{ year: 2027, month: 2, valor: 0 }],
    });
    expect(ef).toBeNull();
  });
});
