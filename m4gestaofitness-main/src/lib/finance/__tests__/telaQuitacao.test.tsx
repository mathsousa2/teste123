// Cobertura de UI: cada número tem que estar NA LINHA CERTA.
// Nada de `toContain` contra o documento inteiro — trocar a barra "Sem aporte"
// pela "Com aporte", ou inverter parcela e acumulado na escada, tem que
// quebrar o teste. Aqui se lê por `data-testid`, não por string solta.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import {
  TelaQuitacao,
  ResultadoQuitacao,
  CartaoPremissa,
  PremissaPasso2,
} from "@/components/finance/TelaQuitacao";
import { resumoQuitacao, type ResumoQuitacao } from "@/lib/finance/amortizacaoSim";
import { sim, q, baseSim as base, comSim as com } from "./fixtures/quitacao";

const resumo: ResumoQuitacao = resumoQuitacao({ base, com, aporteMensal: 80_000 });

const doc = (node: React.ReactElement) => load(renderToStaticMarkup(node).replace(/\u00a0/g, " "));
const texto = ($: ReturnType<typeof load>, id: string) => $(`[data-testid="${id}"]`).text().trim();

describe("cada valor no seu rótulo", () => {
  const $ = doc(<ResultadoQuitacao resumo={resumo} />);

  it("o mês grande é o da quitação com aporte", () => {
    expect(texto($, "quitacao-mes")).toBe("Julho de 2028");
  });

  it("as barras não trocam de lado", () => {
    expect(texto($, "rotulo-sem-aporte")).toBe("Sem aporte");
    expect(texto($, "valor-sem-aporte")).toBe("R$ 6.303.989,55");
    expect(texto($, "rotulo-com-aporte")).toBe("Com aporte");
    expect(texto($, "valor-com-aporte")).toBe("R$ 5.630.041,75");
  });

  it("cada linha de número carrega o seu próprio valor", () => {
    expect(texto($, "rotulo-juros-evitados")).toBe("Juros evitados");
    expect(texto($, "valor-juros-evitados")).toBe("R$ 673.947,80");
    expect(texto($, "rotulo-aporte-total")).toBe("Aporte total no período");
    expect(texto($, "valor-aporte-total")).toBe("R$ 1.920.000,00");
    expect(texto($, "rotulo-retorno")).toBe("Retorno sobre o aporte no período");
    expect(texto($, "valor-retorno")).toBe("35,1%");
    expect(texto($, "rotulo-quitacao-sem-aporte")).toBe("Quitação sem aporte");
    expect(texto($, "valor-quitacao-sem-aporte")).toBe("Maio de 2030");
  });

  it("o rótulo do retorno não sugere taxa anual", () => {
    expect(texto($, "rotulo-retorno")).not.toContain("ao ano");
  });

  it("a linha de contexto diz meses, contratos e aporte", () => {
    expect(texto($, "quitacao-contexto")).toBe(
      "22 meses antes do cronograma, com 3 contratos abertos e aporte de R$ 80.000 por mês além das parcelas.",
    );
  });

  it("a escada não inverte parcela e acumulado", () => {
    const linhas = $('[data-testid="quitacao-degrau"]')
      .toArray()
      .map((el) => {
        const $l = $(el);
        return [
          $l.find('[data-testid="degrau-mes"]').text().trim(),
          $l.find('[data-testid="degrau-label"]').text().trim(),
          $l.find('[data-testid="degrau-parcela"]').text().trim(),
          $l.find('[data-testid="degrau-acumulado"]').text().trim(),
        ];
      });
    expect(linhas).toEqual([
      ["Janeiro de 2027", "CDC Life Fitness", "R$ 4.100,50", "R$ 4.100,50"],
      ["Setembro de 2027", "CDC X4", "R$ 6.200,25", "R$ 10.300,75"],
      ["Julho de 2028", "FGI 2 Milhoestudo quitado", "R$ 55.000,00", "R$ 65.300,75"],
    ]);
  });

  it("as duas ressalvas estão ao pé", () => {
    const html = $.html();
    expect(html).toContain("taxa registrada");
    expect(html).toContain("BNDES");
  });

  it("sem título retido, nenhuma linha de capitalização é renderizada", () => {
    expect($('[data-testid="linha-capitalizacao"]')).toHaveLength(0);
    expect($('[data-testid="linha-economia-liquida"]')).toHaveLength(0);
    expect($('[data-testid="quitacao-nota-capitalizacao"]')).toHaveLength(0);
  });
});

