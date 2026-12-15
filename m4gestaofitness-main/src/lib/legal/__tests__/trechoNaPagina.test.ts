import { describe, expect, it } from "vitest";
import { localizarTrecho, normalizarParaBusca, type PalavraNaPagina } from "../trechoNaPagina";

const p = (...ts: string[]): PalavraNaPagina[] => ts.map((t, i) => ({ t, c: [i / 10, 0.5, 0.05, 0.01] }));

describe("localizarTrecho", () => {
  it("acha o trecho exato, mesmo com o OCR separando diferente da citação", () => {
    const pal = p("Cláusula", "3ª", "-", "Do", "1º", "ao", "3º", "mês:", "R$", "7.000,00", "mensais.");
    const r = localizarTrecho(pal, "Do 1º ao 3º mês: R$ 7.000,00");
    expect(r).toEqual({ indices: [3, 4, 5, 6, 7, 8, 9], inteiro: true });
  });

  it("ignora acento, caixa e pontuação", () => {
    expect(normalizarParaBusca("Locação, Nº 262!")).toBe("locacaon262");
    const r = localizarTrecho(p("LOCACAO", "DO", "IMOVEL", "COMERCIAL"), "locação do imóvel comercial");
    expect(r?.inteiro).toBe(true);
    expect(r?.indices).toEqual([0, 1, 2, 3]);
  });

  it("OCR errou no meio: localiza pelo começo e diz que não é o trecho inteiro", () => {
    const pal = p("O", "aluguel", "mensal", "será", "de", "R$", "12.0O0,00", "(doze", "mil", "reais)");
    const r = localizarTrecho(pal, "O aluguel mensal será de R$ 12.000,00 (doze mil reais)");
    expect(r?.inteiro).toBe(false);
    expect(r?.indices[0]).toBe(0);
  });

  it("trecho curto demais ou ausente não localiza (casaria em qualquer lugar)", () => {
    expect(localizarTrecho(p("dia", "15"), "dia 15")).toBeNull();
    expect(localizarTrecho(p("nada", "a", "ver", "aqui", "mesmo"), "texto que não está na página")).toBeNull();
    expect(localizarTrecho(null, "qualquer coisa longa")).toBeNull();
  });
});
