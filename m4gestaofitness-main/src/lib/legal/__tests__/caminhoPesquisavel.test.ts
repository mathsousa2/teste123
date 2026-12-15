import { describe, expect, it } from "vitest";
import { caminhoDocumento, caminhoPesquisavel } from "../upload";

describe("caminhoPesquisavel", () => {
  it("fica na pasta do contrato (a regra de acesso confere a 1ª pasta), numa subpasta própria", () => {
    const orig = caminhoDocumento("b7fe52fd-6aee-4278-a794-fd4aeadeb98b", 1, "Contrato Locação.pdf");
    const p = caminhoPesquisavel(orig);
    expect(p.split("/")[0]).toBe("b7fe52fd-6aee-4278-a794-fd4aeadeb98b");
    expect(p.split("/")[1]).toBe("pesquisavel");
    expect(p.endsWith(".pdf")).toBe(true);
    expect(p).not.toBe(orig);
  });
  it("imagem enviada (JPG) vira .pdf na cópia", () => {
    expect(caminhoPesquisavel("abc/2-foto.JPG")).toBe("abc/pesquisavel/2-foto.pdf");
  });
});
