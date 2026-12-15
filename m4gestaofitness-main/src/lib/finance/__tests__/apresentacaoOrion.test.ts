import { describe, it, expect } from "vitest";
import { partesDeTexto, semMarcacao } from "../ia/textoRico";
import { brlChat, LIMIAR_SEM_CENTAVOS } from "../ia/valorChat";
import { TEXTO_CRITERIOS, CRITERIOS_TEXTO, CRITERIO_PADRAO_SISTEMA, TENDENCIA_CONVERGENCIA } from "../criteriosTexto";

const renderizado = (t: string) => partesDeTexto(t).map((p) => p.texto).join("");

describe("nenhuma marcação crua na tela", () => {
  it("negrito vira negrito e o asterisco some", () => {
    const p = partesDeTexto("**Quitar mais rápido** — ataca as parcelas distantes.");
    expect(p[0]).toEqual({ texto: "Quitar mais rápido", negrito: true });
    expect(renderizado("**Quitar mais rápido** — ataca")).not.toMatch(/\*/);
  });

  it("marcação solta (itálico, título, crase, citação) é removida", () => {
    for (const bruto of ["*quase*", "## Título", "`código`", "> citação", "***", "**"]) {
      expect(renderizado(bruto)).not.toMatch(/[*`#>]/);
    }
  });

  it("o texto fixo dos critérios não chega com asterisco à tela", () => {
    expect(TEXTO_CRITERIOS).toMatch(/\*\*/); // tem marcação na origem
    expect(renderizado(TEXTO_CRITERIOS)).not.toMatch(/\*/); // e nenhuma na tela
    expect(semMarcacao(TEXTO_CRITERIOS)).not.toMatch(/\*/);
  });
});

describe("dinheiro na apresentação do chat", () => {
  it("a partir de R$ 100.000 o centavo sai", () => {
    expect(brlChat(662_114.37)).not.toMatch(/,\d/);
    expect(brlChat(2_843_070.55)).not.toMatch(/,\d/);
    expect(brlChat(LIMIAR_SEM_CENTAVOS)).not.toMatch(/,\d/);
  });

  it("abaixo do limiar o centavo fica", () => {
    expect(brlChat(99_999.99)).toMatch(/,99$/);
    expect(brlChat(1_234.5)).toMatch(/,50$/);
    expect(brlChat(0.37)).toMatch(/,37$/);
  });

  it("vale para negativo pelo módulo", () => {
    expect(brlChat(-250_000.44)).not.toMatch(/,\d/);
    expect(brlChat(-12.34)).toMatch(/,34$/);
  });

  it("não vaza para conferência/saldo: o formatador é próprio do chat", async () => {
    const { brl } = await import("../email/shell");
    expect(brl(662_114.37)).toMatch(/,37$/);
  });
});

describe("explicarCriterios — conclusão no topo", () => {
  it("o destaque é verdadeiro por construção, não um empate afirmado", () => {
    expect(CRITERIO_PADRAO_SISTEMA.nome).toBe("Quitar mais rápido");
    expect(CRITERIO_PADRAO_SISTEMA.regra).toMatch(/menor prazo/i);
    expect(CRITERIO_PADRAO_SISTEMA.regra).not.toMatch(/empatam|os quatro/i);
  });

  it("a convergência é dita como tendência, nunca como fato apurado", () => {
    expect(TENDENCIA_CONVERGENCIA).toMatch(/tendem a convergir/);
    expect(TENDENCIA_CONVERGENCIA).toMatch(/não conferida/);
  });

  it("os quatro critérios têm nome e o que perseguem, uma linha cada", () => {
    expect(CRITERIOS_TEXTO).toHaveLength(4);
    for (const c of CRITERIOS_TEXTO) {
      expect(c.nome.length).toBeGreaterThan(3);
      expect(c.persegue).not.toMatch(/\n/);
      expect(c.persegue.length).toBeLessThan(60);
    }
  });
});
