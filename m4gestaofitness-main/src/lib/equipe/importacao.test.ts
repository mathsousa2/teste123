import { describe, expect, it } from "vitest";
import { casarCargo, casarUnidade, interpretarLinha, lerCsv, mapearColunas } from "./importacao";

const CAB = "Empresa;CNPJ;Matrícula;Nome;Situação;CPF;Admissão;Vínculo;Cargo;CBO;Horas/mês;Salário base";
const csv = [
  CAB,
  'ACADEMIA A LTDA;11.111.111/0001-91;8;"Pessoa; Um";Trabalhando;123.456.789-09;01/10/2024;Celetista;LIDER TÉCNICO;410105;180,00;R$ 18,03/hora (horista)',
  "ACADEMIA A LTDA;11.111.111/0001-91;1;Pessoa Dois;Trabalhando;111.222.333-96;01/06/2022;Celetista;AUXILIAR DE LIMPEZA PLENO;514320;220,00;R$ 2.962,40/mês",
  "ACADEMIA B LTDA;22.222.222/0001-00;36;Pessoa Três;Demitido;222.333.444-05;01/01/2025;Celetista;RECEPCIONISTA;422105;210,00;R$ 1.800,00/mês",
  "ACADEMIA B LTDA;22.222.222/0001-00;—;Pessoa Quatro;Admitida em dez/2026;333.444.555-01;01/12/2026;Celetista;RECEPCIONISTA;;210,00;—",
].join("\n");

describe("importação da relação de empregados", () => {
  const [cab, ...linhas] = lerCsv(csv);
  const { indice, faltam } = mapearColunas(cab);
  it("acha as colunas pelo nome, sem acento e sem caixa", () => {
    expect(faltam).toEqual([]);
    expect(indice.cpf).toBe(5);
    expect(mapearColunas(["Nome", "CPF"]).faltam).toEqual(["cnpj", "matricula", "admissao", "cargo", "salario"]);
  });
  it("lê aspas com separador dentro", () => {
    expect(linhas[0][3]).toBe("Pessoa; Um");
  });
  it("interpreta horista, mensal, desligado e sem matrícula", () => {
    const [a, b, c, d] = linhas.map((r, i) => interpretarLinha(i + 2, r, indice));
    expect(a).toMatchObject({ matricula: 8, desde: "2024-10-01", tipoVinculo: "clt", salario: null, valorHora: 18.03, cargaSemanalMin: 2160, fora: null, cpf: "12345678909" });
    expect(b).toMatchObject({ matricula: 1, salario: 2962.4, valorHora: null, cargaSemanalMin: 2640, fora: null });
    expect(c.fora).toBe("Desligado na planilha");
    expect(d.fora).toMatch(/sem matrícula/);
  });
  it("casa cargo (com «pleno» no cargo base) e unidade (CNPJ inteiro ou raiz única)", () => {
    const cargos = [{ nome: "Líder técnico" }, { nome: "Auxiliar de limpeza" }, { nome: "Recepcionista" }];
    expect(casarCargo("LIDER TÉCNICO", cargos)?.nome).toBe("Líder técnico");
    expect(casarCargo("AUXILIAR DE LIMPEZA PLENO", cargos)?.nome).toBe("Auxiliar de limpeza");
    expect(casarCargo("GERENTE", cargos)).toBeNull();
    const un = [{ id: "a", cnpj: "11111111000191" }, { id: "b", cnpj: "22222222000100" }, { id: "c", cnpj: "22222222000280" }];
    expect(casarUnidade("11.111.111/0002-72", un)?.id).toBe("a");
    expect(casarUnidade("22.222.222/0001-00", un)?.id).toBe("b");
    expect(casarUnidade("22.222.222/0009-99", un)).toBeNull();
  });
});
