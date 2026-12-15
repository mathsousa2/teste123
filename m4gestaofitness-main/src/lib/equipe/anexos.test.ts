import { describe, expect, it } from "vitest";
import { erroDoAnexo, extensaoDoArquivo, LIMITE_ANEXO } from "./anexos";

describe("anexos do Equipe", () => {
  it("aceita imagem e PDF, recusa o resto", () => {
    expect(extensaoDoArquivo("image/jpeg")).toBe("jpg");
    expect(extensaoDoArquivo("application/pdf")).toBe("pdf");
    expect(extensaoDoArquivo("image/gif")).toBeNull();
    expect(erroDoAnexo("rg_cpf", { type: "application/pdf", size: 1000 })).toBeNull();
    expect(erroDoAnexo("rg_cpf", { type: "text/plain", size: 10 })).toMatch(/JPG/);
  });
  it("foto só imagem; limite de 5 MB", () => {
    expect(erroDoAnexo("foto", { type: "application/pdf", size: 10 })).toMatch(/imagem/);
    expect(erroDoAnexo("foto", { type: "image/png", size: LIMITE_ANEXO + 1 })).toMatch(/5 MB/);
    expect(erroDoAnexo("foto", { type: "image/png", size: LIMITE_ANEXO })).toBeNull();
  });
});
