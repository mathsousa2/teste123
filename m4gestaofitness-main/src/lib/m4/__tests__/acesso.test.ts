import { describe, expect, it } from "vitest";
import { COMO_CONCEDER } from "../acesso.functions";
import { MODULOS_COM_PAPEL } from "../pessoas";
import { CONCEDE_DIRETO } from "../conceder";

describe("COMO_CONCEDER — nenhum módulo pode ficar sem caminho", () => {
  it("todo módulo que concede direto tem uma função nomeada", () => {
    for (const m of MODULOS_COM_PAPEL) {
      if (!CONCEDE_DIRETO[m]) continue;
      expect(COMO_CONCEDER[m].fn.length).toBeGreaterThan(0);
      expect(COMO_CONCEDER[m].onde).toMatch(/\.ts$/);
    }
  });

  it("🔴 o mapa cobre exatamente os módulos com papel — nem mais, nem menos", () => {
    // Se um módulo entrar em MODULOS_COM_PAPEL e ninguém lembrar de dizer como
    // se concede nele, este teste cai antes de a tela oferecer um botão que
    // não faz nada.
    expect(Object.keys(COMO_CONCEDER).sort()).toEqual([...MODULOS_COM_PAPEL].sort());
  });

  it("Finance e Care reusam a função que já existia; só o Legal é nova", () => {
    // A decisão: não reimplementar o que os módulos já fazem. O Legal ganhou
    // função porque não tinha nenhuma — o crachá dele só nascia no aceite.
    expect(COMO_CONCEDER.finance.onde).toContain("lib/finance/");
    expect(COMO_CONCEDER.care.onde).toContain("lib/care/");
    expect(COMO_CONCEDER.legal.onde).toContain("lib/m4/");
  });
});
