import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  TIPOS_VINCULO, celularE164, cpfValido, formatarCpf, hashDoToken, linkDoConvite, linkWhatsApp, textoDasUnidades,
} from "./cadastro";

describe("cpfValido", () => {
  it("aceita CPF com dígitos certos, com ou sem máscara", () => {
    expect(cpfValido("000.000.001-91")).toBe(true);
    expect(cpfValido("52998224725")).toBe(true);
  });
  it("recusa dígito errado, tamanho errado e repetidos", () => {
    expect(cpfValido("52998224724")).toBe(false);
    expect(cpfValido("5299822472")).toBe(false);
    expect(cpfValido("11111111111")).toBe(false);
  });
});

describe("formatarCpf", () => {
  it("põe a máscara aos poucos", () => {
    expect(formatarCpf("529")).toBe("529");
    expect(formatarCpf("5299822")).toBe("529.982.2");
    expect(formatarCpf("52998224725")).toBe("529.982.247-25");
  });
});

describe("celularE164", () => {
  it("monta +55 com 11 dígitos e recusa curto", () => {
    expect(celularE164("BR", "(11) 98765-4321")).toBe("+5511987654321");
    expect(celularE164("BR", "98765-4321")).toBeNull();
    expect(celularE164("PT", "912345678")).toBe("+351912345678");
  });
});

describe("convite", () => {
  it("o hash é sha-256 em hex", async () => {
    expect(await hashDoToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("o link tem um parâmetro só e o wa.me leva o link dentro do texto", () => {
    const l = linkDoConvite("https://m4gestaofitness.com.br/", "tok_en-1");
    expect(l).toBe("https://m4gestaofitness.com.br/convite?t=tok_en-1");
    const w = linkWhatsApp("+5511987654321", "Ana Maria", l);
    expect(w.startsWith("https://wa.me/5511987654321?text=")).toBe(true);
    expect(decodeURIComponent(w.split("text=")[1]!)).toContain(l);
  });
});

describe("textoDasUnidades", () => {
  const u = [{ id: "a", empresaId: "g", nome: "Taipas" }, { id: "b", empresaId: "g", nome: "Aricanduva" }];
  it("ordena os nomes e diz «todas» quando é o caso", () => {
    expect(textoDasUnidades(false, ["a", "b"], u)).toBe("Aricanduva, Taipas");
    expect(textoDasUnidades(true, [], u)).toBe("Todas as unidades");
    expect(textoDasUnidades(false, [], u, true)).toBe("Todas as unidades");
  });
});

describe("arame: a lista de tipos de vínculo é a mesma do CHECK da 0187", () => {
  it("cada tipo do código está no CHECK e vice-versa", () => {
    const sql = readFileSync("drizzle/migrations/0187_m4_cadastros_convite.sql", "utf8");
    const m = sql.match(/tipo_vinculo in\s*\(([^)]*)\)/);
    expect(m).not.toBeNull();
    const doBanco = [...m![1]!.matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort();
    expect(TIPOS_VINCULO.map((t) => t.key).sort()).toEqual(doBanco);
  });
});
