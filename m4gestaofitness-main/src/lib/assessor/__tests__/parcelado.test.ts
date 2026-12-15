// Gastos parcelados (06/12), a categoria Assinaturas e a marca reconhecida.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { gastosParaApp } from "../canal-app";
import {
  CATEGORIAS,
  CORES_CATEGORIA,
  aVencerCentavos,
  datasParcelas,
  dividirParcelas,
  lerGasto,
  lerParcelas,
  porSemana,
  resumoDoMes,
  type Despesa,
  type EntradaDespesa,
} from "../despesas";
import { executarFerramentaGastos, type PortasGastos } from "../ferramentas-gastos";
import { graficoGastosPng } from "../grafico-gastos.server";
import { planilhaGastos } from "../relatorio-gastos";

const HOJE = "2026-12-06";

/** A carteira de mentira: apagar MARCA (como o banco), não tira a linha. */
function carteira() {
  const todas: (Despesa & { apagada?: boolean })[] = [];
  let n = 0;
  const nova = (e: EntradaDespesa): Despesa => {
    const d = { id: `g${++n}`, telefone: "5511", criadaEm: `2026-12-06T12:${String(n).padStart(2, "0")}:00Z`, ...e };
    todas.push(d);
    return d;
  };
  const ativas = () => todas.filter((d) => !d.apagada);
  const portas: PortasGastos = {
    anotar: async (e) => nova(e),
    anotarParcelas: async (es) => es.map(nova),
    grupo: async (g) => ativas().filter((d) => d.parcela?.grupo === g).sort((a, b) => a.parcela!.num - b.parcela!.num),
    listar: async (de, ate) => ativas().filter((d) => d.data >= de && d.data <= ate).sort((a, b) => b.data.localeCompare(a.data)),
    ultimo: async () => [...ativas()].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0] ?? null,
    buscar: async (id) => ativas().find((d) => d.id === id) ?? null,
    atualizar: async (id, campos) => {
      Object.assign(todas.find((d) => d.id === id)!, campos);
    },
    apagar: async (id) => {
      todas.find((d) => d.id === id)!.apagada = true;
    },
  };
  return { portas, todas, ativas };
}

const anotar = (portas: PortasGastos, frase: string, extra: Record<string, unknown> = {}) =>
  executarFerramentaGastos(
    "anotar_gasto",
    { frase, valor: null, descricao: null, categoria: null, data: null, forma: null, parcelas: null, valor_e: null, ...extra },
    portas,
    HOJE,
  );
const somaDe = (l: Despesa[]) => l.reduce((s, d) => s + d.valorCentavos, 0);

