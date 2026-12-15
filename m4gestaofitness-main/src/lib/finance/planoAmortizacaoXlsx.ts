// Excel do plano de amortização: três abas — mês a mês, parcelas (a que o
// contador filtra) e a matriz contrato × mês.
//
// A planilha reflete EXATAMENTE o cenário que está na tela: nada é recalculado
// aqui, tudo vem do `SimResult` que o motor já devolveu.
import { rotuloQuitados, type SimResult } from "@/lib/finance/amortizacaoSim";
import { montarMatriz, mesLabelLongo } from "@/lib/finance/planoMatriz";
import { nomeArquivoPlano } from "@/lib/finance/planoExportNome";
import { HEX, hexParaArgb } from "@/lib/finance/pdfCores";

const dt = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const r2 = (v: number) => Math.round(v * 100) / 100;
const BRL = 'R$ #,##0.00;[Red]-R$ #,##0.00;"—"';
// Cabeçalho na cor do Contas e título na tinta dele (rebranding interno, 08/12).
const ACENTO = hexParaArgb(HEX.acento);
const TINTA = hexParaArgb(HEX.tinta);

export async function exportPlanoXlsx(opts: {
  unidade: string;
  criterioLabel: string;
  /** linhas de parâmetro do cenário (modo, valor/teto, faixas, aportes) */
  parametros?: string[];
  sim: SimResult;
  semAmort?: SimResult;
}) {
  const ExcelJS = (await import("exceljs")).default;
  const { sim } = opts;
  const wb = new ExcelJS.Workbook();
  wb.creator = "M4 Contas";
  wb.created = new Date();

  const cabecalhoTabela = (ws: import("exceljs").Worksheet, linha: number) => {
    const row = ws.getRow(linha);
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACENTO } };
    row.alignment = { vertical: "middle" };
    row.commit();
  };

  const larguras = (ws: import("exceljs").Worksheet, w: number[]) => {
    w.forEach((n, i) => { ws.getColumn(i + 1).width = n; });
  };

  /* ------------------------------- Aba 1 -------------------------------- */
  const ws1 = wb.addWorksheet("Mês a mês");
  const economia = opts.semAmort ? opts.semAmort.totalPago - sim.totalPago : null;
  const cenario: [string, string][] = [
    ["Unidade", opts.unidade],
    ["Gerado em", new Date().toLocaleString("pt-BR")],
    ["Objetivo", opts.criterioLabel],
    ...(opts.parametros ?? []).map((p, i) => [i === 0 ? "Cenário" : "", p] as [string, string]),
    ["Quitação", sim.fimYear !== null && sim.fimMonth !== null ? mesLabelLongo(sim.fimYear, sim.fimMonth) : "—"],
    ...(economia !== null ? ([["Economia total", `R$ ${r2(economia).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`]] as [string, string][]) : []),
  ];
  ws1.addRow(["Plano de amortização — M4 Contas"]).font = { bold: true, size: 14, color: { argb: TINTA } };
  for (const [k, v] of cenario) {
    const r = ws1.addRow([k, v]);
    r.getCell(1).font = { bold: true };
  }
  ws1.addRow([]);
  const headRow1 = ws1.rowCount + 1;
  ws1.addRow([
    "Mês", "Orçamento do mês", "Amortizado", "Parcelas do mês", "Saída total",
    "Desconto obtido", "Saldo devedor no fim", "Contratos quitados no mês",
  ]);
  cabecalhoTabela(ws1, headRow1);

  let tAmort = 0, tParc = 0, tSaida = 0, tDesc = 0;
  for (const m of sim.meses) {
    const desconto = m.compras.reduce((s, c) => s + c.desconto, 0);
    tAmort += m.amortizacao; tParc += m.parcelas; tSaida += m.parcelas + m.amortizacao; tDesc += desconto;
    ws1.addRow([
      mesLabelLongo(m.year, m.month), r2(m.orcamento), r2(m.amortizacao), r2(m.parcelas),
      r2(m.parcelas + m.amortizacao), r2(desconto), r2(m.saldoDevedor),
      rotuloQuitados(m),
    ]);
  }
  const totalRow = ws1.addRow(["Total", null, r2(tAmort), r2(tParc), r2(tSaida), r2(tDesc), null, ""]);
  totalRow.font = { bold: true };
  for (let c = 2; c <= 7; c++) ws1.getColumn(c).numFmt = BRL;
  larguras(ws1, [18, 18, 16, 16, 16, 16, 20, 40]);
  ws1.views = [{ state: "frozen", ySplit: headRow1 }];

  /* ------------------------------- Aba 2 -------------------------------- */
  const ws2 = wb.addWorksheet("Parcelas");
  ws2.addRow([
    "Mês da compra", "Contrato", "Nº da parcela", "De um total de",
    "Vencimento original", "Valor de face", "Custo hoje", "Desconto",
  ]);
  cabecalhoTabela(ws2, 1);
  for (const m of sim.meses) {
    for (const c of m.compras) {
      ws2.addRow([
        mesLabelLongo(m.year, m.month), c.label, c.nro ?? "", c.prazoMeses ?? "",
        dt(c.vencimento), r2(c.valorParcela), r2(c.custo), r2(c.desconto),
      ]);
    }
  }
  for (const c of [6, 7, 8]) ws2.getColumn(c).numFmt = BRL;
  larguras(ws2, [16, 32, 14, 15, 20, 16, 16, 14]);
  ws2.views = [{ state: "frozen", ySplit: 1 }];

  /* ------------------------------- Aba 3 -------------------------------- */
  const mz = montarMatriz(sim);
  const ws3 = wb.addWorksheet("Matriz");
  ws3.addRow(["Contrato", ...mz.meses.map((m) => m.label), "Total do contrato"]);
  cabecalhoTabela(ws3, 1);
  for (const c of mz.contratos) {
    ws3.addRow([
      c.label,
      ...mz.meses.map((m) => {
        const cel = mz.celulas[c.id]?.[m.key];
        return cel ? r2(cel.valor) : null;
      }),
      r2(c.valor),
    ]);
  }
  const tot3 = ws3.addRow([
    "Total do mês",
    ...mz.meses.map((m) => (mz.totaisPorMes[m.key] ? r2(mz.totaisPorMes[m.key]!.valor) : null)),
    r2(mz.totalValor),
  ]);
  tot3.font = { bold: true };
  for (let c = 2; c <= mz.meses.length + 2; c++) {
    ws3.getColumn(c).numFmt = BRL;
    ws3.getColumn(c).width = 15;
  }
  ws3.getColumn(1).width = 32;
  ws3.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivoPlano(opts.unidade, "xlsx");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
