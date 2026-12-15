// Orçamento mensal do simulador: normalização das faixas/aportes e a descrição
// em português usada nas telas, no PDF e no "como cheguei nisso".
import { MONTHS_FULL, fmtBRL } from "@/lib/finance/schema";
import type { AporteSim, FaixaSim, ModoSim } from "@/lib/finance/amortizacaoSim";

export interface OrcamentoCfg {
  modo: ModoSim;
  valorMensal: number;
  tetoMensal: number;
  faixas: FaixaSim[];
  aportes: AporteSim[];
}

const abs = (x: { year: number; month: number }) => x.year * 12 + x.month;
export const mesExtenso = (y: number, m: number) => `${MONTHS_FULL[((m % 12) + 12) % 12]} de ${y}`;

/** Ordena por data e derruba duplicatas de mês (a última informada vence). */
export function normalizarFaixas<T extends { year: number; month: number }>(lista: T[]): T[] {
  const porMes = new Map<number, T>();
  for (const f of lista) {
    if (!Number.isFinite(f.year) || !Number.isFinite(f.month)) continue;
    porMes.set(abs(f), f);
  }
  return [...porMes.values()].sort((a, b) => abs(a) - abs(b));
}

/** Mês anterior a `x`, em extenso — usado no "até ..." das faixas. */
function mesAnterior(x: { year: number; month: number }) {
  const a = abs(x) - 1;
  return mesExtenso(Math.floor(a / 12), ((a % 12) + 12) % 12);
}

/** Trecho só das faixas: "R$ 80.000 por mês até dezembro de 2026, R$ 120.000 a partir de janeiro de 2027". */
export function descreverFaixas(faixas: FaixaSim[]): string {
  const fs = normalizarFaixas(faixas);
  if (!fs.length) return "";
  return fs
    .map((f, i) => {
      const prox = fs[i + 1];
      if (i === 0) {
        return prox
          ? `${fmtBRL(f.valor)} por mês até ${mesAnterior(prox)}`
          : `${fmtBRL(f.valor)} por mês`;
      }
      return prox
        ? `${fmtBRL(f.valor)} a partir de ${mesExtenso(f.year, f.month)} até ${mesAnterior(prox)}`
        : `${fmtBRL(f.valor)} a partir de ${mesExtenso(f.year, f.month)}`;
    })
    .join(", ");
}

/** Trecho só dos aportes: "mais um aporte de R$ 300.000 em dezembro de 2026". */
export function descreverAportes(aportes: AporteSim[]): string {
  const as = normalizarFaixas(aportes).filter((a) => a.valor > 0);
  if (!as.length) return "";
  const partes = as.map((a) => `${fmtBRL(a.valor)} em ${mesExtenso(a.year, a.month)}`);
  return `mais ${as.length === 1 ? "um aporte de" : "aportes de"} ${partes.join(", ")}`;
}

/** Frase completa da estratégia de orçamento, sem ponto final. */
export function descreverOrcamento(cfg: OrcamentoCfg): string {
  const aportes = descreverAportes(cfg.aportes ?? []);
  let base: string;
  if (cfg.modo === "teto_saida") {
    base = `mantendo a saída mensal com financiamento em até ${fmtBRL(cfg.tetoMensal)} (o que sobra depois das parcelas do mês vira amortização)`;
  } else if (cfg.modo === "escalonado" && (cfg.faixas ?? []).length) {
    base = `amortizando ${descreverFaixas(cfg.faixas)}`;
  } else {
    base = `amortizando ${fmtBRL(cfg.valorMensal)} por mês`;
  }
  return aportes ? `${base}, ${aportes}` : base;
}
