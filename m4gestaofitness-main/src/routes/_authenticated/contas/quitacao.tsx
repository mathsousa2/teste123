// Tela de quitação: premissa em dois passos → `simularAmortizacao` → apresentação.
//
// A rota só orquestra: lê os contratos/parcelas do banco, chama o MOTOR duas
// vezes (sem aporte e com o aporte da premissa) e entrega `resumoQuitacao()`
// à tela. Nenhuma conta financeira acontece aqui nem no componente.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { usePeriod } from "@/components/app/PeriodContext";
import { useMyProfile } from "@/components/app/useMyProfile";
import { listUnits } from "@/lib/finance/entries.functions";
import { getSimulacaoFinanciamentos } from "@/lib/finance/financiamentos.functions";
import {
  simularAmortizacao,
  resumoQuitacao,
  escolherEstrategiaPadrao,
  REINVESTIR_PADRAO,
  type ResumoQuitacao,
} from "@/lib/finance/amortizacaoSim";
import { TelaQuitacao } from "@/components/finance/TelaQuitacao";

export const Route = createFileRoute("/_authenticated/contas/quitacao")({
  head: () => ({
    meta: [
      { title: "Quitação — M4 Contas" },
      {
        name: "description",
        content:
          "Quando a dívida zera com um aporte mensal: mês da quitação, juros evitados e liberação de caixa.",
      },
      { property: "og:title", content: "Quitação — M4 Contas" },
      {
        property: "og:description",
        content:
          "Quando a dívida zera com um aporte mensal: mês da quitação, juros evitados e liberação de caixa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuitacaoPage,
});

function QuitacaoPage() {
  const period = usePeriod();
  const { data: profile } = useMyProfile();
  const podeGerir = profile?.role === "admin" || profile?.role === "manager";

  const unitsFn = useServerFn(listUnits);
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => unitsFn() });

  const selecionada = period.unit === "ALL" ? null : (period.unit as string);
  const unitId = podeGerir ? selecionada : (selecionada ?? units[0]?.id ?? null);

  const simFn = useServerFn(getSimulacaoFinanciamentos);
  const { data: simData, isLoading } = useQuery({
    queryKey: ["simFinanciamentos", unitId],
    queryFn: () => simFn({ data: { unitId } }),
    staleTime: 60_000,
  });

  const [aporte, setAporte] = useState<number | null>(null);

  const resumo: ResumoQuitacao | null = useMemo(() => {
    if (aporte == null || !simData?.parcelas.length) return null;
    const base = {
      contratos: simData.contratos,
      baseYear: new Date().getFullYear(),
      baseMonth: new Date().getMonth(),
      reinvestir: REINVESTIR_PADRAO,
    };
    const clone = () => simData.parcelas.map((p) => ({ ...p }));
    const escolha = escolherEstrategiaPadrao({ ...base, parcelas: clone(), valorMensal: aporte });
    const semAporte = simularAmortizacao({
      ...base,
      parcelas: clone(),
      valorMensal: 0,
      ordem: escolha.ordem,
      reinvestir: false,
    });
    const comAporte = simularAmortizacao({
      ...base,
      parcelas: clone(),
      valorMensal: aporte,
      ordem: escolha.ordem,
    });
    return resumoQuitacao({
      base: semAporte,
      com: comAporte,
      aporteMensal: aporte,
      contratos: simData.contratos,
      parcelas: simData.parcelas,
      baseYear: base.baseYear,
      baseMonth: base.baseMonth,
    });
  }, [aporte, simData]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Quitação</h1>
        <p className="text-sm text-muted-foreground">
          Quando a dívida zera se você aportar todo mês além das parcelas contratadas.
        </p>
      </div>
      <TelaQuitacao resumo={resumo} onRodar={setAporte} rodando={isLoading} />
    </div>
  );
}
