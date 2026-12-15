import { describe, expect, it } from "vitest";
import { documentosEsperados, faltandoImovel, formatarSqlIptu, nomeDoImovel, situacaoDoStatus } from "./imoveis";

describe("imóveis da unidade (0207, ficha 0211)", () => {
  it("formata o SQL do IPTU de SP e deixa outros formatos como digitados", () => {
    expect(formatarSqlIptu("05512300451")).toBe("055.123.0045-1");
    expect(formatarSqlIptu("055.123.0045-1")).toBe("055.123.0045-1");
    expect(formatarSqlIptu(" 12345 ")).toBe("12345");
  });

  it("nome = categoria, e o complemento só entra quando existe", () => {
    expect(nomeDoImovel("academia", null)).toBe("Academia");
    expect(nomeDoImovel("estacionamento", "  ")).toBe("Estacionamento");
    expect(nomeDoImovel("estacionamento", "Fundos")).toBe("Estacionamento · Fundos");
  });

  it("status Encerrado tira o imóvel da lista ativa; sem status, mantém a situação", () => {
    expect(situacaoDoStatus("encerrado", "ativo")).toBe("encerrado");
    expect(situacaoDoStatus("operando", "encerrado")).toBe("ativo");
    expect(situacaoDoStatus(null, "encerrado")).toBe("encerrado");
  });

  it("cobra o que todo imóvel tem; proprietário não, quando é próprio", () => {
    const cheio = { logradouro: "Av. X", regime: "aluguel" as const, areaConstruidaM2: 800, iptuSql: "x", proprietario: "y", matricula: "z" };
    expect(faltandoImovel(cheio)).toEqual([]);
    expect(faltandoImovel({ ...cheio, regime: "proprio", proprietario: null })).toEqual([]);
    expect(faltandoImovel({ logradouro: null, regime: null, areaConstruidaM2: null, iptuSql: null, proprietario: null, matricula: null })).toEqual([
      "endereço",
      "regime",
      "área construída",
      "inscrição do IPTU",
      "matrícula",
      "proprietário",
    ]);
  });
});

describe("documentosEsperados", () => {
  it("posse pelo regime; IPTU e seguro sempre; sem regime não adivinha a posse", () => {
    expect(documentosEsperados("aluguel")).toEqual(["imovel_locacao", "imovel_iptu", "imovel_seguro"]);
    expect(documentosEsperados("bts")).toEqual(["imovel_bts", "imovel_iptu", "imovel_seguro"]);
    expect(documentosEsperados("proprio")).toEqual(["imovel_iptu", "imovel_seguro"]);
    expect(documentosEsperados(null)).toEqual(["imovel_iptu", "imovel_seguro"]);
  });
});
