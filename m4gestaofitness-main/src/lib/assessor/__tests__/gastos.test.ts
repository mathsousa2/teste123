// As ferramentas dos gastos, a planilha (com o gráfico nativo) e a imagem do gráfico.
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { gastosParaApp } from "../canal-app";
import type { Despesa, EntradaDespesa } from "../despesas";
import { nomeArquivoRelatorio, porSemana, resumoDoMes, textoRelatorioGastos } from "../despesas";
import { executarFerramentaGastos, type PortasGastos } from "../ferramentas-gastos";
import { geradoEmTexto, graficoGastosPng, logoPlanilhaPng } from "../grafico-gastos.server";
import { ABA_LANCAMENTOS, ABA_RESUMO, planilhaGastos } from "../relatorio-gastos";

const HOJE = "2026-12-06";

function carteira(inicial: Despesa[] = []) {
  const lista = [...inicial];
  let n = lista.length;
  const portas: PortasGastos = {
    async anotar(e: EntradaDespesa) {
      const d: Despesa = { id: `g${++n}`, telefone: "5511", criadaEm: `2026-12-06T12:00:0${n}Z`, ...e };
      lista.push(d);
      return d;
    },
    async anotarParcelas(es: EntradaDespesa[]) {
      return es.map((e) => {
        const d: Despesa = { id: `g${++n}`, telefone: "5511", criadaEm: `2026-12-06T12:00:${String(n).padStart(2, "0")}Z`, ...e };
        lista.push(d);
        return d;
      });
    },
    grupo: async (g) => lista.filter((d) => d.parcela?.grupo === g).sort((a, b) => a.parcela!.num - b.parcela!.num),
    listar: async (de, ate) => lista.filter((d) => d.data >= de && d.data <= ate).sort((a, b) => b.data.localeCompare(a.data)),
    ultimo: async () => [...lista].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0] ?? null,
    buscar: async (id) => lista.find((d) => d.id === id) ?? null,
    atualizar: async (id, campos) => {
      Object.assign(lista.find((d) => d.id === id)!, campos);
    },
    apagar: async (id) => {
      lista.splice(lista.findIndex((d) => d.id === id), 1);
    },
  };
  return { portas, lista };
}

const anotar = (portas: PortasGastos, frase: string, extra: Record<string, unknown> = {}) =>
  executarFerramentaGastos("anotar_gasto", { frase, valor: null, descricao: null, categoria: null, data: null, forma: null, ...extra }, portas, HOJE);

describe("ferramentas de gastos", () => {
  it("anota pela frase e devolve a confirmação exata", async () => {
    const { portas, lista } = carteira();
    const r = await anotar(portas, "gastei 20 em sorvete");
    expect(r?.confirmacao).toBe("Anotei: R$ 20,00 · sorvete · Alimentação · hoje");
    expect(lista[0]).toMatchObject({ valorCentavos: 2000, frase: "gastei 20 em sorvete" });
  });

  it("o campo do modelo só vale quando é válido; sem valor, pede para perguntar", async () => {
    const { portas, lista } = carteira();
    await anotar(portas, "comprei uma camiseta", { valor: 79.9, data: "2027-01-01" });
    expect(lista[0]).toMatchObject({ valorCentavos: 7990, data: HOJE, categoria: "Compras" });
    const sem = await anotar(portas, "comprei um sorvete");
    expect(sem?.erro).toBe(true);
    expect(sem?.conteudo).toMatch(/quanto foi/);
  });

  it("«o sorvete foi 18»: corrige o último e diz o que era", async () => {
    const { portas, lista } = carteira();
    await anotar(portas, "gastei 20 em sorvete");
    const r = await executarFerramentaGastos("corrigir_gasto", { id: "ultimo", valor: 18, descricao: null, categoria: null, data: null, forma: null }, portas, HOJE);
    expect(r?.confirmacao).toBe("Corrigido: R$ 18,00 · sorvete · Alimentação · hoje (era R$ 20,00)");
    expect(lista[0].valorCentavos).toBe(1800);
  });

  it("«apaga o último gasto» tira o último anotado", async () => {
    const { portas, lista } = carteira();
    await anotar(portas, "uber 32,50");
    await anotar(portas, "almoço 45 no cartão");
    const r = await executarFerramentaGastos("apagar_gasto", { id: "ultimo" }, portas, HOJE);
    expect(r?.confirmacao).toBe("Tirei da conta: R$ 45,00 · almoço · hoje");
    expect(lista.map((d) => d.descricao)).toEqual(["uber"]);
  });

  it("gasto de outra pessoa não existe (buscar devolve null)", async () => {
    const { portas } = carteira();
    const r = await executarFerramentaGastos("apagar_gasto", { id: "de-outro" }, portas, HOJE);
    expect(r?.erro).toBe(true);
  });

  it("resumo do mês e de uma categoria", async () => {
    const { portas } = carteira();
    await anotar(portas, "gastei 20 em sorvete");
    await anotar(portas, "paguei R$ 150 de luz");
    await anotar(portas, "almoço 30");
    const mes = await executarFerramentaGastos("resumo_gastos", { mes: null, categoria: null }, portas, HOJE);
    expect(mes?.conteudo).toBe("Gastos este mês: *R$ 200,00* em 3 lançamentos.\n• Casa: R$ 150,00 (75%)\n• Alimentação: R$ 50,00 (25%)");
    const alim = await executarFerramentaGastos("resumo_gastos", { mes: null, categoria: "alimentacao" }, portas, HOJE);
    expect(alim?.conteudo).toBe("Alimentação este mês: *R$ 50,00* em 2 gastos (25% do total de R$ 200,00).");
  });

  it("relatório: sem gasto não pede envio; com gasto, devolve o mês", async () => {
    const { portas } = carteira();
    expect((await executarFerramentaGastos("enviar_relatorio_gastos", { mes: "2026-11" }, portas, HOJE))?.relatorio).toBeUndefined();
    await anotar(portas, "uber 30");
    expect((await executarFerramentaGastos("enviar_relatorio_gastos", { mes: null }, portas, HOJE))?.relatorio).toBe("2026-12");
  });

  it("não é ferramenta de gastos → null; sem portas → erro", async () => {
    expect(await executarFerramentaGastos("listar_pendencias", {}, undefined, HOJE)).toBeNull();
    expect((await executarFerramentaGastos("listar_gastos", { mes: null, categoria: null }, undefined, HOJE))?.erro).toBe(true);
  });
});

