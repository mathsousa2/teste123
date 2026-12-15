import { describe, it, expect } from "vitest";
import { nomeArquivoProposta } from "@/lib/tools/btsExport";

const data = new Date(2026, 9, 3);

describe("nome do arquivo do PDF da proposta", () => {
  it("projeto: nome do projeto e da opção", () => {
    expect(nomeArquivoProposta({ projeto: "Vila das Mercês", opcao: "Opção A", data })).toBe(
      "Proposta BTS - Vila das Mercês · Opção A - 03-10-2026",
    );
  });
  it("avulso com nome: o nome", () => {
    expect(nomeArquivoProposta({ nome: "BTS Anhanguera", endereco: "Rua X, 10", data })).toBe(
      "Proposta BTS - BTS Anhanguera - 03-10-2026",
    );
  });
  it("sem nome: o endereço, sem caracteres proibidos em nome de arquivo", () => {
    expect(nomeArquivoProposta({ nome: "  ", endereco: "Av. Ibitirama, 1/20 — Vila Prudente", data })).toBe(
      "Proposta BTS - Av. Ibitirama, 1-20 — Vila Prudente - 03-10-2026",
    );
  });
  it("sem nome nem endereço: só a data", () => {
    expect(nomeArquivoProposta({ data })).toBe("Proposta BTS - 03-10-2026");
  });
});
