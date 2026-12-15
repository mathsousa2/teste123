import { describe, it, expect } from "vitest";
import { parseMachineCode, canonicalMachineCode, normalizeMachineCode, caminhoDoQrDeInventario } from "@/lib/care/machineCode";

describe("parseMachineCode — formatos aceitos", () => {
  it("forma legada RDP-MAQ-002", () => {
    expect(parseMachineCode("RDP-MAQ-002")).toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("forma com hífen simples RDP-002", () => {
    expect(parseMachineCode("RDP-002")).toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("forma compacta da etiqueta física RDP002", () => {
    expect(parseMachineCode("RDP002")).toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("minúsculas e espaços nas pontas", () => {
    expect(parseMachineCode("  rdp-maq-002  ")).toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("URL do QR oficial", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/care/m/RDP128"))
      .toEqual({ unitCode: "RDP", seq: 128 });
  });
  it("URL com query e hash", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/care/m/RDP128?utm=x#top"))
      .toEqual({ unitCode: "RDP", seq: 128 });
  });
  it("URL com barra no fim", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/care/m/RDP128/"))
      .toEqual({ unitCode: "RDP", seq: 128 });
  });
  it("sequência de 4 dígitos (unidade grande)", () => {
    expect(parseMachineCode("RDP-MAQ-1234")).toEqual({ unitCode: "RDP", seq: 1234 });
    expect(parseMachineCode("RDP1234")).toEqual({ unitCode: "RDP", seq: 1234 });
  });
});

describe("parseMachineCode — entradas inválidas", () => {
  it("vazio, nulo e indefinido", () => {
    expect(parseMachineCode("")).toBeNull();
    expect(parseMachineCode(null)).toBeNull();
    expect(parseMachineCode(undefined)).toBeNull();
  });
  it("sequência zero não é máquina válida", () => {
    expect(parseMachineCode("RDP-MAQ-000")).toBeNull();
    expect(parseMachineCode("RDP000")).toBeNull();
  });
  it("texto solto", () => {
    expect(parseMachineCode("lixo!!")).toBeNull();
    expect(parseMachineCode("MAQUINA 12")).toBeNull();
  });
  it("URL que não é de máquina", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/care/equipamentos")).toBeNull();
  });
  it("código sem número", () => {
    expect(parseMachineCode("RDP")).toBeNull();
    expect(parseMachineCode("RDP-MAQ-")).toBeNull();
  });
  it("sequência com 5 dígitos não é aceita", () => {
    expect(parseMachineCode("RDP12345")).toBeNull();
  });
});

describe("canonicalMachineCode — ida e volta", () => {
  it("as três formas convergem para a mesma canônica", () => {
    expect(canonicalMachineCode("RDP002")).toBe("RDP-MAQ-002");
    expect(canonicalMachineCode("RDP-002")).toBe("RDP-MAQ-002");
    expect(canonicalMachineCode("RDP-MAQ-002")).toBe("RDP-MAQ-002");
    expect(canonicalMachineCode("https://m4gestaofitness.com.br/care/m/RDP002")).toBe("RDP-MAQ-002");
  });
  it("a forma canônica é reaceita pelo parser (ida e volta estável)", () => {
    for (const entrada of ["RDP1", "RDP-9", "ARI-MAQ-042", "TAI128", "RDP1234"]) {
      const canon = canonicalMachineCode(entrada)!;
      expect(canon).not.toBeNull();
      expect(canonicalMachineCode(canon)).toBe(canon);
    }
  });
  it("zeros à esquerda não criam máquinas diferentes", () => {
    expect(canonicalMachineCode("RDP-MAQ-002")).toBe(canonicalMachineCode("RDP-MAQ-2"));
  });
  it("entrada inválida devolve null", () => {
    expect(canonicalMachineCode("nada")).toBeNull();
  });
});

describe("normalizeMachineCode", () => {
  it("apenas trim + maiúsculas", () => {
    expect(normalizeMachineCode("  rdp-maq-002 ")).toBe("RDP-MAQ-002");
    expect(normalizeMachineCode("")).toBe("");
  });
});

describe("QR por URL — allowlist de domínio", () => {
  it("URL oficial é aceita (com/sem www, case-insensitive)", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/care/m/RDP002"))
      .toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("https://WWW.M4GestaoFitness.COM.BR/care/m/RDP002"))
      .toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("https://www.m4gestaofitness.com.br/care/m/RDP002"))
      .toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("http://localhost:8080/care/m/RDP002"))
      .toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("domínio da Lovable não vale mais como prova de presença", () => {
    // O M4 saiu da Lovable em 08/09/2026. Enquanto `.lovable.app` esteve na
    // allowlist, QUALQUER pessoa podia publicar um app num subdomínio de lá e
    // imprimir um QR que passava como prova de estar na frente da máquina.
    // As etiquetas físicas nunca dependeram disso — elas saem de `BASE_QR`,
    // que sempre foi o domínio oficial. Medido antes de remover.
    expect(parseMachineCode("https://m4gestaofitness.lovable.app/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://qualquer-coisa.lovable.app/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://lovable.app/care/m/RDP002")).toBeNull();
  });
  it("URL de outro domínio é rejeitada", () => {
    expect(parseMachineCode("https://dominio-qualquer.example/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://x.example/qualquer/coisa/care/m/RDP002")).toBeNull();
  });
  it("sufixo parecido não passa (evil.com)", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br.evil.com/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://evil-m4gestaofitness.com.br/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://lovable.app.evil.com/care/m/RDP002")).toBeNull();
  });
  it("o marcador '/care/m/' dentro da query não conta", () => {
    expect(parseMachineCode("https://m4gestaofitness.com.br/?next=/care/m/RDP002")).toBeNull();
    expect(parseMachineCode("https://site.com/?next=/care/m/RDP002")).toBeNull();
  });
  it("caminho relativo e código puro seguem aceitos", () => {
    expect(parseMachineCode("/care/m/RDP002")).toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("RDP002")).toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("RDP-002")).toEqual({ unitCode: "RDP", seq: 2 });
    expect(parseMachineCode("RDP-MAQ-002")).toEqual({ unitCode: "RDP", seq: 2 });
  });
  it("URL quebrada é rejeitada sem derrubar o parser", () => {
    expect(parseMachineCode("https://")).toBeNull();
    expect(parseMachineCode("//")).toBeNull();
  });
});

