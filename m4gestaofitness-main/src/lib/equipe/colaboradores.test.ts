import { describe, expect, it } from "vitest";
import { avisosDoVinculo, contadores, filtrar, type Colaborador } from "./colaboradores";
const base: Colaborador = { vinculoId: "1", nome: "Ana Teste", matricula: 1, cargo: "Professor", unidade: "B1", unidadeId: "u1", tipoVinculo: "clt", situacao: "ativo", desde: "2026-12-01", temLogin: false, avisos: [], vencendo: false, faltando: false };

describe("colaboradores", () => {
  it("avisa o que falta e o que vence", () => {
    const r = avisosDoVinculo(["aso_admissional", "raca_cor"], [{ tipo: "rg_cpf", validade: null }, { tipo: "cref", validade: "2026-12-30" }], "2026-12-14");
    expect(r.avisos).toEqual(["Falta ASO admissional", "Falta Raça/cor", "CREF vence em 16 dias"]);
    expect(r.faltando).toBe(true);
    expect(r.vencendo).toBe(true);
    expect(avisosDoVinculo([], [{ tipo: "rg_cpf", validade: null }], "2026-12-14").avisos).toEqual([]);
    expect(avisosDoVinculo([], [{ tipo: "rg_cpf", validade: null }, { tipo: "aso_admissional", validade: "2026-12-01" }], "2026-12-14").avisos).toEqual(["ASO admissional vencido"]);
  });
  it("filtra e conta", () => {
    const l: Colaborador[] = [base, { ...base, vinculoId: "2", situacao: "desligado" }, { ...base, vinculoId: "3", situacao: "aguardando_documentos", temLogin: true, nome: "Bia" }];
    expect(filtrar(l, "todos", "", "").map((c) => c.vinculoId)).toEqual(["1", "3"]);
    expect(filtrar(l, "desligados", "", "").map((c) => c.vinculoId)).toEqual(["2"]);
    expect(filtrar(l, "sem_login", "", "").map((c) => c.vinculoId)).toEqual(["1"]);
    expect(filtrar(l, "todos", "", "bia").map((c) => c.vinculoId)).toEqual(["3"]);
    expect(contadores(l)).toEqual({ ativos: 1, aguardando: 1, vencendo: 0, semLogin: 1 });
  });
});
