import { describe, expect, it } from "vitest";
import { THEO } from "../identidade";
import { TEXTOS } from "../nucleo";
import { ORION } from "@/lib/finance/ia/identidade";

describe("o Matheus IV", () => {
  it("o caminho que o WhatsApp cita termina no rótulo que a Conta mostra", () => {
    expect(THEO.caminhoNaTela.endsWith(THEO.rotuloConta)).toBe(true);
    expect(TEXTOS.semGoogle).toContain(THEO.caminhoNaTela);
    expect(TEXTOS.googleDesconectado).toContain(THEO.caminhoNaTela);
  });

  it("não se confunde com a Mensa, a IA do M4 Contas", () => {
    expect(THEO.nome).not.toBe(ORION.nome);
    expect(THEO.apresentacao).toContain(THEO.nome);
  });

  it("as grafias cobrem como o nome chega escrito ou transcrito; fala-se «Matheus Quarto»", () => {
    expect(THEO.grafias).toEqual(expect.arrayContaining(["Matheus IV", "Matheus Quarto", "Mateus IV", "Matheus"]));
    expect(THEO.pronuncia).toBe("Matheus Quarto");
  });
});
