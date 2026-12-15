// Trava a CORREÇÃO 4: a varredura descendente aproxima o valor do mínimo real,
// mas NUNCA pode devolver um valor que não quite dentro do alvo.
import { describe, it, expect } from "vitest";
import {
  aporteParaPrazo,
  REINVESTIR_PADRAO,
  simularAmortizacao,
  type SimContrato,
  type SimParcela,
} from "../amortizacaoSim";

const baseYear = 2026;
const baseMonth = 7;

const contratos: SimContrato[] = [
  { id: "a", label: "A", titular: "X", taxa_am: 1.85, saldo_devedor_em: "2026-08-05" },
  { id: "b", label: "B", titular: "X", taxa_am: 1.42, saldo_devedor_em: "2026-08-05" },
  { id: "c", label: "C", titular: "Y", taxa_am: 1.56, saldo_devedor_em: "2026-08-05" },
];

function cronograma(id: string, taxaAm: number, parcela: number, n: number, dia: number): SimParcela[] {
  return Array.from({ length: n }, (_, k) => {
    const abs = baseMonth + k;
    return {
      financiamento_id: id,
      vencimento: `${baseYear + Math.floor(abs / 12)}-${String((abs % 12) + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`,
      valor_parcela: parcela,
      saldo_atual: parcela / Math.pow(1 + taxaAm / 100, k),
      nro: k + 1,
    };
  });
}

const parcelas: SimParcela[] = [
  ...cronograma("a", 1.85, 4393.18, 28, 9),
  ...cronograma("b", 1.42, 66193.32, 38, 17),
  ...cronograma("c", 1.56, 14949.81, 45, 15),
];
const clone = () => parcelas.map((p) => ({ ...p }));
const fimAbs = (y: number | null, m: number | null) => (y === null ? Infinity : y * 12 + (m ?? 0));

describe("aporteParaPrazo — varredura descendente", () => {
  for (const meses of [12, 18, 24, 30, 36]) {
    it(`alvo de ${meses} meses: o valor devolvido continua quitando dentro do alvo`, () => {
      const r = aporteParaPrazo({ contratos, parcelas: clone(), baseYear, baseMonth, alvo: { meses } });
      if (r.status !== "ok") return;
      const alvo = baseYear * 12 + baseMonth + meses - 1;

      // o resultado embutido respeita o alvo
      expect(fimAbs(r.fimYear, r.fimMonth)).toBeLessThanOrEqual(alvo);

      // e uma simulação independente com o mesmo valor também
      const volta = simularAmortizacao({
        contratos, parcelas: clone(), baseYear, baseMonth,
        modo: "valor_fixo", valorMensal: r.valorMensal,
        ordem: r.estrategia, reinvestir: REINVESTIR_PADRAO,
      });
      expect(fimAbs(volta.fimYear, volta.fimMonth)).toBeLessThanOrEqual(alvo);

      // múltiplo de R$500
      expect(r.valorMensal % 500).toBe(0);
    });
  }
});
