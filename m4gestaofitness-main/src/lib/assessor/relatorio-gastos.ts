// A planilha do relatório de despesas do mês (.xlsx), no desenho aprovado em
// 06/12 (quadro «Gastos-Relatorio»):
//
//  · abre na aba «Resumo»: linhas 1–2 = faixa marinho com o logo da M4 e
//    «Nome · Mês de Ano»; linha 3 = gerado em / nº de lançamentos; a tabela
//    Categoria / Total / % / Lançamentos / × mês anterior, cabeçalho marinho,
//    linhas alternadas creme, linha Total em verde com texto marinho; e um
//    gráfico de barras NATIVO do Excel ao lado, nas cores das categorias;
//  · aba «Lançamentos» com o mesmo cabeçalho e um gasto por linha (com filtro).
//
// Total, % e Lançamentos são FÓRMULAS sobre a aba de lançamentos: se a pessoa
// corrigir um valor lá, o resumo e o gráfico acompanham.
//
// O exceljs não escreve gráfico: a planilha sai dele e o gráfico entra depois,
// direto no pacote (jszip), no mesmo desenho em que o exceljs pôs o logo.
// Nada sai do servidor para desenhar.

import {
  CORES_CATEGORIA,
  descricaoComParcela,
  mesAnterior,
  mesTitulo,
  nomeMes,
  resumoDoMes,
  variacao,
  variacaoTexto,
  type Despesa,
  type ResumoGastos,
} from "./despesas";
import { localDeInstante } from "./tempo";

const BRL = '"R$" #,##0.00';
const MARINHO = "FF0F2E3D";
const VERDE = "FF90D67C";
const AREIA = "FFE5E1DA";
const CREME = "FFF4F1EA";
const CINZA_TOPO = "FFA9BCC1";
const SUAVE = "FF55666A";
const MENOS = "FF1F7A44";
const MAIS = "FFB3261E";

export const ABA_RESUMO = "Resumo";
export const ABA_LANCAMENTOS = "Lançamentos";

type Lancamento = Pick<Despesa, "valorCentavos" | "descricao" | "categoria" | "data" | "forma" | "parcela">;

export type DadosPlanilha = {
  /** Os gastos (pode trazer outros meses: só o `mes` entra). */
  despesas: Lancamento[];
  mes: string;
  /** O nome inteiro da pessoa. */
  nome: string;
  /** O mês anterior, para a coluna «× mês anterior» (`null` = sem gasto lá). */
  anterior: ResumoGastos | null;
  geradoEm: Date;
  /** O logo horizontal da M4 (creme + verde) em PNG, para a faixa marinho. Ausente = só o texto. */
  logo?: { png: Uint8Array; largura: number; altura: number } | null;
  /** Parcelas de compras parceladas que vencem depois deste mês (linha «Parcelas a vencer» no Resumo). 0/ausente = sem linha. */
  aVencerCentavos?: number;
};

const dataExcel = (d: string) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))));
const argb = (hex: string) => `FF${hex.replace("#", "").toUpperCase()}`;

