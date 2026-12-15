import { describe, expect, it } from "vitest";
import { erroDoCargo, lerValor, formatarReais, nomeDaForma } from "./cargos";

const base = { nome: "Professor de musculação", cbo: "224120", salario: "2.500,00", formaPagamento: "mensal" as const, acesso: "", exigeCref: true };

describe("cargos do Equipe", () => {
  it("lê valores em reais", () => {
    expect(lerValor("2.500,00")).toBe(2500);
    expect(lerValor("R$ 2.500,5")).toBe(2500.5);
    expect(lerValor("2500")).toBe(2500);
    expect(lerValor("")).toBeNull();
    expect(Number.isNaN(lerValor("abc") as number)).toBe(true);
  });
  it("aceita um cargo certo e sem salário", () => {
    expect(erroDoCargo(base)).toBeNull();
    expect(erroDoCargo({ ...base, salario: "", cbo: "" })).toBeNull();
  });
  it("recusa CBO errado e salário inválido", () => {
    expect(erroDoCargo({ ...base, cbo: "2241" })).toMatch(/CBO/);
    expect(erroDoCargo({ ...base, salario: "dois mil" })).toMatch(/salário/);
  });
  it("formata para a tela", () => {
    expect(formatarReais(null)).toBe("—");
    expect(formatarReais(2500)).toMatch(/2\.500,00/);
    expect(nomeDaForma("hora_aula")).toBe("Hora/aula");
  });
});
