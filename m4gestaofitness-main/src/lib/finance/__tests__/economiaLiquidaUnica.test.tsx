// UM NÚMERO SÓ, NOS TRÊS LUGARES.
//
// O defeito que este arquivo existe para não repetir: o card do simulador
// mostrava a economia BRUTA ("Economia total"), a tela de quitação e o PDF
// mostravam a LÍQUIDA, e a mesma simulação dizia dois números diferentes.
// Aqui card, tela e PDF são montados a partir do MESMO `resumoQuitacao` e têm
// de imprimir strings idênticas.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import { FaixaResultadoSim } from "@/components/finance/FaixaResultadoSim";
import { ResultadoQuitacao } from "@/components/finance/TelaQuitacao";
import { planoInvestidor } from "@/lib/finance/planoInvestidorTexto";
import {
  resumoQuitacao,
  fraseCapitalizacaoAntecipada,
  capitalizacaoAntecipada,
  type SimContrato,
} from "@/lib/finance/amortizacaoSim";
import { sim, q, baseSim } from "./fixtures/quitacao";

const BASE_YEAR = 2026;
const BASE_MONTH = 7; // agosto/2026, 0-indexed

// Dois títulos com antecipações DIFERENTES — é o caso que expôs o defeito do
// "22 meses antes" aplicado ao total.
const semComCap = sim({
  ...baseSim,
  capitalizacoes: [
    { id: "c", label: "FGI 2 Milhoes", valor: 300_000, year: 2029, month: 9 }, // out/2029
    { id: "d", label: "FGI 600K", valor: 60_000, year: 2029, month: 1 }, // fev/2029
  ],
});

const comComCap = sim({
  fimYear: 2028,
  fimMonth: 6,
  totalPago: 5_630_041.75,
  meses: Array.from({ length: 24 }, () => ({}) as never),
  quitacoes: [
    q("a", "CDC Life Fitness", 2027, 0, 4_100.5),
    q("b", "CDC X4", 2027, 8, 6_200.25),
    q("c", "FGI 2 Milhoes", 2028, 6, 55_000),
  ],
  capitalizacoes: [
    { id: "c", label: "FGI 2 Milhoes", valor: 300_000, year: 2027, month: 11 }, // dez/2027
    { id: "d", label: "FGI 600K", valor: 60_000, year: 2027, month: 11 },
  ],
});

const contratos = [
  { id: "c", label: "FGI 2 Milhoes", taxa_am: 0.015 },
  { id: "d", label: "FGI 600K", taxa_am: 0.015 },
] as unknown as SimContrato[];

const resumo = resumoQuitacao({
  base: semComCap,
  com: comComCap,
  aporteMensal: 80_000,
  contratos,
  parcelas: [],
  baseYear: BASE_YEAR,
  baseMonth: BASE_MONTH,
});

// O `renderToStaticMarkup` sai com espaço normal onde o Intl usa NBSP: os três
// lugares são comparados com o mesmo normalizador.
const semNbsp = (s: string) => s.replace(/\u00a0/g, " ");
const doc = (node: React.ReactElement) => load(semNbsp(renderToStaticMarkup(node)));
const texto = ($: ReturnType<typeof load>, id: string) =>
  semNbsp($(`[data-testid="${id}"]`).text().trim());

const $card = doc(
  <FaixaResultadoSim
    com={comComCap}
    sem={semComCap}
    resumo={resumo}
    baseYear={BASE_YEAR}
    baseMonth={BASE_MONTH}
  />,
);
const $tela = doc(<ResultadoQuitacao resumo={resumo} />);
const pdf = planoInvestidor(resumo);
const pdfLinha = (rotulo: string) =>
  semNbsp(pdf.volta.linhas.find((l) => l.rotulo === rotulo)?.valor ?? "");

const brl = (v: number) =>
  semNbsp(
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }),
  );

describe("o mesmo número no card, na tela de quitação e no PDF", () => {
  it("economia líquida é idêntica nos três", () => {
    const esperado = brl(resumo.economiaLiquida!);
    expect(texto($card, "sim-economia-liquida")).toContain(esperado);
    expect(semNbsp(texto($tela, "valor-economia-liquida"))).toBe(esperado);
    expect(pdfLinha("Economia líquida")).toBe(esperado);
  });

  it("capitalização não corrigida é idêntica nos três, e negativa", () => {
    const esperado = brl(resumo.capitalizacaoNaoCorrigida!);
    expect(resumo.capitalizacaoNaoCorrigida!).toBeLessThan(0);
    expect(texto($card, "sim-capitalizacao-nao-corrigida")).toContain(esperado);
    expect(semNbsp(texto($tela, "valor-capitalizacao"))).toBe(esperado);
    expect(pdfLinha("Capitalização não corrigida")).toBe(esperado);
  });

  it("o card mostra JUROS EVITADOS no bruto, com esse rótulo — não 'economia total'", () => {
    expect(texto($card, "sim-juros-evitados")).toContain("Juros evitados");
    expect(texto($card, "sim-juros-evitados")).toContain(brl(resumo.jurosEvitados));
    expect($card.html().toLowerCase()).not.toContain("economia total");
  });

  it("o card traz a nota que impede a leitura errada do sinal negativo", () => {
    expect(texto($card, "sim-nota-capitalizacao")).toBe(semNbsp(resumo.notaCapitalizacao!));
    expect(texto($card, "sim-nota-capitalizacao")).toContain("agosto de 2026");
  });
});

describe("a frase da capitalização antecipada não generaliza o maior prazo", () => {
  const frase = fraseCapitalizacaoAntecipada(capitalizacaoAntecipada(comComCap, semComCap))!;

  it("cita as duas antecipações, nunca só a maior", () => {
    expect(frase).toContain("14 e 22 meses antes");
    expect(frase).not.toMatch(/,\s*22 meses antes/);
  });

  it("continua dizendo que não é economia", () => {
    expect(frase).toContain("Não é economia");
  });
});
