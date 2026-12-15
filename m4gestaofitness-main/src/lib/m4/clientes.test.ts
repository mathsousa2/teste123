import { describe, expect, it } from "vitest";
import { candidatosDeId, erroDoDocumento, mascararCpf, primeiroIdLivre, slugDoCliente } from "./clientes";

describe("slugDoCliente", () => {
  it("tira acento, troca separador por _ e fica só [a-z0-9_]", () => {
    expect(slugDoCliente("Grupo Gaviões Ltda.")).toBe("grupo_gavioes_ltda");
    expect(slugDoCliente("  João & Maria  ")).toBe("joao_maria");
    expect(slugDoCliente("ACADEMIA-ZÉ")).toBe("academia_ze");
  });
  it("nunca passa de 40 nem termina em _", () => {
    const s = slugDoCliente("a".repeat(39) + " bcd");
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s).toBe("a".repeat(39));
    expect(slugDoCliente("x".repeat(60))).toHaveLength(40);
  });
  it("vazio vira «cliente»", () => {
    expect(slugDoCliente("")).toBe("cliente");
    expect(slugDoCliente("***")).toBe("cliente");
  });
});

describe("id livre", () => {
  it("acrescenta _2, _3… cabendo nos 40", () => {
    expect(candidatosDeId("gavioes", 3)).toEqual(["gavioes", "gavioes_2", "gavioes_3"]);
    const longo = "x".repeat(40);
    for (const c of candidatosDeId(longo, 12)) expect(c.length).toBeLessThanOrEqual(40);
    expect(candidatosDeId(longo, 10)[9]).toBe("x".repeat(37) + "_10");
  });
  it("pula o que já é cliente ou marca", () => {
    expect(primeiroIdLivre("gavioes", [])).toBe("gavioes");
    expect(primeiroIdLivre("gavioes", ["gavioes", "gavioes_2"])).toBe("gavioes_3");
    expect(primeiroIdLivre("a", ["a", "a_2"], 2)).toBeNull();
  });
});

describe("documento do titular", () => {
  it("CPF", () => {
    expect(erroDoDocumento("pf", "529.982.247-25")).toBeNull();
    expect(erroDoDocumento("pf", "529.982.247-24")).toBe("CPF inválido.");
    expect(erroDoDocumento("pf", "111.111.111-11")).toBe("CPF inválido.");
    expect(erroDoDocumento("pf", "123")).toBe("O CPF tem 11 dígitos.");
  });
  it("CNPJ", () => {
    expect(erroDoDocumento("pj", "11.222.333/0001-81")).toBeNull();
    expect(erroDoDocumento("pj", "11.222.333/0001-82")).toBe("CNPJ inválido.");
    expect(erroDoDocumento("pj", "52998224725")).toBe("O CNPJ tem 14 dígitos.");
  });
});

describe("mascararCpf", () => {
  it("mostra só o miolo", () => {
    expect(mascararCpf("12345678901")).toBe("***.456.789-**");
    expect(mascararCpf("123.456.789-01")).toBe("***.456.789-**");
  });
  it("fora de 11 dígitos, nada", () => {
    expect(mascararCpf(null)).toBe("");
    expect(mascararCpf("123")).toBe("");
  });
});