describe("QR novo do inventário (D-24)", () => {
  it("aceita o endereço da peça no domínio oficial ou só o caminho", () => {
    expect(caminhoDoQrDeInventario("https://m4gestaofitness.com.br/gavioes/riodaspedras/inventario/maquinas/30")).toBe("/gavioes/riodaspedras/inventario/maquinas/30");
    expect(caminhoDoQrDeInventario("/gavioes/riodaspedras/inventario/equipamentos/treino/cardio/150/")).toBe("/gavioes/riodaspedras/inventario/equipamentos/treino/cardio/150");
    expect(caminhoDoQrDeInventario("https://www.m4gestaofitness.com.br/m4/inventario/climatizacao/1?x=1")).toBe("/m4/inventario/climatizacao/1");
  });
  it("recusa outro domínio, endereço sem número e etiqueta antiga", () => {
    expect(caminhoDoQrDeInventario("https://golpe.com/gavioes/riodaspedras/inventario/maquinas/30")).toBeNull();
    expect(caminhoDoQrDeInventario("https://m4gestaofitness.com.br/gavioes/riodaspedras/inventario/maquinas")).toBeNull();
    expect(caminhoDoQrDeInventario("https://m4gestaofitness.com.br/care/m/RDP030")).toBeNull();
    expect(caminhoDoQrDeInventario("")).toBeNull();
  });
  it("aceita o QR curto da etiqueta /i/<código>/<nº> (opção B)", () => {
    expect(caminhoDoQrDeInventario("https://m4gestaofitness.com.br/i/8f977e/30")).toBe("/i/8F977E/30");
    expect(caminhoDoQrDeInventario("https://golpe.com/i/8F977E/30")).toBeNull();
    expect(caminhoDoQrDeInventario("https://m4gestaofitness.com.br/i/8F977/30")).toBeNull();
  });
});
