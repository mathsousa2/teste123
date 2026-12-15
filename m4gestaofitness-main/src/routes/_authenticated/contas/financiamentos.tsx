import { createFileRoute } from "@tanstack/react-router";
import { FinanciamentosPainel } from "@/components/finance/FinanciamentosPainel";

/**
 * Tela cheia de financiamentos — fora do menu, acessível por link direto e
 * pela seção "Financiamentos" em Cadastros. Aqui ficam os KPIs de dívida.
 */
export const Route = createFileRoute("/_authenticated/contas/financiamentos")({
  head: () => ({
    meta: [
      { title: "Financiamentos — M4 Contas" },
      { name: "description", content: "Contratos de financiamento, cronograma de parcelas e saldo devedor." },
      { property: "og:title", content: "Financiamentos — M4 Contas" },
      { property: "og:description", content: "Contratos de financiamento, cronograma de parcelas e saldo devedor." },
    ],
  }),
  component: () => <FinanciamentosPainel kpis titulo="Financiamentos" voltarLabel="Financiamentos" />,
});
