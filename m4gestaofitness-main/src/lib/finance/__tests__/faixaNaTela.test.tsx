// @vitest-environment jsdom
//
// TESTE DE CIMA — monta o `SimuladorAmortizacao` inteiro, o mesmo componente
// que a rota monta, e olha o HTML que o usuário vê.
//
// Por que este arquivo existe: o teste anterior renderizava só a `FaixaResultadoSim`
// isolada. Ele provava que a PEÇA nova funcionava, não que a TELA a usava — e
// ficou verde enquanto a produção continuava mostrando "Economia total" e um
// prazo generalizado. Aqui nada é renderizado à mão: só o simulador.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { simDataFalsa } from "./fixtures/simDataFalsa";

// O simulador chama server functions; no teste elas nunca saem do processo.
vi.mock("@tanstack/react-start", async (orig) => ({
  ...((await orig()) as object),
  useServerFn: () => async () => null,
}));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { success: () => {}, error: () => {} }),
}));

// jsdom não tem ResizeObserver; o recharts do simulador precisa dele.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as never;
(globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;

const { SimuladorAmortizacao } = await import("@/components/finance/SimuladorAmortizacao");

const BASE_YEAR = new Date().getFullYear();
const BASE_MONTH = new Date().getMonth();

const plano = {
  id: "plano-1",
  unit_id: "u1",
  modo: "valor_fixo",
  valor_mensal: 170_000,
  teto_mensal: 0,
  estrategia: "maior_taxa",
  reinvestir: true,
  faixas: [],
  aportes: [],
};

let container: HTMLDivElement;
let root: Root;

async function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["plano-vigente", "u1"], plano);
  qc.setQueryData(["simFinanciamentos", "u1"], simDataFalsa(BASE_YEAR, BASE_MONTH));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <SimuladorAmortizacao
          unitId="u1"
          unitName="Rio das Pedras"
          podeDefinirPlano
          podeRegistrar
        />
      </QueryClientProvider>,
    );
  });
  return container.textContent ?? "";
}

let texto = "";
beforeEach(async () => {
  texto = (await montar()).replace(/\u00a0/g, " ");
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("a faixa de resultado que aparece na tela", () => {
  it("a simulação de fato rodou (senão o resto não prova nada)", () => {
    expect(texto).toContain("Dívida zerada em");
    expect(texto).toContain("Saída mensal no pico");
  });

  it("mostra 'Juros evitados' e nunca 'Economia total'", () => {
    expect(texto).toContain("Juros evitados");
    expect(texto.toLowerCase()).not.toContain("economia total");
  });

  it("mostra a outra metade da capitalização: não corrigida e economia líquida", () => {
    expect(texto).toContain("Capitalização antecipada");
    expect(texto).toContain("Capitalização não corrigida");
    expect(texto).toContain("Economia líquida");
  });

  it("diz na tela que a capitalização resgatada volta para o orçamento no mês seguinte", () => {
    expect(texto).toContain("volta para o orçamento de amortização no mês seguinte");
    // Duas caixas independentes: parcela liberada e título resgatado.
    expect(texto).toContain("Reinvestir as parcelas liberadas");
    expect(texto).toContain("Reinvestir a capitalização resgatada");
    // O cabeçalho do cenário menciona AS DUAS quando as duas estão ligadas.
    expect(texto).toContain(
      "reinvestindo as parcelas liberadas pelos contratos já quitados e a capitalização resgatada",
    );
  });

  it("o resumo da antecipação sai dos mesmos meses das linhas de detalhe", () => {
    // "…, 14 e 22 meses antes." vs as linhas "volta em Dez/2027 (sem plano: Out/2029)"
    const resumo = /Capitalização antecipada:.*?\s((?:\d+(?:, | e ))*\d+) (?:meses|mês) antes/.exec(
      texto,
    );
    expect(resumo).not.toBeNull();
    const nosResumo = (resumo![1].match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b);

    const MES = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ];
    const idx = (s: string) => {
      const [m, y] = s.split("/");
      return Number(y) * 12 + MES.indexOf(m);
    };
    const detalhes = [
      ...texto.matchAll(/volta em (\w{3}\/\d{4}) \(sem plano: (\w{3}\/\d{4})\)/g),
    ].map((m) => idx(m[2]) - idx(m[1]));
    expect(detalhes.length).toBeGreaterThan(1);

    const distintos = [...new Set(detalhes.filter((d) => d > 0))].sort((a, b) => a - b);
    expect(nosResumo).toEqual(distintos);
    // e nunca só o maior aplicado ao total
    if (distintos.length > 1) expect(nosResumo).not.toEqual([Math.max(...distintos)]);
  });
});
