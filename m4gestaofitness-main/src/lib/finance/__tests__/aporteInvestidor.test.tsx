// @vitest-environment jsdom
//
// Sócio-investidor no simulador: some o FORMULÁRIO de aporte pontual, nunca a
// informação. Se um aporte de R$ 200.000 está embutido no resultado, ele
// continua à vista — senão o número não fecha com o aporte mensal do cabeçalho.
import { describe, it, expect, vi, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { simDataFalsa } from "./fixtures/simDataFalsa";

let papel = "admin";

vi.mock("@tanstack/react-start", async (orig) => ({
  ...((await orig()) as object),
  useServerFn: () => async () => null,
}));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { success: () => {}, error: () => {} }),
}));
vi.mock("@/components/app/useMyProfile", () => ({
  useMyProfile: () => ({ data: { role: papel } }),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as never;
(globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;

const { SimuladorAmortizacao } = await import("@/components/finance/SimuladorAmortizacao");

const BASE_YEAR = new Date().getFullYear();
const BASE_MONTH = new Date().getMonth();
const APORTE_MES = {
  year: BASE_YEAR + (BASE_MONTH + 2 > 11 ? 1 : 0),
  month: (BASE_MONTH + 2) % 12,
};

const plano = {
  id: "plano-1",
  unit_id: "u1",
  modo: "valor_fixo",
  valor_mensal: 170_000,
  teto_mensal: 0,
  estrategia: "maior_taxa",
  reinvestir: true,
  faixas: [],
  aportes: [{ ...APORTE_MES, valor: 200_000 }],
};

let container: HTMLDivElement;
let root: Root;

async function montar(role: string) {
  papel = role;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["plano-vigente", "u1"], plano);
  qc.setQueryData(["simFinanciamentos", "u1"], simDataFalsa(BASE_YEAR, BASE_MONTH));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <SimuladorAmortizacao unitId="u1" unitName="Rio das Pedras" />
      </QueryClientProvider>,
    );
  });
  return container;
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const txt = (c: HTMLElement) => (c.textContent ?? "").replace(/\u00a0/g, " ");

describe("bloco de aporte pontual por papel", () => {
  it("gestor vê o formulário inteiro", async () => {
    const c = await montar("manager");
    expect(txt(c)).toContain("Vou aportar");
    expect(txt(c)).toContain("Acrescentar");
  });

  it("sócio-investidor não vê o formulário", async () => {
    const c = await montar("socio_investidor");
    expect(txt(c)).not.toContain("Vou aportar");
    expect(txt(c)).not.toContain("Acrescentar");
    expect(c.querySelectorAll('input[type="month"]').length).toBe(0);
  });

  it("sócio-investidor continua vendo os aportes já lançados, em leitura", async () => {
    const c = await montar("socio_investidor");
    const linhas = c.querySelectorAll('[data-testid="aporte-leitura"]');
    expect(linhas.length).toBe(1);
    expect(linhas[0].textContent).toContain("200.000");
  });

  it("o resto da tela continua igual para o sócio-investidor", async () => {
    const t = txt(await montar("socio_investidor"));
    expect(t).toContain("Reinvestir as parcelas liberadas");
    expect(t).toContain("Ordem de quitação dos contratos");
    expect(t).toContain("Dívida zerada em");
  });
});