/** O .xlsx do mês, pronto para enviar. */
export async function planilhaGastos(d: DadosPlanilha): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const doMes = d.despesas.filter((x) => x.data.startsWith(d.mes)).sort((a, b) => a.data.localeCompare(b.data));
  const resumo = resumoDoMes(doMes, d.mes);
  const local = localDeInstante(d.geradoEm);
  const geradoEm = `${local.slice(8, 10)}/${local.slice(5, 7)}/${local.slice(0, 4)} ${local.slice(11, 16)}`;
  const mesAnt = nomeMes(mesAnterior(`${d.mes}-01`)).split(" de ")[0];

  const wb = new ExcelJS.Workbook();
  wb.creator = "Matheus IV · M4 Gestão Fitness";
  wb.created = d.geradoEm;
  const logoId = d.logo ? wb.addImage({ buffer: Buffer.from(d.logo.png) as any, extension: "png" }) : null;

  /** As três linhas de cima, iguais nas duas abas. `ultima` = a última coluna da tabela. */
  const cabecalho = (ws: import("exceljs").Worksheet, ultima: number) => {
    const col = (n: number) => String.fromCharCode(64 + n);
    for (const linha of [1, 2]) {
      for (let c = 1; c <= ultima; c++) ws.getCell(linha, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: MARINHO } };
    }
    ws.getRow(1).height = 30;
    ws.getRow(2).height = 40;
    const tm = ws.getCell(1, ultima);
    tm.value = "Matheus IV";
    tm.font = { size: 9, color: { argb: CINZA_TOPO } };
    tm.alignment = { horizontal: "right", vertical: "middle" };
    if (logoId != null && d.logo) {
      const altura = 20; // px na planilha
      ws.addImage(logoId, { tl: { col: 0.12, row: 0.28 }, ext: { width: Math.round((d.logo.largura * altura) / d.logo.altura), height: altura }, editAs: "absolute" });
    } else {
      ws.getCell(1, 1).value = "M4 GESTÃO FITNESS";
      ws.getCell(1, 1).font = { bold: true, color: { argb: AREIA } };
    }
    ws.mergeCells(`A2:${col(ultima)}2`);
    const t = ws.getCell("A2");
    t.value = {
      richText: [
        { text: "RELATÓRIO DE DESPESAS\n", font: { bold: true, size: 8, color: { argb: VERDE } } },
        { text: `${d.nome} · ${mesTitulo(d.mes)}`, font: { bold: true, size: 14, color: { argb: AREIA } } },
      ],
    };
    t.alignment = { vertical: "middle", wrapText: true, indent: 1 };
    ws.mergeCells(`A3:${col(ultima)}3`);
    const g = ws.getCell("A3");
    g.value = `Gerado em ${geradoEm} · ${resumo.quantos} ${resumo.quantos === 1 ? "lançamento" : "lançamentos"} · valores em reais`;
    g.font = { size: 9, color: { argb: SUAVE } };
    g.alignment = { vertical: "middle" };
  };
  const linhaTitulos = (row: import("exceljs").Row, direita: number[]) => {
    row.height = 20;
    row.eachCell((c, n) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MARINHO } };
      c.alignment = { vertical: "middle", horizontal: direita.includes(n) ? "right" : "left" };
    });
  };
  const listrar = (row: import("exceljs").Row, i: number, ate: number) => {
    for (let c = 1; c <= ate; c++) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: i % 2 ? CREME : "FFFFFFFF" } };
  };
  const linhaTotal = (row: import("exceljs").Row, ate: number) => {
    for (let c = 1; c <= ate; c++) {
      const cel = row.getCell(c);
      cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
      cel.font = { bold: true, color: { argb: MARINHO } };
    }
  };

  // ── Resumo (a primeira aba: é a que abre) ──
  const wr = wb.addWorksheet(ABA_RESUMO, { views: [{ showGridLines: false }] });
  // ── Lançamentos ──
  const wl = wb.addWorksheet(ABA_LANCAMENTOS, { views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
  wb.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: "visible" }];

  [14, 40, 16, 22, 14].forEach((w, i) => (wl.getColumn(i + 1).width = w));
  cabecalho(wl, 5);
  const hl = wl.getRow(4);
  hl.values = ["Data", "Descrição", "Categoria", "Forma de pagamento", "Valor"];
  linhaTitulos(hl, [5]);
  doMes.forEach((x, i) => {
    const row = wl.getRow(5 + i);
    row.values = [dataExcel(x.data), descricaoComParcela(x), x.categoria, x.forma ?? "", x.valorCentavos / 100];
    row.getCell(1).numFmt = "dd/mm/yyyy";
    row.getCell(5).numFmt = BRL;
    listrar(row, i, 5);
  });
  const fimL = 4 + doMes.length;
  if (doMes.length) wl.autoFilter = { from: "A4", to: `E${fimL}` };
  const tl = wl.getRow(fimL + 1);
  tl.getCell(2).value = "Total";
  tl.getCell(5).value = { formula: `SUM(E5:E${Math.max(5, fimL)})`, result: resumo.totalCentavos / 100 };
  tl.getCell(5).numFmt = BRL;
  linhaTotal(tl, 5);

  [20, 16, 10, 12, 10].forEach((w, i) => (wr.getColumn(i + 1).width = w));
  cabecalho(wr, 5);
  const hr = wr.getRow(4);
  hr.values = ["Categoria", "Total", "%", "Lançam.", `× ${mesAnt.slice(0, 3)}`];
  linhaTitulos(hr, [2, 3, 4, 5]);
  const linhas = resumo.porCategoria;
  const primeira = 5;
  const fim = primeira + Math.max(1, linhas.length) - 1;
  const totalRow = fim + 1;
  const LA = `'${ABA_LANCAMENTOS}'`;
  linhas.forEach((l, i) => {
    const n = primeira + i;
    const row = wr.getRow(n);
    listrar(row, i, 5);
    row.getCell(1).value = { richText: [{ text: "● ", font: { color: { argb: argb(CORES_CATEGORIA[l.categoria]) } } }, { text: l.categoria }] };
    row.getCell(2).value = { formula: `SUMIFS(${LA}!$E:$E,${LA}!$C:$C,"${l.categoria}")`, result: l.totalCentavos / 100 };
    row.getCell(2).numFmt = BRL;
    row.getCell(3).value = { formula: `IF($B$${totalRow}=0,0,B${n}/$B$${totalRow})`, result: l.fracao };
    row.getCell(3).numFmt = "0.0%";
    row.getCell(4).value = { formula: `COUNTIFS(${LA}!$C:$C,"${l.categoria}")`, result: l.quantos };
    const ant = d.anterior?.porCategoria.find((x) => x.categoria === l.categoria)?.totalCentavos ?? null;
    const v = variacao(l.totalCentavos, ant);
    const cv = row.getCell(5);
    cv.value = variacaoTexto(v);
    cv.alignment = { horizontal: "right" };
    cv.font = { color: { argb: v == null || Math.round(v * 100) === 0 ? SUAVE : v < 0 ? MENOS : MAIS } };
  });
  if (!linhas.length) wr.getCell(primeira, 1).value = "Nenhum gasto anotado neste mês.";
  const tr = wr.getRow(totalRow);
  tr.getCell(1).value = "Total";
  tr.getCell(2).value = { formula: `SUM(B${primeira}:B${fim})`, result: resumo.totalCentavos / 100 };
  tr.getCell(2).numFmt = BRL;
  tr.getCell(3).value = { formula: `IF(B${totalRow}=0,0,1)`, result: resumo.totalCentavos ? 1 : 0 };
  tr.getCell(3).numFmt = "0%";
  tr.getCell(4).value = { formula: `SUM(D${primeira}:D${fim})`, result: resumo.quantos };
  tr.getCell(5).value = variacaoTexto(variacao(resumo.totalCentavos, d.anterior?.totalCentavos));
  tr.getCell(5).alignment = { horizontal: "right" };
  linhaTotal(tr, 5);
  // Compras parceladas: só a parcela do mês entra no total; o que falta vem numa linha à parte (06/12).
  if (d.aVencerCentavos) {
    const pv = wr.getRow(totalRow + 1);
    pv.getCell(1).value = "Parcelas a vencer";
    pv.getCell(2).value = d.aVencerCentavos / 100;
    pv.getCell(2).numFmt = BRL;
    wr.mergeCells(`C${totalRow + 1}:E${totalRow + 1}`);
    pv.getCell(3).value = "nos próximos meses";
    for (let c = 1; c <= 5; c++) {
      pv.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREME } };
      pv.getCell(c).font = { bold: c <= 2, color: { argb: c <= 2 ? MARINHO : SUAVE }, size: c <= 2 ? 11 : 9 };
    }
  }
  const rod = wr.getCell(totalRow + 3, 1);
  rod.value = "M4 Gestão Fitness · dados da própria pessoa, anotados pelo Matheus IV";
  rod.font = { size: 8, color: { argb: "FF8A9497" } };

  const bruto = new Uint8Array(await wb.xlsx.writeBuffer());
  if (!linhas.length) return bruto;
  return comGrafico(bruto, {
    aba: 1,
    nomeAba: ABA_RESUMO,
    titulo: `Gastos por categoria · ${mesTitulo(d.mes)}`,
    categorias: `$A$${primeira}:$A$${fim}`,
    valores: `$B$${primeira}:$B$${fim}`,
    rotulos: linhas.map((l) => l.categoria),
    numeros: linhas.map((l) => l.totalCentavos / 100),
    cores: linhas.map((l) => CORES_CATEGORIA[l.categoria].replace("#", "").toUpperCase()),
    ateLinha: Math.max(16, totalRow + 3),
  });
}

