import { describe, it, expect } from "vitest";
import { higienizarConversa, temNumero, instrucoesConversa } from "../ia/conversa";
import { ORION } from "../ia/identidade";

describe("conversa trivial do Orion", () => {
  it("mantém uma resposta curta e limpa", () => {
    expect(higienizarConversa("Tudo certo por aqui. O que você quer olhar hoje?")).toBe(
      "Tudo certo por aqui. O que você quer olhar hoje?",
    );
  });

  it("corta em duas frases", () => {
    const r = higienizarConversa("Por nada. Estou aqui. E aí, vamos ver o mês?");
    expect(r).toBe("Por nada. Estou aqui.");
  });

  it("tira markdown e emoji", () => {
    const r = higienizarConversa("**Por nada** 😄\n- sempre por aqui");
    expect(r).not.toMatch(/[*_`#>]/);
    expect(r).not.toMatch(/😄/);
  });

  it("TRAVA: qualquer cifrão ou número derruba para o texto padrão", () => {
    for (const bruto of [
      "Fechamos com R$ 459.366,17 no mês.",
      "A margem foi de 12%.",
      "Somos 3 unidades por aqui.",
      "$1000",
    ]) {
      const r = higienizarConversa(bruto);
      expect(r).toBe(ORION.conversaPadrao);
      expect(temNumero(r)).toBe(false);
    }
  });

  it("o texto padrão não tem número nem cifrão", () => {
    expect(temNumero(ORION.conversaPadrao)).toBe(false);
    expect(higienizarConversa("")).toBe(ORION.conversaPadrao);
  });

  it("as instruções proíbem número, emoji e opinião", () => {
    const i = instrucoesConversa(null);
    expect(i).toMatch(/Nunca cite número/);
    expect(i).toMatch(/sem emoji/);
    expect(i).toMatch(/Nunca opine sobre o negócio/);
    expect(i).toMatch(/duas frases/);
  });
});
