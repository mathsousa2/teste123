// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const RULES = [
  {
    id: "1",
    key: "engraxamento",
    nome: "Engraxar",
    ideal_days: 90,
    limite_days: 120,
    aviso_days: 7,
    material: null,
  },
  {
    id: "2",
    key: "guias",
    nome: "Guias",
    ideal_days: 30,
    limite_days: 45,
    aviso_days: 5,
    material: "graxa branca",
  },
  {
    id: "3",
    key: "esteira_preventiva",
    nome: "Preventiva",
    ideal_days: 30,
    limite_days: 40,
    aviso_days: 5,
    material: null,
  },
  {
    id: "4",
    key: "esteira_profunda",
    nome: "Preventiva profunda",
    ideal_days: 180,
    limite_days: 200,
    aviso_days: 10,
    material: null,
  },
  {
    id: "5",
    key: "nova_regra",
    nome: "Regra nova",
    ideal_days: 10,
    limite_days: 12,
    aviso_days: 2,
    material: null,
  },
];

const COVERAGE = [
  { scope: "rule", rule_key: "engraxamento", machines: 0 },
  { scope: "rule", rule_key: "guias", machines: 76 },
  { scope: "rule", rule_key: "esteira_preventiva", machines: 25 },
  { scope: "rule", rule_key: "esteira_profunda", machines: 25 },
  { scope: "rule", rule_key: "nova_regra", machines: 3 },
  { scope: "universo", rule_key: "musculacao", machines: 107 },
  { scope: "universo", rule_key: "esteira", machines: 25 },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: () =>
          Promise.resolve({ data: table === "care_maintenance_rules" ? RULES : [], error: null }),
        eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
      }),
    }),
    rpc: () => Promise.resolve({ data: COVERAGE, error: null }),
  },
}));

import { ProcessosView } from "../ProcessosView";

function renderView(unitId: string | null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ProcessosView isAdmin unitId={unitId} />
    </QueryClientProvider>,
  );
}

afterEach(() => cleanup());

describe("ProcessosView — grupos e alcance", () => {
  it("agrupa por aplicabilidade e mostra universo e alcance vindos do banco", async () => {
    renderView("unit-1");
    await waitFor(() => expect(screen.getByText("Musculação")).toBeTruthy());
    expect(screen.getByText("Cardio › Esteira")).toBeTruthy();
    expect(screen.getByText("Outros")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("107 máquinas")).toBeTruthy());
    expect(screen.getByText("25 esteiras")).toBeTruthy();
    expect(screen.getByText("76 máquinas")).toBeTruthy();
    expect(screen.getByText("⚠ nenhuma máquina desta unidade recebe esta rotina")).toBeTruthy();
  });

  it("sem unidade ativa, omite as linhas de alcance mas mantém os grupos", async () => {
    renderView(null);
    await waitFor(() => expect(screen.getByText("Musculação")).toBeTruthy());
    expect(screen.queryByText(/aplica-se a/)).toBeNull();
    expect(screen.queryByText(/nenhuma máquina desta unidade/)).toBeNull();
    expect(screen.queryByText("107 máquinas")).toBeNull();
  });
});