// ── O gráfico nativo ────────────────────────────────────────────────────────

export type DadosGraficoExcel = {
  /** O número da aba no pacote (sheetN.xml). */
  aba: number;
  nomeAba: string;
  titulo: string;
  categorias: string;
  valores: string;
  /** O cache (o que aparece antes de recalcular). */
  rotulos: string[];
  numeros: number[];
  /** A cor de cada barra, "RRGGBB", na ordem das categorias. */
  cores: string[];
  /** Até que linha da planilha o gráfico desce. */
  ateLinha: number;
};

const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cor = (rgb: string) => `<a:solidFill><a:srgbClr val="${rgb}"/></a:solidFill>`;

export function xmlDoGrafico(d: DadosGraficoExcel): string {
  const ref = (r: string) => `'${xmlEsc(d.nomeAba.replace(/'/g, "''"))}'!${r}`;
  const n = d.rotulos.length;
  const cat = d.rotulos.map((r, i) => `<c:pt idx="${i}"><c:v>${xmlEsc(r)}</c:v></c:pt>`).join("");
  const val = d.numeros.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join("");
  const pontos = d.cores.map((c, i) => `<c:dPt><c:idx val="${i}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr>${cor(c)}</c:spPr></c:dPt>`).join("");
  const texto = (sz: number, rgb: string, b = false) =>
    `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${b ? ' b="1"' : ""}>${cor(rgb)}</a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<c:roundedCorners val="0"/>
<c:chart>
<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1300" b="1">${cor("0F2E3D")}</a:defRPr></a:pPr><a:r><a:rPr lang="pt-BR" sz="1300" b="1">${cor("0F2E3D")}</a:rPr><a:t>${xmlEsc(d.titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:autoTitleDeleted val="0"/>
<c:plotArea><c:layout/>
<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>
<c:ser><c:idx val="0"/><c:order val="0"/>
<c:tx><c:v>Total</c:v></c:tx>
<c:spPr>${cor("0F2E3D")}</c:spPr>
<c:invertIfNegative val="0"/>
${pontos}
<c:dLbls><c:numFmt formatCode="&quot;R$&quot; #,##0.00" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${texto(900, "0F2E3D")}<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>
<c:cat><c:strRef><c:f>${ref(d.categorias)}</c:f><c:strCache><c:ptCount val="${n}"/>${cat}</c:strCache></c:strRef></c:cat>
<c:val><c:numRef><c:f>${ref(d.valores)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${val}</c:numCache></c:numRef></c:val>
</c:ser>
<c:gapWidth val="50"/>
<c:axId val="500100"/><c:axId val="500200"/>
</c:barChart>
<c:catAx><c:axId val="500100"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${texto(900, "333333")}<c:crossAx val="500200"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
<c:valAx><c:axId val="500200"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="1"/><c:axPos val="t"/><c:numFmt formatCode="&quot;R$&quot; #,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="500100"/><c:crosses val="max"/><c:crossBetween val="between"/></c:valAx>
<c:spPr><a:noFill/></c:spPr>
</c:plotArea>
<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>
</c:chart>
<c:spPr>${cor("FFFFFF")}<a:ln w="9525">${cor("DADCE0")}</a:ln></c:spPr>
</c:chartSpace>`;
}

