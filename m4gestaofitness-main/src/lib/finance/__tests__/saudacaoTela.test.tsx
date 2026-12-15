// Trava a separação que já quebrou uma vez:
//   • SAUDAÇÃO DA TELA VAZIA = por horário + primeiro nome.
//   • TEXTO DE IDENTIDADE (ORION.saudacao/tagline) = resposta ao "olá".
// Uma nunca pode virar a outra.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import { TelaVazia } from "@/components/finance/FinanceAssistant";
import { ORION } from "@/lib/finance/ia/identidade";
import { saudacaoEmDuasLinhas, periodoDoDia, saudacaoDoPeriodo } from "@/lib/finance/ia/abertura";

const em = (h: number) => new Date(2026, 7, 17, h, 0, 0);

describe("saudação da tela vazia", () => {
  it("as quatro variantes por período, incluindo madrugada", () => {
    expect(saudacaoDoPeriodo(periodoDoDia(em(2)))).toBe("Ainda de pé");
    expect(saudacaoDoPeriodo(periodoDoDia(em(9)))).toBe("Bom dia");
    expect(saudacaoDoPeriodo(periodoDoDia(em(15)))).toBe("Boa tarde");
    expect(saudacaoDoPeriodo(periodoDoDia(em(21)))).toBe("Boa noite");
  });

  it("usa só o primeiro nome", () => {
    expect(saudacaoEmDuasLinhas("Gustavo Medeiros Moreira", em(9))).toEqual({
      saudacao: "Bom dia",
      nome: "Gustavo",
    });
    expect(saudacaoEmDuasLinhas(null, em(2))).toEqual({ saudacao: "Ainda de pé", nome: "" });
  });

  it("a tela vazia mostra o cumprimento com o nome, em duas linhas", () => {
    const $ = load(
      renderToStaticMarkup(
        <TelaVazia saudacao={saudacaoEmDuasLinhas("Gustavo Medeiros", em(9))} />,
      ),
    );
    const bloco = $('[data-testid="orion-saudacao"]');
    expect(bloco.children().eq(0).text().trim()).toBe("Bom dia,");
    expect(bloco.children().eq(1).text().trim()).toBe("Gustavo");
  });

  it("a tela vazia NÃO imprime o texto de identidade", () => {
    const html = renderToStaticMarkup(
      <TelaVazia saudacao={saudacaoEmDuasLinhas("Gustavo", em(2))} />,
    );
    expect(html).not.toContain(ORION.tagline);
    expect(html).not.toContain(ORION.saudacao);
    expect(html).toContain("Ainda de pé");
  });

  it("a tela vazia é centralizada verticalmente, não grudada no topo", () => {
    const $ = load(
      renderToStaticMarkup(
        <TelaVazia saudacao={saudacaoEmDuasLinhas("Gustavo Medeiros", em(9))} />,
      ),
    );
    const tela = $('[data-testid="orion-tela-vazia"]');
    expect(tela.hasClass("justify-center")).toBe(true);
    expect(tela.hasClass("justify-start")).toBe(false);
    expect(tela.hasClass("pt-12")).toBe(false);
  });
});

describe("resposta ao cumprimento", () => {
  const resposta = `${ORION.saudacao} ${ORION.tagline}`;

  it("é o texto de identidade, e ele diz que também calcula", () => {
    expect(resposta).toBe(
      "Olá, eu sou a Mensa. Eu leio os números que estão no M4 Contas, faço as contas que você pedir em cima deles e mostro de onde cada resultado veio. Não opino e não invento.",
    );
  });

  it("não é a saudação por horário", () => {
    for (const p of ["Bom dia", "Boa tarde", "Boa noite", "Ainda de pé"]) {
      expect(resposta).not.toContain(p);
    }
  });
});
