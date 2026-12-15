import { describe, expect, it } from "vitest";
import { decidirSincronia, lerArea, lerCartorio, lerEndereco, lerMatricula, lerProprietario, lerSql, propostasDoAcordo, type CampoDoAcordo } from "./imovelDoAcordo";

// Textos reais de legal_campos (contratos ligados aos imóveis, medidos em 10/12/2026), sem dado de pessoa.
describe("leitores do Acordo → ficha do imóvel", () => {
  it("lê os 4 formatos de endereço medidos", () => {
    expect(lerEndereco("Avenida Rio das Pedras, 341, Jardim Aricanduva, São Paulo/ SP")).toEqual({
      logradouro: "Avenida Rio das Pedras", numero: "341", bairro: "Jardim Aricanduva", cep: null, cidade: "São Paulo", uf: "SP",
    });
    expect(lerEndereco("AV RIO DAS PEDRAS, 341 JARDIM ARICANDUVA CEP 03453-000", true)).toEqual({
      logradouro: "Av. Rio das Pedras", numero: "341", bairro: "Jardim Aricanduva", cep: "03453000", cidade: "São Paulo", uf: "SP",
    });
    expect(lerEndereco("AV RIO DAS PEDRAS, 1793 CEP 03453-100", true)).toEqual({
      logradouro: "Av. Rio das Pedras", numero: "1793", bairro: null, cep: "03453100", cidade: "São Paulo", uf: "SP",
    });
    expect(lerEndereco("Avenida Rio das Pedras, n.º 262 - Jardim Aricanduva - São Paulo - Cep. 03452-000")).toEqual({
      logradouro: "Avenida Rio das Pedras", numero: "262", bairro: "Jardim Aricanduva", cep: "03452000", cidade: "São Paulo", uf: "SP",
    });
  });

  it("matrícula e transcrição; cartório só com o ordinal escrito («98 Cartório» fica vazio)", () => {
    const conferido = "matrícula de nº. 209.852 perante o 98 Cartório de Registro de Imóveis desta Capital";
    expect(lerMatricula(conferido)).toBe("Matrícula 209.852");
    expect(lerCartorio(conferido)).toBeNull();
    const t = "Transcrição n.º 73.237 de 8 de agosto de 1961 do 9º Registro de Imóveis de São Paulo";
    expect(lerMatricula(t)).toBe("Transcrição 73.237");
    expect(lerCartorio(t)).toBe("9º Registro de Imóveis");
  });

  it("proprietário sem documento de pessoa", () => {
    expect(lerProprietario("ESPÓLIO DE FULANO DE TAL, representado pela inventariante")).toBe("Espólio de Fulano de Tal");
    expect(lerProprietario("FULANO DE TAL - CPF 000.000.000-00")).toBe("Fulano de Tal");
    expect(lerProprietario("FULANO CPF 00000000000")).toBe("Fulano");
  });

  it("área e SQL só na forma inequívoca", () => {
    expect(lerArea("2.072")).toBe(2072);
    expect(lerArea("1.607,50")).toBe(1607.5);
    expect(lerArea("cerca de 2 mil")).toBeNull();
    expect(lerSql("116.278.0069-6")).toBe("116.278.0069-6");
    expect(lerSql("116.278")).toBeNull();
  });
});

const c = (perfil: string, campo: string, valor: string, conferido = false, exercicio: number | null = null): CampoDoAcordo => ({ contratoId: perfil + campo, perfil, campo, valor, conferido, exercicio });

describe("propostas e decisão", () => {
  it("conferido vence lido; locação antes do carnê para endereço; carnê mais novo", () => {
    const p = propostasDoAcordo([
      c("iptu", "endereco_imovel", "AV RIO DAS PEDRAS, 341 JARDIM ARICANDUVA CEP 03453-000", false, 2026),
      c("locacao", "imovel_endereco", "Avenida Rio das Pedras, 341, Jardim Aricanduva, São Paulo/ SP", true),
      c("iptu", "area_construida", "1.500", false, 2025),
      c("iptu", "area_construida", "1.651", false, 2026),
    ]);
    expect(p.bairro).toMatchObject({ valor: "Jardim Aricanduva", fonte: "conferido", documento: "contrato de locação" });
    expect(p.cep).toMatchObject({ valor: "03453000", fonte: "lido", documento: "IPTU 2026" });
    expect(p.area_construida_m2).toMatchObject({ valor: 1651, documento: "IPTU 2026" });
  });

  it("preenche só o vazio; igual ganha selo; diferente vira divergência; logradouro não diverge", () => {
    const p = propostasDoAcordo([
      c("locacao", "imovel_endereco", "Avenida Rio das Pedras, 341, Jardim Aricanduva, São Paulo/ SP", true),
      c("iptu", "area_construida", "1.651", false, 2026),
    ]);
    const s = decidirSincronia({ logradouro: "Av. Rio das Pedras", numero: "341", bairro: "Parque Maria Luiza", cidade: "São Paulo", uf: "SP", area_construida_m2: null }, {}, p);
    expect(Object.keys(s.preencher)).toEqual(["area_construida_m2"]);
    expect(s.preencher.area_construida_m2.origem).toMatchObject({ fonte: "lido", documento: "IPTU 2026" });
    expect(Object.keys(s.origem).sort()).toEqual(["cidade", "logradouro", "numero", "uf"]);
    expect(s.divergencias.map((d) => [d.coluna, d.ficha, d.documento])).toEqual([["bairro", "Parque Maria Luiza", "Jardim Aricanduva"]]);
  });

  it("lido que foi conferido no Acordo sobe o selo; o mesmo selo não regrava", () => {
    const p = propostasDoAcordo([c("iptu", "cadastro_imovel", "116.278.0069-6", true, 2026)]);
    const subir = decidirSincronia({ iptu_sql: "116.278.0069-6" }, { iptu_sql: { fonte: "lido", documento: "IPTU 2026" } }, p);
    expect(subir.origem.iptu_sql?.fonte).toBe("conferido");
    const igual = decidirSincronia({ iptu_sql: "116.278.0069-6" }, { iptu_sql: { fonte: "conferido", documento: "IPTU 2026", contrato_id: "iptucadastro_imovel" } }, p);
    expect(igual.origem).toEqual({});
  });
});