function ancoraDoGrafico(ateLinha: number, id: number): string {
  return `<xdr:twoCellAnchor editAs="oneCell">
<xdr:from><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
<xdr:to><xdr:col>14</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${ateLinha}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
<xdr:graphicFrame macro="">
<xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="Gastos por categoria"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdGraficoGastos"/></a:graphicData></a:graphic>
</xdr:graphicFrame>
<xdr:clientData/>
</xdr:twoCellAnchor>`;
}

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const RELS_VAZIO = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
const DESENHO_VAZIO = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"></xdr:wsDr>`;

/**
 * Põe o gráfico na aba `d.aba` do pacote que o exceljs gerou. Se a aba já tem
 * desenho (o logo), o gráfico entra NELE — uma aba só pode ter um desenho.
 */
export async function comGrafico(xlsx: Uint8Array, d: DadosGraficoExcel): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(xlsx);
  const caminhoAba = `xl/worksheets/sheet${d.aba}.xml`;
  let aba = await zip.file(caminhoAba)?.async("string");
  if (!aba) throw new Error(`planilha sem ${caminhoAba}`);
  const caminhoRelsAba = `xl/worksheets/_rels/sheet${d.aba}.xml.rels`;
  let relsAba = (await zip.file(caminhoRelsAba)?.async("string")) ?? RELS_VAZIO;
  const tipos = await zip.file("[Content_Types].xml")!.async("string");
  const overrides: string[] = ['<Override PartName="/xl/charts/chartGastos.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>'];

  // O desenho da aba: o do exceljs (com o logo), ou um novo.
  const existente = /<Relationship [^>]*Type="[^"]*\/drawing"[^>]*Target="\.\.\/drawings\/([^"]+)"/.exec(relsAba);
  let nomeDesenho: string;
  if (existente) {
    nomeDesenho = existente[1];
  } else {
    nomeDesenho = "drawingGastos.xml";
    zip.file(`xl/drawings/${nomeDesenho}`, DESENHO_VAZIO);
    relsAba = relsAba.replace("</Relationships>", `<Relationship Id="rIdDesenhoGastos" Type="${REL}/drawing" Target="../drawings/${nomeDesenho}"/></Relationships>`);
    const comR = aba.includes('xmlns:r="') ? aba : aba.replace("<worksheet ", `<worksheet xmlns:r="${REL}" `);
    // <drawing> vai antes destes elementos (a ordem do esquema importa para o Excel).
    const depois = /<(?:legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b|<\/worksheet>/.exec(comR);
    const pos = depois ? comR.indexOf(depois[0]) : -1;
    if (pos < 0) throw new Error("aba sem fim reconhecível");
    aba = `${comR.slice(0, pos)}<drawing r:id="rIdDesenhoGastos"/>${comR.slice(pos)}`;
    overrides.push(`<Override PartName="/xl/drawings/${nomeDesenho}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
  }
  zip.file(caminhoAba, aba);
  zip.file(caminhoRelsAba, relsAba);

  const caminhoDesenho = `xl/drawings/${nomeDesenho}`;
  const desenho = (await zip.file(caminhoDesenho)!.async("string")).replace("</xdr:wsDr>", `${ancoraDoGrafico(d.ateLinha, 900)}</xdr:wsDr>`);
  zip.file(caminhoDesenho, desenho);
  const caminhoRelsDesenho = `xl/drawings/_rels/${nomeDesenho}.rels`;
  const relsDesenho = (await zip.file(caminhoRelsDesenho)?.async("string")) ?? RELS_VAZIO;
  zip.file(caminhoRelsDesenho, relsDesenho.replace("</Relationships>", `<Relationship Id="rIdGraficoGastos" Type="${REL}/chart" Target="../charts/chartGastos.xml"/></Relationships>`));

  zip.file("xl/charts/chartGastos.xml", xmlDoGrafico(d));
  zip.file("[Content_Types].xml", tipos.replace("</Types>", `${overrides.join("")}</Types>`));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
