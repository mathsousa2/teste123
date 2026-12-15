import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CAMPOS_PESSOA,
  ESCOLARIDADES,
  dadosVazios,
  dataIsoValida,
  nomesConferem,
  normalizarCep,
  normalizarPis,
  normalizarTelefone,
  rotuloEscolaridade,
  validarDadosPessoais,
} from "./pessoa";

const HOJE = "2026-12-14";
const valida = (x: unknown) => validarDadosPessoais(x, HOJE);

describe("escolaridade", () => {
  it("tem os mesmos valores, na mesma ordem, do CHECK da 0264", () => {
    const sql = readFileSync(resolve(__dirname, "../../../drizzle/migrations/0264_pessoa_unica_b1_b3.sql"), "utf8");
    const bloco = /escolaridade text check \(escolaridade is null or escolaridade in \(([\s\S]*?)\)\)/.exec(sql);
    expect(bloco).not.toBeNull();
    const doCheck = [...bloco![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(ESCOLARIDADES.map((e) => e.valor)).toEqual(doCheck);
  });
  it("todo valor tem rótulo em português; valor fora da lista não tem", () => {
    for (const e of ESCOLARIDADES) expect(rotuloEscolaridade(e.valor)).toBe(e.rotulo);
    expect(rotuloEscolaridade("pos_graduacao")).toBe("Pós-graduação");
    expect(rotuloEscolaridade("phd")).toBe("");
    expect(rotuloEscolaridade(null)).toBe("");
  });
});

describe("normalizações", () => {
  it("CEP e PIS ficam só com dígitos", () => {
    expect(normalizarCep("01310-100")).toBe("01310100");
    expect(normalizarPis("120.4567.890-1")).toBe("12045678901");
    expect(normalizarCep(null)).toBe("");
  });
  it("telefone: só dígitos, sem o 55 do país", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("11987654321");
    expect(normalizarTelefone("+55 11 98765-4321")).toBe("11987654321");
    expect(normalizarTelefone("5511987654321")).toBe("11987654321");
    expect(normalizarTelefone("(55) 3222-1111")).toBe("5532221111"); // DDD 55 com 10 dígitos fica
  });
  it("data ISO tem de existir no calendário", () => {
    expect(dataIsoValida("2000-02-29")).toBe(true);
    expect(dataIsoValida("2001-02-29")).toBe(false);
    expect(dataIsoValida("2001-13-01")).toBe(false);
    expect(dataIsoValida("01/02/2001")).toBe(false);
  });
});

describe("validarDadosPessoais", () => {
  it("vazio vira null em todos os campos (a ficha vazia é válida)", () => {
    const r = valida(Object.fromEntries(CAMPOS_PESSOA.map((c) => [c, "   "])));
    expect(r).toEqual({ ok: true, dados: dadosVazios() });
    expect(valida({})).toEqual({ ok: true, dados: dadosVazios() });
  });
  it("normaliza: trim, UF maiúscula, CEP/PIS/telefone só dígitos", () => {
    const r = valida({
      nome_social: "  Ana  ",
      rg_uf: "sp",
      uf: " rj ",
      cep: "01310-100",
      pis: "120.4567.890-1",
      celular: "(11) 98765-4321",
      emergencia_telefone: "+55 (21) 3333-4444",
      escolaridade: "superior_completo",
      nascimento: "1990-05-20",
      email: " ana@exemplo.com ",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados).toMatchObject({
      nome_social: "Ana",
      rg_uf: "SP",
      uf: "RJ",
      cep: "01310100",
      pis: "12045678901",
      celular: "11987654321",
      emergencia_telefone: "2133334444",
      escolaridade: "superior_completo",
      nascimento: "1990-05-20",
      email: "ana@exemplo.com",
    });
  });
  it.each([
    [{ cep: "0131-010" }, "cep"],
    [{ pis: "1234567890" }, "pis"],
    [{ rg_uf: "S" }, "rg_uf"],
    [{ uf: "S1" }, "uf"],
    [{ escolaridade: "phd" }, "escolaridade"],
    [{ nascimento: "20/05/1990" }, "nascimento"],
    [{ nascimento: "1890-01-01" }, "nascimento"],
    [{ nascimento: "2027-01-01" }, "nascimento"],
    [{ rg_emissao: "2030-01-01" }, "rg_emissao"],
    [{ celular: "9876-5432" }, "celular"],
    [{ email: "ana@" }, "email"],
    [{ nome_social: "x".repeat(121) }, "nome_social"],
    [{ ctps_serie: "12345678901" }, "ctps_serie"],
  ])("recusa %j no campo certo", (entrada, campo) => {
    const r = valida(entrada);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.erros)).toContain(campo);
    expect(r.mensagem).toBeTruthy();
  });
  it("recusa campo que não existe na ficha (nome civil e CPF não passam por aqui)", () => {
    expect(valida({ cpf: "12345678909" }).ok).toBe(false);
    expect(valida({ nome: "Fulano" }).ok).toBe(false);
  });
  it("nascimento hoje vale; amanhã não", () => {
    expect(valida({ nascimento: HOJE }).ok).toBe(true);
    expect(valida({ nascimento: "2026-12-15" }).ok).toBe(false);
  });
});

describe("nomesConferem", () => {
  it("ignora acento, caixa e espaço repetido", () => {
    expect(nomesConferem("José  da Silva", "jose da silva")).toBe(true);
    expect(nomesConferem("José da Silva", "José Silva")).toBe(false);
    expect(nomesConferem("", "")).toBe(false);
    expect(nomesConferem(null, "x")).toBe(false);
  });
});