const NOV: Despesa[] = [
  { id: "1", telefone: "x", criadaEm: "", valorCentavos: 2000, descricao: "sorvete", categoria: "Alimentação", data: "2026-11-02", forma: null },
  { id: "2", telefone: "x", criadaEm: "", valorCentavos: 15000, descricao: "luz", categoria: "Casa", data: "2026-11-10", forma: "pix" },
  { id: "3", telefone: "x", criadaEm: "", valorCentavos: 3250, descricao: "uber", categoria: "Transporte", data: "2026-11-11", forma: null },
  { id: "4", telefone: "x", criadaEm: "", valorCentavos: 9999, descricao: "cinema", categoria: "Lazer", data: "2026-12-01", forma: null },
];

const OUT = resumoDoMes(
  [
    { valorCentavos: 10000, categoria: "Casa", data: "2026-10-10", descricao: "luz" },
    { valorCentavos: 5000, categoria: "Transporte", data: "2026-10-12", descricao: "uber" },
  ],
  "2026-10",
);
const GERADO = new Date("2026-12-01T11:00:00Z"); // 8h em São Paulo

describe("a planilha do relatório", () => {
  it("abre no Resumo: faixa com logo e nome, tabela com × mês anterior, total em verde e o gráfico nativo nas cores das categorias", async () => {
    const bytes = await planilhaGastos({ despesas: NOV, mes: "2026-11", nome: "Ana Souza", anterior: OUT, geradoEm: GERADO, logo: logoPlanilhaPng() });
    const zip = await JSZip.loadAsync(bytes);
    const wb = await zip.file("xl/workbook.xml")!.async("string");
    expect(wb.indexOf(`name="${ABA_RESUMO}"`)).toBeLessThan(wb.indexOf(`name="${ABA_LANCAMENTOS}"`));
    expect(wb).toContain('activeTab="0"');
    const strings = (await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "";
    const resumo = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const tudo = strings + resumo;
    expect(tudo).toContain("RELATÓRIO DE DESPESAS");
    expect(tudo).toContain("Ana Souza · Novembro de 2026");
    expect(tudo).toContain("Gerado em 01/12/2026 08:00 · 3 lançamentos · valores em reais");
    expect(tudo).toContain("× out");
    expect(tudo).toContain("+50%"); // Casa: 150 contra 100
    expect(tudo).toContain("−35%"); // Transporte: 32,50 contra 50
    expect(tudo).toContain("—"); // Alimentação: não houve em outubro
    expect(resumo).toContain("SUMIFS(&apos;Lançamentos&apos;!$E:$E,&apos;Lançamentos&apos;!$C:$C,&quot;Casa&quot;)");
    // o logo (exceljs) e o gráfico no MESMO desenho da aba
    const rels = await zip.file("xl/worksheets/_rels/sheet1.xml.rels")!.async("string");
    const desenho = /Target="\.\.\/drawings\/([^"]+)"/.exec(rels)![1];
    const xmlDesenho = await zip.file(`xl/drawings/${desenho}`)!.async("string");
    expect(xmlDesenho).toContain("<xdr:pic>");
    expect(xmlDesenho).toContain('r:id="rIdGraficoGastos"');
    expect(resumo.match(/<drawing /g)).toHaveLength(1);
    const grafico = await zip.file("xl/charts/chartGastos.xml")!.async("string");
    expect(grafico).toContain('<c:barDir val="bar"/>');
    expect(grafico).toContain("Gastos por categoria · Novembro de 2026");
    expect(grafico).toContain("'Resumo'!$A$5:$A$7");
    expect(grafico).toContain('<c:dPt><c:idx val="0"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="7FA3A8"/>'); // Casa, a maior
    const lanc = await zip.file("xl/worksheets/sheet2.xml")!.async("string");
    expect(lanc).toContain("SUM(E5:E7)"); // 3 gastos de novembro; o cinema de dezembro fica fora
    expect(await zip.file("[Content_Types].xml")!.async("string")).toContain("drawingml.chart+xml");
  });

  it("o nome do arquivo leva o primeiro nome, o mês e o ano", () => {
    expect(nomeArquivoRelatorio("2026-11", "xlsx", "Gustavo Medeiros")).toBe("despesas-gustavo-novembro-2026.xlsx");
    expect(nomeArquivoRelatorio("2026-03", "xlsx", "Ângela")).toBe("despesas-angela-marco-2026.xlsx");
  });
});

