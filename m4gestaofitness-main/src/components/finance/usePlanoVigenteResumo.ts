// Cálculo do PLANO VIGENTE em um lugar só.
//
// O cartão "Plano de quitação" e a faixa "Já pago / Falta pagar / Total do
// compromisso" precisam exatamente do mesmo número — se cada um simulasse por
// conta própria, a tela mostraria dois futuros diferentes para o mesmo plano.
import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getPlanoVigente } from "@/lib/finance/planos.functions";
import { getSimulacaoFinanciamentos } from "@/lib/finance/financiamentos.functions";
import {
  simularAmortizacao,
  ESTRATEGIA_PADRAO,
  type OrdemAtaque,
} from "@/lib/finance/amortizacaoSim";

/** Faixas/aportes salvos no plano vêm como JSON — converte para a forma da simulação. */
export const listaDoPlano = (v: unknown): { year: number; month: number; valor: number }[] =>
  Array.isArray(v)
    ? v
        .map((x) => x as Record<string, unknown>)
        .filter(
          (x) => x && Number.isFinite(Number(x["year"])) && Number.isFinite(Number(x["month"])),
        )
        .map((x) => ({
          year: Number(x["year"]),
          month: Number(x["month"]),
          valor: Number(x["valor"]) || 0,
        }))
    : [];

export function usePlanoVigenteResumo(unitId: string | null) {
  const planoFn = useServerFn(getPlanoVigente);
  const simFn = useServerFn(getSimulacaoFinanciamentos);

  const { data: plano } = useQuery({
    queryKey: ["plano-vigente", unitId],
    queryFn: () => planoFn({ data: { unitId } }),
  });
  const { data: simData } = useQuery({
    queryKey: ["simFinanciamentos", unitId],
    queryFn: () => simFn({ data: { unitId } }),
    staleTime: 60_000,
  });

  const baseYear = new Date().getFullYear();
  const baseMonth = new Date().getMonth();

  const res = useMemo(() => {
    if (!plano || !simData?.parcelas.length) return null;
    const base = { contratos: simData.contratos, baseYear, baseMonth };
    const semAmort = simularAmortizacao({
      ...base,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      valorMensal: 0,
      ordem: ESTRATEGIA_PADRAO,
      reinvestir: false,
      reinvestirCapitalizacao: false,
    });
    const comAmort = simularAmortizacao({
      ...base,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      ordem: plano.estrategia as OrdemAtaque,
      reinvestir: plano.reinvestir,
      reinvestirCapitalizacao: plano.reinvestir_capitalizacao,
      modo: plano.modo,
      valorMensal: plano.valor_mensal,
      tetoMensal: plano.teto_mensal,
      faixas: plano.modo === "escalonado" ? listaDoPlano(plano.faixas) : [],
      aportes: listaDoPlano(plano.aportes),
    });
    const antecipacao =
      comAmort.fimYear !== null && semAmort.fimYear !== null
        ? semAmort.fimYear * 12 +
          (semAmort.fimMonth ?? 0) -
          (comAmort.fimYear * 12 + (comAmort.fimMonth ?? 0))
        : 0;
    return { comAmort, semAmort, antecipacao, economia: semAmort.totalPago - comAmort.totalPago };
  }, [plano, simData, baseYear, baseMonth]);

  return { plano: plano ?? null, res, baseYear, baseMonth };
}
