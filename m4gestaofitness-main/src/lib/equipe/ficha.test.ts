import { describe, expect, it } from "vitest";
import { cnpjBr, cpfBr, faltandoNaFicha, horas, montarFicha, type DadosFicha } from "./ficha";

const P = { nome: "Pessoa Teste", cpf: "52998224725", nascimento: "1990-05-02", rgNumero: "1234", rgOrgao: "SSP", rgUf: "SP", rgEmissao: null, pis: "12345678901",
  ctpsDigital: true, ctpsNumero: null, ctpsSerie: null, escolaridade: null, celular: null, email: null, cep: "01001000", logradouro: "Praça da Sé", numero: "1",
  complemento: null, bairro: null, cidade: "São Paulo", uf: "SP" };
const F: DadosFicha = {
  empresa: { razaoSocial: "Academia Teste LTDA", cnpj: "00000000000191", unidade: "Unidade 1" },
  vinculo: { matricula: 12, tipo: "clt", cargo: "Professor de musculação", cbo: null, desde: "2026-12-15", experienciaAte: null, situacao: "ativo" },
  pessoa: P, racaCor: "sem_permissao", remuneracao: { salario: 2500, valorHora: null }, jornada: { escala: "6x1", cargaSemanalMin: 2640, intervaloMin: 60 },
  valeTransporte: true,
  documentos: [{ tipo: "aso_admissional", numero: null, uf: null, categoria: null, data: "2026-12-10", resultado: "apto", medico: "Dra. X", validade: null, temArquivo: true }],
  contas: [{ banco: "001 · Banco do Brasil", agencia: "1234", agenciaDigito: "5", conta: "6789", contaDigito: "0", tipoConta: "corrente", pixTipo: null, pixChave: null, principal: true },
    { banco: null, agencia: null, agenciaDigito: null, conta: null, contaDigito: null, tipoConta: null, pixTipo: "email", pixChave: "a@b.co", principal: false }],
};

describe("ficha para o contador (D-86)", () => {
  it("formata CPF, CNPJ e horas", () => {
    expect(cpfBr("52998224725")).toBe("529.982.247-25");
    expect(cnpjBr("00000000000191")).toBe("00.000.000/0001-91");
    expect(horas(2640)).toBe("44h");
    expect(horas(90)).toBe("1h30");
  });
  it("monta as seções na ordem do eSocial e esconde o dado sensível de quem não pode ver", () => {
    const s = montarFicha(F);
    expect(s.map((x) => x.titulo)).toEqual(["Empresa (empregador)", "Vínculo", "Trabalhador", "Endereço", "Remuneração e jornada", "Documentos", "Conta para receber"]);
    const trab = Object.fromEntries(s[2].linhas);
    expect(trab["Raça/cor (autodeclarada)"]).toBe("visível só para o Diretor do cliente");
    expect(trab["CTPS"]).toBe("Digital (vale o CPF)");
    expect(Object.fromEntries(s[5].linhas)["ASO admissional"]).toContain("anexo no M4");
    expect(s[6].linhas[0][0]).toBe("TED (principal)");
    expect(s[6].linhas[1][1]).toBe("E-mail: a@b.co");
  });
  it("aponta o que falta para o eSocial", () => {
    expect(faltandoNaFicha(montarFicha(F))).toEqual(["CBO"]);
  });
});