describe("a imagem do relatório", () => {
  it("é um PNG de 1080 de largura, mais alto quanto mais categorias", () => {
    const dados = { resumo: resumoDoMes(NOV, "2026-11"), anterior: OUT, semanas: porSemana(NOV, "2026-11"), nome: "Ana Souza", geradoEm: GERADO };
    const png = graficoGastosPng(dados);
    expect([...png.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const dv = new DataView(png.buffer, png.byteOffset);
    expect(dv.getUint32(16)).toBe(1080);
    const vazio = graficoGastosPng({ ...dados, resumo: resumoDoMes([], "2026-10"), anterior: null, semanas: porSemana([], "2026-10") });
    expect(dv.getUint32(20)).toBeGreaterThan(new DataView(vazio.buffer, vazio.byteOffset).getUint32(20));
  });

  it("semanas por dia do mês, a última até o fim; «gerado em» no relógio de São Paulo", () => {
    expect(porSemana(NOV, "2026-11")).toEqual([
      { rotulo: "1–7", totalCentavos: 2000 },
      { rotulo: "8–14", totalCentavos: 18250 },
      { rotulo: "15–21", totalCentavos: 0 },
      { rotulo: "22–30", totalCentavos: 0 },
    ]);
    expect(geradoEmTexto(GERADO)).toBe("01/12/2026 às 8h");
  });
});

describe("a mensagem do dia 1", () => {
  it("«Bom dia, <primeiro nome>!», o total, a comparação e as duas maiores categorias", () => {
    const r = resumoDoMes(NOV, "2026-11");
    expect(textoRelatorioGastos("Ana Souza", r, OUT, true)).toBe(
      "Bom dia, Ana! Seu relatório de *novembro* está pronto.\n\nTotal: *R$ 202,50* em 3 lançamentos, 35% a mais que outubro.\nCasa foi o maior gasto (R$ 150,00, 74%), seguida de Transporte (R$ 32,50).\n\nO gráfico e a planilha vão aqui embaixo.",
    );
    expect(textoRelatorioGastos("Ana", r, null, false)).toMatch(/em 3 lançamentos\.\n.*\n\nResponda \*relatório\* que eu mando o gráfico e a planilha\.$/);
  });
});

describe("os gastos no app", () => {
  it("o cartão do mês: total, categorias e os mais recentes sem o telefone", () => {
    const doMes = NOV.filter((d) => d.data.startsWith("2026-11")).reverse();
    const g = gastosParaApp("2026-11", doMes, ["2026-11"], 15000);
    expect(g.totalCentavos).toBe(20250);
    expect(g.anteriorTotalCentavos).toBe(15000);
    expect(gastosParaApp("2026-11", doMes, [], 0).anteriorTotalCentavos).toBeNull();
    expect(g.porCategoria[0].categoria).toBe("Casa");
    expect(g.recentes[0]).toEqual({ id: "3", valorCentavos: 3250, descricao: "uber", categoria: "Transporte", data: "2026-11-11", forma: null, marca: null, parcela: null });
    expect(g.recentes[0]).not.toHaveProperty("telefone");
  });
});
