// Resultado de simulação conhecido — motor e tela são conferidos contra ele.
import type { SimResult } from "@/lib/finance/amortizacaoSim";

export const sim = (over: Partial<SimResult>): SimResult =>
  ({
    meses: [],
    totalPago: 0,
    totalAmortizado: 0,
    totalAportado: 0,
    totalAportesPontuais: 0,
    fimYear: null,
    fimMonth: null,
    picoSaida: 0,
    picoYear: null,
    picoMonth: null,
    saidaPrimeiroMes: 0,
    saidaMedia: 0,
    quitacoes: [],
    parcelasEliminadas: {},
    capitalizacoes: [],
    capitalizacaoTotal: 0,
    ...over,
  }) as SimResult;

export const q = (id: string, label: string, y: number, m: number, parcela: number) => ({
  id,
  label,
  titular: "Rio das Pedras",
  taxa_am: null,
  parcela,
  saldoHoje: 0,
  quitadoYear: y,
  quitadoMonth: m,
  parcelaDepois: 0,
});

export const baseSim = sim({ fimYear: 2030, fimMonth: 4, totalPago: 6_303_989.55 });

export const comSim = sim({
  fimYear: 2028,
  fimMonth: 6,
  totalPago: 5_630_041.75,
  meses: Array.from({ length: 24 }, () => ({}) as never),
  quitacoes: [
    q("a", "CDC Life Fitness", 2027, 0, 4_100.5),
    q("b", "CDC X4", 2027, 8, 6_200.25),
    q("c", "FGI 2 Milhoes", 2028, 6, 55_000),
  ],
});