describe("lendo o parcelado", () => {
  it.each([
    ["comprei uma TV de 1.200 em 10x", 10, "total", 120000, "TV"],
    ["tênis 300 parcelado em 3", 3, "total", 30000, "tênis"],
    ["3x de 50 no cartão", 3, "parcela", 5000, "gasto"],
    ["geladeira 2.400 em 12 vezes sem juros", 12, "total", 240000, "geladeira"],
  ])("«%s» → %i× (valor = %s)", (frase, n, valorE, valor, desc) => {
    const p = lerParcelas(frase)!;
    expect(p).toMatchObject({ n, valorE });
    expect(lerGasto(p.frase, HOJE)).toMatchObject({ valorCentavos: valor, descricao: desc });
  });

  it("sem como saber se é total ou parcela → dúvida; à vista e «1x» não são parcelado", () => {
    expect(lerParcelas("TV 10x 120")).toMatchObject({ n: 10, valorE: "duvida" });
    expect(lerParcelas("parcelei em 10x 1200")).toMatchObject({ n: 10, valorE: "duvida" });
    expect(lerParcelas("gastei 20 em sorvete")).toBeNull();
    expect(lerParcelas("camiseta 80 em 1x")).toBeNull();
  });

  it("centavos: a sobra vai na 1ª e a soma bate exata", () => {
    expect(dividirParcelas(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(dividirParcelas(120000, 10)).toEqual(Array(10).fill(12000));
    for (const [t, k] of [[99999, 7], [1001, 48], [5, 2]]) expect(dividirParcelas(t, k).reduce((a, b) => a + b, 0)).toBe(t);
  });

  it("dia 31 vira o último dia do mês (fevereiro, abril, ano bissexto) e volta a 31 quando dá", () => {
    expect(datasParcelas("2027-01-31", 5)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
    expect(datasParcelas("2027-12-31", 3)).toEqual(["2027-12-31", "2028-01-31", "2028-02-29"]);
    expect(datasParcelas("2026-12-06", 10).at(-1)).toBe("2027-09-06");
  });
});

describe("Assinaturas e marca", () => {
  it("o CHECK de categoria da 0170 tem as mesmas categorias do código", () => {
    const sql = readFileSync(join(process.cwd(), "drizzle/migrations/0170_assessor_despesas.sql"), "utf8");
    const lista = /categoria\s+text not null check \(categoria in \(([^)]*)\)\)/.exec(sql)![1].split(",").map((v) => v.trim().replace(/^'|'$/g, ""));
    expect(lista).toEqual([...CATEGORIAS]);
  });

  it("a categoria nova tem cor e vem antes de Outros", () => {
    expect(CATEGORIAS.at(-2)).toBe("Assinaturas");
    expect(CORES_CATEGORIA.Assinaturas).toBe("#D9917F");
  });

  it.each([
    ["spotify 21,90", "Assinaturas", "spotify"],
    ["ifood 58,90", "Alimentação", "ifood"],
    ["uber 24,90", "Transporte", "uber"],
    ["assinatura do claude 110", "Assinaturas", "claude"],
    ["chatgpt plus 99", "Assinaturas", "chatgpt"],
    ["gemini 96,99", "Assinaturas", "gemini"],
    ["mensalidade da academia 129,90", "Assinaturas", null],
    ["corrida 99 pop 18,50", "Transporte", "99"],
    ["gastei 20 em sorvete", "Alimentação", null],
    ["prime video 19,90", "Assinaturas", "primevideo"],
    ["amazon prime video 19,90", "Assinaturas", "primevideo"],
    ["amazon prime 19,90", "Assinaturas", "amazon"],
    ["sem parar 45", "Transporte", "semparar"],
    ["paguei 32 no semparar", "Transporte", "semparar"],
  ])("«%s» → %s, marca %s", (frase, categoria, marca) => {
    expect(lerGasto(frase, HOJE)).toMatchObject({ categoria, marca });
  });

  it("a ferramenta grava a marca", async () => {
    const { portas, todas } = carteira();
    await anotar(portas, "chatgpt plus 99");
    expect(todas[0]).toMatchObject({ valorCentavos: 9900, categoria: "Assinaturas", marca: "chatgpt" });
  });
});

describe("a ferramenta com parcelado", () => {
  it("«comprei uma TV de 1.200 em 10x»: 10 linhas do mesmo grupo, uma por mês, e a confirmação", async () => {
    const { portas, todas } = carteira();
    const r = await anotar(portas, "comprei uma TV de 1.200 em 10x");
    expect(r?.confirmacao).toBe("Anotei: R$ 1.200,00 em 10× de R$ 120,00 · TV · Compras · 1ª hoje, última em set/2027");
    expect(todas).toHaveLength(10);
    expect(new Set(todas.map((d) => d.parcela!.grupo)).size).toBe(1);
    expect(todas.map((d) => d.parcela!.num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(todas.every((d) => d.parcela!.total === 10 && d.valorCentavos === 12000)).toBe(true);
    expect(todas.map((d) => d.data.slice(0, 7))).toEqual(["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09"]);
  });

  it("«3x de 50 no cartão»: 50 é a parcela, total 150; sobra de centavo aparece na confirmação", async () => {
    const { portas, todas } = carteira();
    const r = await anotar(portas, "3x de 50 no cartão");
    expect(somaDe(todas)).toBe(15000);
    expect(r?.confirmacao).toBe("Anotei: R$ 150,00 em 3× de R$ 50,00 · compra parcelada · Outros · 1ª hoje, última em fev/2027 · cartão");
    const t = carteira();
    const r2 = await anotar(t.portas, "fone 1.000 em 3x");
    expect(r2?.confirmacao).toBe("Anotei: R$ 1.000,00 em 3× de R$ 333,33 (1ª de R$ 333,34) · fone · Compras · 1ª hoje, última em fev/2027");
  });

  it("ambíguo: não anota e pede para perguntar; com valor_e, anota", async () => {
    const { portas, todas } = carteira();
    const r = await anotar(portas, "TV 10x 120");
    expect(r?.erro).toBe(true);
    expect(r?.conteudo).toMatch(/TOTAL da compra ou o valor de CADA parcela/);
    expect(todas).toHaveLength(0);
    await anotar(portas, "TV 10x 120", { valor_e: "parcela" });
    expect(somaDe(todas)).toBe(120000);
  });

  it("mais de 48 parcelas é recusado", async () => {
    const { portas, todas } = carteira();
    expect((await anotar(portas, "carro 60.000 em 60x"))?.erro).toBe(true);
    expect(todas).toHaveLength(0);
  });

  it("«apaga a TV»: pergunta todas ou só as futuras; «todas» marca as 10 como apagadas (as linhas ficam)", async () => {
    const { portas, todas, ativas } = carteira();
    await anotar(portas, "comprei uma TV de 1.200 em 10x");
    const pergunta = await executarFerramentaGastos("apagar_gasto", { id: "ultimo", parcelas: null }, portas, HOJE);
    expect(pergunta?.confirmacao).toBeUndefined();
    expect(pergunta?.conteudo).toMatch(/TODAS as parcelas ou só as FUTURAS/);
    expect(ativas()).toHaveLength(10);
    const r = await executarFerramentaGastos("apagar_gasto", { id: "ultimo", parcelas: "todas" }, portas, HOJE);
    expect(r?.confirmacao).toBe("Tirei da conta: R$ 1.200,00 · TV · as 10 parcelas");
    expect(ativas()).toHaveLength(0);
    expect(todas).toHaveLength(10);
  });

  it("«só as futuras» tira as que vencem depois de hoje e deixa a de hoje", async () => {
    const { portas, ativas } = carteira();
    await anotar(portas, "tênis 300 parcelado em 3");
    const r = await executarFerramentaGastos("apagar_gasto", { id: "ultimo", parcelas: "futuras" }, portas, HOJE);
    expect(r?.confirmacao).toBe("Tirei da conta: R$ 200,00 · tênis · as 2 parcelas futuras");
    expect(ativas().map((d) => d.data)).toEqual([HOJE]);
  });

  it("«a TV foi 1.100»: redistribui o novo total entre as parcelas", async () => {
    const { portas, ativas } = carteira();
    await anotar(portas, "comprei uma TV de 1.200 em 10x");
    const r = await executarFerramentaGastos(
      "corrigir_gasto",
      { id: "ultimo", valor: 1100, descricao: null, categoria: null, data: null, forma: null },
      portas,
      HOJE,
    );
    expect(r?.confirmacao).toBe("Corrigido: R$ 1.100,00 em 10× de R$ 110,00 · TV · Compras · 1ª hoje, última em set/2027 (era R$ 1.200,00)");
    expect(somaDe(ativas())).toBe(110000);
    expect(ativas().every((d) => d.valorCentavos === 11000)).toBe(true);
  });

  it("corrigir a categoria vale para todas as parcelas", async () => {
    const { portas, ativas } = carteira();
    await anotar(portas, "geladeira 2.400 em 12 vezes sem juros");
    await executarFerramentaGastos("corrigir_gasto", { id: "ultimo", valor: null, descricao: null, categoria: "Compras", data: null, forma: null }, portas, HOJE);
    expect(ativas().every((d) => d.categoria === "Compras")).toBe(true);
  });

  it("total do mês conta só a parcela do mês + «parcelas já comprometidas»", async () => {
    const { portas } = carteira();
    await anotar(portas, "comprei uma TV de 1.200 em 10x");
    await anotar(portas, "gastei 20 em sorvete");
    const r = await executarFerramentaGastos("resumo_gastos", { mes: null, categoria: null }, portas, HOJE);
    expect(r?.conteudo).toBe(
      "Gastos este mês: *R$ 140,00* em 2 lançamentos.\n• Compras: R$ 120,00 (86%)\n• Alimentação: R$ 20,00 (14%)\n+ R$ 1.080,00 em parcelas já comprometidas nos próximos meses.",
    );
    const lista = await executarFerramentaGastos("listar_gastos", { mes: null, categoria: null }, portas, HOJE);
    expect(lista?.conteudo).toMatch(/R\$ 120,00 · TV \(1\/10\) \(Compras\)/);
    const jan = await executarFerramentaGastos("resumo_gastos", { mes: "2027-01", categoria: null }, portas, HOJE);
    expect(jan?.conteudo).toMatch(/^Gastos em janeiro de 2027: \*R\$ 120,00\* em 1 lançamento\./);
    expect(jan?.conteudo).toMatch(/\+ R\$ 960,00 em parcelas/);
  });
});

// Novembro com a parcela 3/10 de uma TV e mais 7 a vencer.
const G = "11111111-1111-4111-8111-111111111111";
const tv = (num: number, data: string): Despesa => ({
  id: `tv${num}`,
  telefone: "x",
  criadaEm: "",
  valorCentavos: 12000,
  descricao: "TV",
  categoria: "Compras",
  data,
  forma: null,
  marca: null,
  parcela: { grupo: G, num, total: 10 },
});
const GRUPO = datasParcelas("2026-09-15", 10).map((d, i) => tv(i + 1, d));
const NOV: Despesa[] = [
  GRUPO[2],
  { id: "s", telefone: "x", criadaEm: "", valorCentavos: 2190, descricao: "spotify", categoria: "Assinaturas", data: "2026-11-05", forma: null, marca: "spotify" },
];

describe("o relatório com parcelado", () => {
  it("a parcela e o que falta", () => {
    expect(aVencerCentavos(GRUPO, "2026-11-30")).toBe(84000);
    expect(resumoDoMes(NOV, "2026-11").totalCentavos).toBe(14190);
  });

  it("planilha: «TV (3/10)» nos lançamentos e «Parcelas a vencer» no resumo", async () => {
    const bytes = await planilhaGastos({ despesas: NOV, mes: "2026-11", nome: "Ana", anterior: null, geradoEm: new Date("2026-12-01T11:00:00Z"), aVencerCentavos: 84000 });
    const zip = await JSZip.loadAsync(bytes);
    const strings = (await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "";
    const tudo = strings + (await zip.file("xl/worksheets/sheet1.xml")!.async("string")) + (await zip.file("xl/worksheets/sheet2.xml")!.async("string"));
    expect(tudo).toContain("TV (3/10)");
    expect(tudo).toContain("Parcelas a vencer");
    expect(tudo).toContain("nos próximos meses");
    expect(tudo).toContain("<v>840</v>");
    expect(tudo).toContain("Assinaturas");
    const sem = await planilhaGastos({ despesas: NOV, mes: "2026-11", nome: "Ana", anterior: null, geradoEm: new Date() });
    expect(((await (await JSZip.loadAsync(sem)).file("xl/sharedStrings.xml")?.async("string")) ?? "")).not.toContain("Parcelas a vencer");
  });

  it("imagem: a faixa «Parcelas a vencer» só entra quando há parcela futura", () => {
    const dados = { resumo: resumoDoMes(NOV, "2026-11"), anterior: null, semanas: porSemana(NOV, "2026-11"), nome: "Ana", geradoEm: new Date() };
    const alt = (png: Uint8Array) => new DataView(png.buffer, png.byteOffset).getUint32(20);
    expect(alt(graficoGastosPng({ ...dados, aVencerCentavos: 84000 })) - alt(graficoGastosPng(dados))).toBe(124);
  });

  it("app: «3/10» e «faltam 7 (R$ 840,00)», marca e parcelas a vencer", () => {
    const g = gastosParaApp("2026-11", NOV, ["2026-11"], null, { grupos: GRUPO, aVencerCentavos: 84000 });
    expect(g.aVencerCentavos).toBe(84000);
    expect(g.recentes[0].parcela).toEqual({ num: 3, total: 10, compraCentavos: 120000, faltam: 7, faltamCentavos: 84000 });
    expect(g.recentes[1]).toMatchObject({ marca: "spotify", parcela: null });
  });
});
