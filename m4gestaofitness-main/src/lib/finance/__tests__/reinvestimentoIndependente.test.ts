// OS DOIS INTERRUPTORES SÃO INDEPENDENTES.
//
// "Reinvestir as parcelas liberadas" e "Reinvestir a capitalização resgatada"
// são decisões financeiras diferentes: a parcela é fluxo que deixa de sair; o
// título é montante caindo de uma vez, que os sócios podem querer distribuir.
//
// Se qualquer par de combinações der o MESMO resultado, os controles não estão
// independentes de verdade — e é exatamente isso que este teste proíbe.
import { describe, it, expect } from "vitest";
import { simularAmortizacao, type SimContrato, type SimParcela } from "../amortizacaoSim";

const CAP = 120_000;

const contratos: SimContrato[] = [
  {
    id: "curto",
    label: "FGI Curto",
    titular: "Titular",
    taxa_am: 1.4,
    saldo_devedor_em: "2026-08-05",
    prazo_meses: 4,
    capitalizacao: CAP,
    inicio: "2025-08-05",
  },
  {
    id: "longo",
    label: "CDC Longo",
    titular: "Titular",
    taxa_am: 1.4,
    saldo_devedor_em: "2026-08-05",
    prazo_meses: 36,
    capitalizacao: 0,
    inicio: "2025-08-05",
  },
];

const venc = (i: number) =>
  `${2026 + Math.floor((8 + i) / 12)}-${String(((((8 + i) % 12) + 12) % 12) + 1).padStart(2, "0")}-15`;

const parcelas = (): SimParcela[] => [
  ...Array.from({ length: 4 }, (_, i) => ({
    financiamento_id: "curto",
    nro: i + 1,
    vencimento: venc(i),
    valor_parcela: 20_000,
    saldo_atual: 19_000 - i * 100,
  })),
  ...Array.from({ length: 36 }, (_, i) => ({
    financiamento_id: "longo",
    nro: i + 1,
    vencimento: venc(i),
    valor_parcela: 25_000,
    saldo_atual: 23_500 - i * 50,
  })),
];

const rodar = (reinvestir: boolean, reinvestirCapitalizacao: boolean) =>
  simularAmortizacao({
    contratos,
    parcelas: parcelas(),
    baseYear: 2026,
    baseMonth: 7, // agosto/2026
    valorMensal: 40_000,
    ordem: "mais_distante",
    reinvestir,
    reinvestirCapitalizacao,
  });

const chave = (r: ReturnType<typeof rodar>) =>
  `${r.fimYear}-${r.fimMonth}|${r.totalPago.toFixed(2)}`;

describe("reinvestir parcela e reinvestir capitalização são independentes", () => {
  const ambos = rodar(true, true);
  const soParcela = rodar(true, false);
  const soCapitalizacao = rodar(false, true);
  const nenhum = rodar(false, false);

  it("os quatro cenários dão quatro resultados distintos", () => {
    const chaves = [ambos, soParcela, soCapitalizacao, nenhum].map(chave);
    expect(new Set(chaves).size).toBe(4);
  });

  it("parcela reinvestida sem capitalização difere dos dois extremos", () => {
    expect(chave(soParcela)).not.toBe(chave(ambos));
    expect(chave(soParcela)).not.toBe(chave(nenhum));
  });

  it("capitalização reinvestida sem parcela difere dos dois extremos", () => {
    expect(chave(soCapitalizacao)).not.toBe(chave(ambos));
    expect(chave(soCapitalizacao)).not.toBe(chave(nenhum));
  });

  it("cada interruptor só mexe no que é dele", () => {
    const i = ambos.meses.findIndex((m) => m.quitados.some((q) => q.id === "curto"));
    expect(i).toBeGreaterThanOrEqual(0);
    // o título entra no orçamento do mês seguinte só quando a caixa dele está marcada
    const comCap = ambos.meses[i + 1]!.orcamento;
    const semCap = soParcela.meses[i + 1]!.orcamento;
    expect(comCap - semCap).toBeCloseTo(CAP, 2);
  });

  it("omitir a flag preserva o comportamento antigo (segue o reinvestir)", () => {
    const antigo = simularAmortizacao({
      contratos,
      parcelas: parcelas(),
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 40_000,
      ordem: "mais_distante",
      reinvestir: true,
    });
    expect(chave(antigo)).toBe(chave(ambos));
  });
});
