import { describe, expect, it } from "vitest";
import { empresaCasa, erroDaEmpresa } from "./empresas";

describe("cadastro de empresas (0243)", () => {
  it("CNPJ é obrigatório e conferido só quando o documento é CNPJ", () => {
    expect(erroDaEmpresa({ nome: "Santander", documento: "a_cadastrar", cnpj: null })).toBeNull();
    expect(erroDaEmpresa({ nome: "Real Leader", documento: "exterior", cnpj: null })).toBeNull();
    expect(erroDaEmpresa({ nome: "X", documento: "cnpj", cnpj: "123" })).toMatch(/14 dígitos/);
    expect(erroDaEmpresa({ nome: "X", documento: "cnpj", cnpj: "11.111.111/1111-11" })).toMatch(/não confere/);
    expect(erroDaEmpresa({ nome: "Franqueadora", documento: "cnpj", cnpj: "34.265.772/0001-77" })).toBeNull();
    expect(erroDaEmpresa({ nome: "  ", documento: "a_cadastrar", cnpj: null })).toMatch(/nome/);
  });
  it("busca por nome sem acento, razão social e dígitos do CNPJ", () => {
    const e = { nome: "Itaú", razaoSocial: "ITAU UNIBANCO S.A.", cnpj: "60701190000104" };
    expect(empresaCasa(e, "itau")).toBe(true);
    expect(empresaCasa(e, "unibanco")).toBe(true);
    expect(empresaCasa(e, "60.701")).toBe(true);
    expect(empresaCasa(e, "bradesco")).toBe(false);
    expect(empresaCasa(e, "")).toBe(true);
  });
});
