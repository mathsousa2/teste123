import { describe, it, expect } from "vitest";
import { ehSaudacao, baseDeFalha } from "../ia/saudacao";
import { ajustarSugestoesPelaLeitura } from "../ia/proximosSim";

describe("fronteira de roteamento", () => {
  it("cortesia não é atalho de saudação — vai para a conversa", () => {
    for (const t of ["tudo bem?", "tudo bem com você?", "tudo certo", "beleza", "como vai"]) {
      expect(ehSaudacao(t)).toBe(false);
    }
  });

  it("abertura e pergunta de capacidade continuam no atalho", () => {
    for (const t of ["oi", "bom dia", "boa noite", "quem é você", "o que você faz", "ajuda"]) {
      expect(ehSaudacao(t)).toBe(true);
    }
  });
});

describe("falha de ferramenta", () => {
  it("parâmetro faltando vira pergunta, sem 'Não consegui'", () => {
    const r = baseDeFalha(
      { msg: "A participação de sócio é por unidade. Qual unidade você quer ver?", negado: false, faltaParametro: true },
      "sem acesso",
    );
    expect(r.pergunta).toBe(true);
    expect(r.texto).not.toMatch(/Não consegui/i);
    expect(r.texto).toBe("A participação de sócio é por unidade. Qual unidade você quer ver?");
  });

  it("erro comum continua com o prefixo de fracasso", () => {
    const r = baseDeFalha({ msg: "não há contratos ativos nessa unidade", negado: false, faltaParametro: false }, "sem acesso");
    expect(r.pergunta).toBe(false);
    expect(r.texto).toMatch(/^Não consegui responder/);
  });
});

describe("sugestão de prazo não repete a leitura", () => {
  it("empurra o horizonte quando a leitura já citou 18 meses", () => {
    const r = ajustarSugestoesPelaLeitura(
      ["e se eu tiver 18 meses em vez de 12?", "e se eu amortizar 270 mil por mês?"],
      "Em 18 meses, o esforço mensal cairia bastante.",
    );
    expect(r[0]).toContain("24 meses");
    expect(r[1]).toBe("e se eu amortizar 270 mil por mês?");
  });

  it("sem colisão, nada muda", () => {
    const s = ["e se eu tiver 18 meses em vez de 12?"];
    expect(ajustarSugestoesPelaLeitura(s, "O esforço concentra tudo no primeiro semestre.")).toEqual(s);
  });
});
