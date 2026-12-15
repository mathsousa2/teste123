// Trava a propriedade que a conta inversa depende: MONOTONICIDADE.
// Mais dinheiro por mês nunca pode ATRASAR a quitação. Se esta propriedade cai,
// a busca binária de `aporteParaPrazo` passa a devolver valores absurdos
// (foi exatamente esse o sintoma investigado).
import { describe, it, expect } from "vitest";
import {
  simularAmortizacao,
  aporteParaPrazo,
  REINVESTIR_PADRAO,
  type OrdemAtaque,
  type SimContrato,
  type SimParcela,
} from "../amortizacaoSim";

const baseYear = 2026;
const baseMonth = 7; // agosto

const contratos: SimContrato[] = [
  { id: "a", label: "Contrato A", titular: "X", taxa_am: 1.85, saldo_devedor_em: "2026-08-05" },
  { id: "b", label: "Contrato B", titular: "X", taxa_am: 1.42, saldo_devedor_em: "2026-08-05" },
  { id: "c", label: "Contrato C", titular: "Y", taxa_am: 1.56, saldo_devedor_em: "2026-08-05" },
];

/** Cronograma sintético: parcela fixa e saldo descontado à taxa do contrato. */
function cronograma(id: string, taxaAm: number, parcela: number, n: number, diaBase: number): SimParcela[] {
  const out: SimParcela[] = [];
  for (let k = 0; k < n; k++) {
    const abs = baseMonth + k;
    const y = baseYear + Math.floor(abs / 12);
    const m = ((abs % 12) + 12) % 12;
    out.push({
      financiamento_id: id,
      vencimento: `${y}-${String(m + 1).padStart(2, "0")}-${String(diaBase).padStart(2, "0")}`,
      valor_parcela: parcela,
      saldo_atual: parcela / Math.pow(1 + taxaAm / 100, k),
      nro: k + 1,
    });
  }
  return out;
}

const parcelas: SimParcela[] = [
  ...cronograma("a", 1.85, 4393.18, 28, 9),
  ...cronograma("b", 1.42, 66193.32, 38, 17),
  ...cronograma("c", 1.56, 14949.81, 45, 15),
];

const clone = () => parcelas.map((p) => ({ ...p }));
const fimAbs = (y: number | null, m: number | null) => (y === null ? Infinity : y * 12 + (m ?? 0));

const rodar = (valorMensal: number, ordem: OrdemAtaque, reinvestir: boolean) =>
  simularAmortizacao({
    contratos, parcelas: clone(), baseYear, baseMonth,
    valorMensal, ordem, reinvestir,
  });

const ORDENS: OrdemAtaque[] = ["mais_distante", "maior_desconto", "maior_taxa", "menor_saldo"];
const ORCAMENTOS = [0, 10_000, 25_000, 45_000, 60_000, 80_000, 120_000, 200_000, 280_000, 500_000];

describe("simularAmortizacao — monotonicidade do mês de quitação", () => {
  for (const ordem of ORDENS) {
    for (const reinvestir of [false, true]) {
      it(`${ordem} / reinvestir=${reinvestir}: orçamento maior nunca atrasa a quitação`, () => {
        let anterior = Infinity;
        for (const v of ORCAMENTOS) {
          const s = rodar(v, ordem, reinvestir);
          const fim = fimAbs(s.fimYear, s.fimMonth);
          expect(fim, `orçamento ${v} quitou depois de um orçamento menor`).toBeLessThanOrEqual(anterior);
          anterior = fim;
        }
      });
    }
  }

  it("sem amortizar, o cronograma natural quita no último vencimento", () => {
    const s = rodar(0, "mais_distante", false);
    expect(fimAbs(s.fimYear, s.fimMonth)).toBe(baseYear * 12 + baseMonth + 44);
  });
});

describe("aporteParaPrazo — ida e volta e mínimo", () => {
  it("o valor devolvido quita até o alvo, e um passo abaixo já não quita", () => {
    const r = aporteParaPrazo({ contratos, parcelas: clone(), baseYear, baseMonth, alvo: { meses: 24 } });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;

    const alvo = baseYear * 12 + baseMonth + 23;
    expect(fimAbs(r.fimYear, r.fimMonth)).toBeLessThanOrEqual(alvo);

    // ida e volta: recolocado na simulação normal, quita no mesmo mês
    const volta = rodar(r.valorMensal, r.estrategia, REINVESTIR_PADRAO);
    expect(fimAbs(volta.fimYear, volta.fimMonth)).toBe(fimAbs(r.fimYear, r.fimMonth));

    // é o mínimo (a menos do passo de arredondamento de R$500 + precisão de R$100)
    const abaixo = rodar(Math.max(0, r.valorMensal - 1000), r.estrategia, REINVESTIR_PADRAO);
    expect(fimAbs(abaixo.fimYear, abaixo.fimMonth)).toBeGreaterThan(alvo);
  });

  it("prazos mais curtos exigem aportes maiores", () => {
    const valores = [36, 30, 24, 18, 12].map((meses) => {
      const r = aporteParaPrazo({ contratos, parcelas: clone(), baseYear, baseMonth, alvo: { meses } });
      return r.status === "ok" ? r.valorMensal : r.status === "ja_quita" ? 0 : Infinity;
    });
    for (let i = 1; i < valores.length; i++) {
      expect(valores[i]).toBeGreaterThanOrEqual(valores[i - 1]);
    }
  });
});
