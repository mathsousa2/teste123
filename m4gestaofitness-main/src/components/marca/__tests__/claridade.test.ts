import { describe, expect, it } from "vitest";
import { claridade } from "@/components/marca/LogoMarca";

const escuro = (c: string) => (claridade(c)?.lum ?? -1) < 0.45;

describe("claridade do fundo (escolhe a versão do logo na tela)", () => {
  it("lê os formatos que o navegador devolve", () => {
    expect(escuro("rgb(20, 18, 15)")).toBe(true); // fundo do Care, medido 23/11
    expect(escuro("rgb(255 255 255)")).toBe(false);
    expect(escuro("oklch(0.18 0.01 60)")).toBe(true);
    expect(escuro("oklch(97% 0.01 90)")).toBe(false);
    expect(escuro("lab(12 1 3)")).toBe(true);
    expect(escuro("color(srgb 0.95 0.94 0.92)")).toBe(false);
  });
  it("fundo transparente ou quase não conta (sobe para o pai)", () => {
    expect(claridade("rgba(0, 0, 0, 0)")).toBeNull();
    expect(claridade("rgba(255, 255, 255, 0.2)")).toBeNull();
    expect(claridade("oklch(0.2 0 0 / 0.1)")).toBeNull();
    expect(claridade("transparent")).toBeNull();
    expect(escuro("oklch(0.2 0 0 / 0.9)")).toBe(true);
  });
});
