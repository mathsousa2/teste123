import { describe, expect, it } from "vitest";
import { detalheCorrecao, fontesSemDado } from "./apontamentos";
import { ultimoDia } from "@/components/apontamentos/PainelApontamentos";

describe("apontamentos", () => {
  it("descreve as correções antigas de Rio das Pedras", () => {
    expect(detalheCorrecao("aluguel", { monthlyValue: 7000 }, { monthlyValue: 12000 }).replace(/\u00a0/g, " ")).toBe(
      "R$ 7.000,00 → R$ 12.000,00 por mês",
    );
    expect(
      detalheCorrecao(
        "vigencia",
        { startMonth: 9, startYear: 2024, endMonth: 8, endYear: 2029 },
        { startMonth: 10, startYear: 2024, endMonth: 9, endYear: 2029 },
      ),
    ).toBe("09/2024–08/2029 → 10/2024–09/2029");
    expect(detalheCorrecao("escalonamento", { steps: [] }, { steps: [1, 2, 3] })).toBe("0 → 3 degraus");
    expect(detalheCorrecao("outro", null, null)).toBe("cadastro ajustado ao contrato");
  });
  it("conta fonte sem dado (o «feito» sem extrato ligado)", () => {
    expect(fontesSemDado({ fontes: [{ nome: "a", origem: "", valor: "x" }, { nome: "b", origem: "", valor: null }] })).toBe(1);
  });
  it("«vale até» um mês = último dia do mês", () => {
    expect(ultimoDia("2027-12")).toBe("2027-12-31");
    expect(ultimoDia("2028-02")).toBe("2028-02-29");
  });
});