describe("singular", () => {
  const umMes = resumoQuitacao({
    base: sim({ fimYear: 2028, fimMonth: 7, totalPago: 100 }),
    com: sim({
      fimYear: 2028,
      fimMonth: 6,
      totalPago: 90,
      meses: [{} as never],
      quitacoes: [q("a", "Contrato Único", 2028, 6, 500)],
    }),
    aporteMensal: 1_000,
  });

  it("um mês e um contrato não viram plural", () => {
    const $ = doc(<ResultadoQuitacao resumo={umMes} />);
    expect(texto($, "quitacao-contexto")).toBe(
      "1 mês antes do cronograma, com 1 contrato aberto e aporte de R$ 1.000 por mês além das parcelas.",
    );
  });
});

describe("capitalização na tela", () => {
  const comCap: ResumoQuitacao = {
    ...resumo,
    capitalizacaoNaoCorrigida: -23_138.76,
    economiaLiquida: 650_809.04,
    vantagemVPNoMesBase: 25_488.02,
    notaCapitalizacao: "Nominalmente você abre mão de R$ 23.138,76 de correção.",
  };
  const $ = doc(<ResultadoQuitacao resumo={comCap} />);

  it("a perda nominal e a economia líquida ficam cada uma na sua linha", () => {
    expect(texto($, "rotulo-capitalizacao")).toBe("Capitalização não corrigida");
    expect(texto($, "valor-capitalizacao")).toBe("-R$ 23.138,76");
    expect(texto($, "rotulo-economia-liquida")).toBe("Economia líquida");
    expect(texto($, "valor-economia-liquida")).toBe("R$ 650.809,04");
  });

  it("a nota que explica o sinal negativo aparece na tela", () => {
    expect(texto($, "quitacao-nota-capitalizacao")).toContain("Nominalmente");
  });
});

describe("cartão de premissa", () => {
  it("passo 1 pergunta o aporte e não mostra resultado", () => {
    const $ = doc(<CartaoPremissa onRodar={() => {}} />);
    expect(texto($, "quitacao-premissa")).toContain("Passo 1 de 2");
    expect($('input[aria-label="Aporte mensal"]')).toHaveLength(1);
  });

  it("passo 2 confirma o valor digitado e oferece Simular", () => {
    const $ = doc(<PremissaPasso2 reais={80_000} onVoltar={() => {}} onRodar={() => {}} />);
    const t = texto($, "quitacao-premissa-passo2");
    expect(t).toContain("R$ 80.000");
    expect(t).toContain("Simular");
    expect(t).toContain("Voltar");
  });

  it("passo 2 avisa enquanto roda", () => {
    const $ = doc(<PremissaPasso2 reais={80_000} rodando onVoltar={() => {}} onRodar={() => {}} />);
    expect(texto($, "quitacao-premissa-passo2")).toContain("Simulando");
  });
});

describe("sem premissa não há resultado", () => {
  const $ = doc(<TelaQuitacao resumo={null} onRodar={() => {}} />);

  it("nenhum bloco de resultado é renderizado", () => {
    expect($('[data-testid="quitacao-resultado"]')).toHaveLength(0);
    expect($('[data-testid="quitacao-escada"]')).toHaveLength(0);
    expect($('[data-testid="quitacao-premissa"]')).toHaveLength(1);
  });

  it("nenhum valor em reais aparece além do campo vazio", () => {
    const semPlaceholder = $.html().replace(/placeholder="[^"]*"/g, "");
    expect(semPlaceholder).not.toMatch(/R\$\s?\d/);
  });
});
