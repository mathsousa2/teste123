import { describe, it, expect } from "vitest";
import {
  statusImplicadoPelasOcorrencias,
  podeRebaixarStatus,
  type OcorrenciaResumo,
} from "@/lib/care/statusMaquina";
import { rulesForProduct, type PreventiveProduct } from "@/lib/care/preventive";

// ---- fabricantes de ocorrência mínima -------------------------------------

function interdicao(
  interdiction_status: "solicitada" | "confirmada",
  station_label: string | null = null,
): OcorrenciaResumo {
  return { usage_answer: "interditar", interdiction_status, station_label };
}

function ressalva(): OcorrenciaResumo {
  return { usage_answer: "ressalva", interdiction_status: null, station_label: null };
}

// ---- statusImplicadoPelasOcorrencias --------------------------------------

describe("statusImplicadoPelasOcorrencias — interdição", () => {
  it("interdição confirmada em máquina de estação única → parado", () => {
    expect(statusImplicadoPelasOcorrencias([interdicao("confirmada")], 1)).toBe("parado");
    expect(statusImplicadoPelasOcorrencias([interdicao("confirmada")], null)).toBe("parado");
  });

  it("interdição apenas solicitada também → parado", () => {
    expect(statusImplicadoPelasOcorrencias([interdicao("solicitada")], 1)).toBe("parado");
  });

  it("4 estações com interdição em 2 → manutencao (parcial)", () => {
    const abertas = [
      interdicao("confirmada", "Estação 1"),
      interdicao("confirmada", "Estação 2"),
    ];
    expect(statusImplicadoPelasOcorrencias(abertas, 4)).toBe("manutencao");
  });

  it("4 estações com interdição sem station_label (máquina toda) → parado", () => {
    expect(statusImplicadoPelasOcorrencias([interdicao("confirmada")], 4)).toBe("parado");
  });

  it("4 estações com interdição nas 4 → parado", () => {
    const abertas = [1, 2, 3, 4].map((i) => interdicao("confirmada", `Estação ${i}`));
    expect(statusImplicadoPelasOcorrencias(abertas, 4)).toBe("parado");
  });
});

describe("statusImplicadoPelasOcorrencias — sem interdição", () => {
  it("só ressalva aberta → manutencao", () => {
    expect(statusImplicadoPelasOcorrencias([ressalva()])).toBe("manutencao");
    expect(statusImplicadoPelasOcorrencias([ressalva(), ressalva()], 4)).toBe("manutencao");
  });

  it("nenhuma ocorrência aberta → ok", () => {
    expect(statusImplicadoPelasOcorrencias([])).toBe("ok");
    expect(statusImplicadoPelasOcorrencias([], 4)).toBe("ok");
  });
});

// ---- podeRebaixarStatus ----------------------------------------------------

describe("podeRebaixarStatus", () => {
  it("sem ocorrências abertas, pode ir para ok", () => {
    expect(podeRebaixarStatus([], "ok")).toBe(true);
    expect(podeRebaixarStatus([], "manutencao")).toBe(true);
  });

  it("com interdição aberta, não pode ir para ok nem para manutencao", () => {
    const abertas = [interdicao("confirmada")];
    expect(podeRebaixarStatus(abertas, "ok")).toBe(false);
    expect(podeRebaixarStatus(abertas, "manutencao")).toBe(false);
  });

  it("escalar para parado sempre pode", () => {
    expect(podeRebaixarStatus([], "parado")).toBe(true);
    expect(podeRebaixarStatus([ressalva()], "parado")).toBe(true);
    expect(podeRebaixarStatus([interdicao("solicitada")], "parado")).toBe(true);
  });

  it("com ressalva aberta, pode ir para manutencao mas não para ok", () => {
    const abertas = [ressalva()];
    expect(podeRebaixarStatus(abertas, "manutencao")).toBe(true);
    expect(podeRebaixarStatus(abertas, "ok")).toBe(false);
  });
});

// ---- rulesForProduct: tem_engraxamento da máquina ---------------------------

describe("rulesForProduct — engraxamento é da máquina", () => {
  const produto: PreventiveProduct = {
    id: "p1",
    sector: "musculacao",
    load_type: "bateria",
    tem_guias: null,
    tem_engraxamento: null,
    cardio_tipo: null,
  };

  it("máquina com tem_engraxamento null não inclui engraxamento", () => {
    const keys = rulesForProduct(produto, { tem_engraxamento: null });
    expect(keys).toContain("guias");
    expect(keys).not.toContain("engraxamento");
  });

  it("máquina sem o campo (substituição zera o override) não inclui engraxamento", () => {
    expect(rulesForProduct(produto, {})).not.toContain("engraxamento");
    expect(rulesForProduct(produto)).not.toContain("engraxamento");
  });

  it("máquina com tem_engraxamento true inclui engraxamento", () => {
    expect(rulesForProduct(produto, { tem_engraxamento: true })).toContain("engraxamento");
  });

  it("máquina com tem_engraxamento false não inclui engraxamento", () => {
    expect(rulesForProduct(produto, { tem_engraxamento: false })).not.toContain("engraxamento");
  });
});
