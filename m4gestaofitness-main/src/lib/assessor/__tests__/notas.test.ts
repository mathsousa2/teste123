import { describe, expect, it } from "vitest";
import { mensagemDaNota, passoParaLer, passosEmLinha, proximosPassos, tituloDaNota } from "../notas";

// O texto que o Drive exporta do documento do Gemini (formato do Google, não é contrato).
const PT = [
  "Reunião de gestão – 2026/10/08 10:00 GMT-03:00 – Anotações do Gemini",
  "Convidados: Gustavo Medeiros, Eric Souza",
  "",
  "Resumo",
  "Revisamos o orçamento das esteiras e o contrato de Taipas.",
  "",
  "Detalhes",
  "* Orçamento: o Eric vai cotar com dois fornecedores.",
  "",
  "Próximas etapas sugeridas",
  "* [Eric Souza] Orçamento: mandar o orçamento das esteiras até sexta.",
  "* [Leila Prado] Fornecedor: ligar para o fornecedor amanhã.",
  "",
  "Você deve revisar as anotações do Gemini para verificar se estão corretas.",
].join("\n");

const EN = [
  "\uFEFFTeam sync – 2026/10/08 10:00 GMT-03:00 – Notes by Gemini",
  "Summary",
  "We reviewed the budget.",
  "Decisions",
  "● Keep the supplier.",
  "Next steps",
  "[ ] [Eric Souza] Send the treadmill quote by Friday.",
  "[ ] [Leila Prado] Call the supplier tomorrow.",
  "Gemini can make mistakes, so double-check it.",
].join("\r\n");

describe("os próximos passos do documento do Gemini", () => {
  it("português: a seção certa, sem o marcador, até o rodapé", () => {
    expect(proximosPassos(PT)).toEqual([
      "[Eric Souza] Orçamento: mandar o orçamento das esteiras até sexta.",
      "[Leila Prado] Fornecedor: ligar para o fornecedor amanhã.",
    ]);
  });

  it("inglês: «Next steps», caixas de seleção, CRLF e BOM; para na seção seguinte ou no rodapé", () => {
    expect(proximosPassos(EN)).toEqual([
      "[Eric Souza] Send the treadmill quote by Friday.",
      "[Leila Prado] Call the supplier tomorrow.",
    ]);
    expect(proximosPassos("Próximos passos:\n- Fazer A\nDecisões\n- Ficou B")).toEqual(["Fazer A"]);
  });

  it("sem a seção, null — a mensagem leva o link e pede para colar, sem inventar passo", () => {
    expect(proximosPassos("Resumo\nNada de mais.")).toBeNull();
    expect(mensagemDaNota("Reunião X", null, "https://docs/x")).toBe(
      "As anotações do Gemini da *Reunião X* estão prontas: https://docs/x\n" +
        "Não encontrei a parte de próximos passos. Se quiser, cole aqui o que ficou combinado e eu separo por pessoa.",
    );
    expect(passosEmLinha(null)).toBe("veja as anotações no Google Docs");
  });

  it("o nome da reunião sai do nome do documento", () => {
    expect(tituloDaNota("Reunião de gestão – 2026/10/08 10:00 GMT-03:00 – Anotações do Gemini")).toBe("Reunião de gestão");
    expect(tituloDaNota("Team sync - 2026/10/08 - Notes by Gemini")).toBe("Team sync");
    expect(tituloDaNota("")).toBe("Reunião");
  });

  it("no template, uma linha só e no máximo ~700 caracteres", () => {
    const muitos = Array.from({ length: 15 }, (_, i) => `passo ${i + 1} ${"x".repeat(60)}`);
    const linha = passosEmLinha(muitos);
    expect(linha.includes("\n")).toBe(false);
    expect(linha.length).toBe(700);
    expect(linha.endsWith("…")).toBe(true);
  });
});

describe("os passos do Gemini como o dono lê", () => {
  it("o dono vira «você», os outros pelo primeiro nome; sem colchetes, fica como veio", () => {
    expect(passoParaLer("[Gustavo Medeiros] Revisar o contrato.", "Gustavo Medeiros")).toEqual({ texto: "você — Revisar o contrato.", dele: true });
    expect(passoParaLer("[Eric Souza] Mandar o orçamento.", "Gustavo Medeiros")).toEqual({ texto: "Eric — Mandar o orçamento.", dele: false });
    expect(passoParaLer("Mandar o orçamento.", "Gustavo Medeiros")).toEqual({ texto: "Mandar o orçamento.", dele: null });
  });

  it("a pergunta acompanha de quem são os passos", () => {
    expect(mensagemDaNota("Reunião X", ["[Gustavo Medeiros] a"], "l", "Gustavo Medeiros")).toContain("Quer que eu anote os seus?");
    expect(mensagemDaNota("Reunião X", ["[Eric Souza] a"], "l", "Gustavo Medeiros")).toContain("Quer que eu avise os outros?");
    expect(mensagemDaNota("Team sync", ["a"], "l", "Gustavo Medeiros")).toContain("A reunião *Team sync* terminou.");
  });
});
