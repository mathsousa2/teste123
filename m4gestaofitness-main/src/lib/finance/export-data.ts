// Client-only — imported dynamically from event handlers.
import {
  SCHEMA, MONTHS, GRUPOS_RESULTADO, calcMonth, sumGroup, activeCustomRows,
  type EntriesMap, type CustomRowRef, type DreGroup, type MonthSummary, type Papel,
} from "./schema";

export interface DreExtraLine {
  groupId: string;
  label: string;
  value: number;
}

// ============== Sinal e escada (DRE por natureza, 15/09/2026) ==============

/** Sinal de exportação: receita `+`, demais grupos `−` (caixa inclusive); linha com `entrada` inverte. */
function sinalDoGrupo(g: DreGroup): 1 | -1 {
  return g.papel === "receita" ? 1 : -1;
}
function inverter(s: 1 | -1): 1 | -1 {
  return s === 1 ? -1 : 1;
}
function comSinal(v: number, s: 1 | -1): number {
  return s === 1 ? v : -v;
}

/**
 * Subtotal da escada que fecha depois do ÚLTIMO grupo de cada papel — por papel, nunca por id (§2 do CLAUDE.md).
 * `receita` não tem: o «Subtotal — Receita Bruta» do próprio grupo já é a Receita Bruta. `caixa` fica fora do resultado.
 */
const SUBTOTAL_APOS_PAPEL: Partial<Record<Papel, { label: string; campo: Exclude<keyof MonthSummary, "byGroup"> }>> = {
  deducao: { label: "Receita Líquida", campo: "receitaLiquida" },
  variavel: { label: "Margem de Contribuição", campo: "margemContribuicao" },
  fixo: { label: "EBITDA", campo: "ebitda" },
  da: { label: "EBIT", campo: "ebit" },
  financeiro: { label: "RESULTADO LÍQUIDO", campo: "resultado" },
};
/** Os rótulos que o PDF põe em negrito — derivados da tabela acima, para nunca divergirem dela. */
const ROTULOS_ESCADA: ReadonlySet<string> = new Set(Object.values(SUBTOTAL_APOS_PAPEL).map((s) => s.label));

type CelulaAutoTable = { cell: { raw: unknown; styles: Record<string, unknown> }; column: { index: number }; row: { raw: unknown[] } };
/** Negrito nos subtotais (de grupo e da escada); sombra na primeira coluna dos títulos de grupo (em CAIXA ALTA). */
function didParseCellDre(h: CelulaAutoTable) {
  const t = String(h.cell.raw ?? "");
  if (t.startsWith("Subtotal") || ROTULOS_ESCADA.has(t)) h.cell.styles.fontStyle = "bold";
  const firstCol = h.row.raw[0];
  if (typeof firstCol === "string" && firstCol === firstCol.toUpperCase() && firstCol.length > 0 && !t.startsWith("Subtotal")) {
    if (h.column.index === 0) h.cell.styles.fillColor = [225, 225, 232];
  }
}

// ============== Branded investor summary ==============

export interface SummarySection {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export async function exportSummaryPdf(args: {
  fileName: string;
  unitName: string;
  investorName: string;
  periodLabel: string;
  sections: SummarySection[];
}) {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, opts: unknown) => void }).default;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const RED: [number, number, number] = [224, 41, 27];

  const drawHeader = () => {
    doc.setFillColor(...RED);
    doc.rect(0, 0, pageW, 60, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("M4 Contas", 32, 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Resumo do Investidor", 32, 46);
    doc.setFontSize(10);
    doc.text(args.periodLabel, pageW - 32, 36, { align: "right" });
  };

  const drawFooter = () => {
    doc.setTextColor(140);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      "M4 Contas · documento gerado automaticamente · valores em reais (R$)",
      pageW / 2,
      pageH - 18,
      { align: "center" },
    );
  };

  drawHeader();
  doc.setTextColor(60);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const meta = `Unidade: ${args.unitName}   Investidor: ${args.investorName}   Período: ${args.periodLabel}   Gerado em ${new Date().toLocaleDateString("pt-BR")}`;
  doc.text(meta, 32, 78);

  let cursorY = 96;
  for (const section of args.sections) {
    if (cursorY > pageH - 120) {
      doc.addPage();
      drawHeader();
      cursorY = 96;
    }
    doc.setTextColor(...RED);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(section.title, 32, cursorY);
    cursorY += 8;

    const colCount = section.columns.length;
    const numericCols: Record<number, { halign: "right" }> = {};
    for (let i = 1; i < colCount; i++) numericCols[i] = { halign: "right" };

    autoTable(doc, {
      head: [section.columns],
      body: section.rows.map((r) =>
        r.map((c) => (typeof c === "number" ? c.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : (c as string))),
      ),
      startY: cursorY,
      margin: { left: 32, right: 32 },
      styles: { fontSize: 9, cellPadding: 5, textColor: 40 },
      headStyles: { fillColor: RED, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 245, 248] },
      columnStyles: numericCols,
      didDrawPage: () => {
        drawFooter();
      },
    });
    // jspdf-autotable attaches the last Y to the doc instance
    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY;
    cursorY = lastY + 24;
  }

  drawFooter();
  doc.save(args.fileName);
}

export async function exportSheetsXlsx(args: {
  fileName: string;
  sheets: { name: string; rows: (string | number)[][] }[];
}) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();
  for (const sh of args.sheets) {
    const ws = XLSX.utils.aoa_to_sheet(sh.rows);
    let name = sh.name.slice(0, 31).replace(/[\\/?*[\]:]/g, "-");
    let suffix = 1;
    const base = name;
    while (used.has(name)) {
      name = `${base.slice(0, 28)}_${++suffix}`;
    }
    used.add(name);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  XLSX.writeFile(wb, args.fileName);
}

// ============== Generic export helpers ==============

export async function exportRowsXlsx(opts: {
  title: string;
  sheetName: string;
  rows: (string | number)[][];
  fileName: string;
  colWidths?: number[];
}) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet(opts.rows);
  if (opts.colWidths) ws["!cols"] = opts.colWidths.map((wch) => ({ wch }));
  const range = XLSX.utils.decode_range(ws["!ref"]!);
  for (let R = 1; R <= range.e.r; R++) {
    for (let C = 1; C <= range.e.c; C++) {
      const ref = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = ws[ref];
      if (cell && typeof cell.v === "number") cell.z = '#,##0.00;[Red](#,##0.00);"-"';
    }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, opts.sheetName.slice(0, 31));
  XLSX.writeFile(wb, opts.fileName);
}

export async function exportRowsPdf(opts: {
  title: string;
  subtitle?: string;
  rows: (string | number)[][];
  fileName: string;
  orientation?: "portrait" | "landscape";
}) {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, opts: unknown) => void }).default;
  const doc = new jsPDF({ orientation: opts.orientation ?? "landscape", unit: "pt", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(opts.title, 40, 36);
  if (opts.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(opts.subtitle, 40, 52);
  }
  const head = [opts.rows[0]];
  const body = opts.rows.slice(1).map((r) =>
    r.map((c, i) =>
      i === 0 || c === "" || typeof c !== "number"
        ? (c as string)
        : c.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
    ),
  );
  autoTable(doc, {
    head, body, startY: opts.subtitle ? 70 : 50,
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [35, 35, 45], textColor: 240 },
    columnStyles: { 0: { halign: "left" } },
  });
  doc.save(opts.fileName);
}

// ============== Análise (período A vs B) ==============

export function buildCompareRows(opts: {
  aLabel: string;
  bLabel: string;
  aGroups: Record<string, number>;
  bGroups: Record<string, number>;
  aTotals: { receita: number; despesa: number; resultado: number; margem: number };
  bTotals: { receita: number; despesa: number; resultado: number; margem: number };
}) {
  const rows: (string | number)[][] = [
    ["Indicador", opts.aLabel, opts.bLabel, "Δ", "Δ %"],
    ["Faturamento", opts.aTotals.receita, opts.bTotals.receita,
      opts.aTotals.receita - opts.bTotals.receita,
      opts.bTotals.receita ? ((opts.aTotals.receita - opts.bTotals.receita) / Math.abs(opts.bTotals.receita)) * 100 : 0],
    ["Despesa total", opts.aTotals.despesa, opts.bTotals.despesa,
      opts.aTotals.despesa - opts.bTotals.despesa,
      opts.bTotals.despesa ? ((opts.aTotals.despesa - opts.bTotals.despesa) / Math.abs(opts.bTotals.despesa)) * 100 : 0],
    ["Resultado", opts.aTotals.resultado, opts.bTotals.resultado,
      opts.aTotals.resultado - opts.bTotals.resultado,
      opts.bTotals.resultado ? ((opts.aTotals.resultado - opts.bTotals.resultado) / Math.abs(opts.bTotals.resultado)) * 100 : 0],
    ["Margem %", +opts.aTotals.margem.toFixed(2), +opts.bTotals.margem.toFixed(2),
      +(opts.aTotals.margem - opts.bTotals.margem).toFixed(2), ""],
    ["", "", "", "", ""],
    ["Por grupo", "", "", "", ""],
  ];
  // todos os grupos, na ordem do SCHEMA — o `caixa` («Abaixo da linha») já é o último; nada se exclui (o toggle morreu)
  for (const g of SCHEMA) {
    const a = opts.aGroups[g.id] || 0;
    const b = opts.bGroups[g.id] || 0;
    const diff = a - b;
    const pct = b !== 0 ? (diff / Math.abs(b)) * 100 : a !== 0 ? 100 : 0;
    rows.push([g.label, a, b, diff, +pct.toFixed(2)]);
  }
  return rows;
}

// ============== Projeção ==============

export function buildProjectionRows(
  rows: { month: string; Receita: number; Despesa: number; Amortizacao?: number; isProj: boolean }[],
) {
  const temAmort = rows.some((r) => (r.Amortizacao ?? 0) > 0);
  // «Abaixo da linha»: o nome da coluna na tela da Projeção e do grupo `caixa` do SCHEMA — a coluna soma
  // amortização da simulação, principal, amortização extra e CAPEX, não só amortização (leva 2e).
  const out: (string | number)[][] = [
    temAmort
      ? ["Mês", "Receita", "Despesa", "Resultado", "Abaixo da linha", "Status"]
      : ["Mês", "Receita", "Despesa", "Resultado", "Status"],
  ];
  let r = 0, d = 0, a = 0;
  for (const row of rows) {
    const base = [row.month, row.Receita, row.Despesa, row.Receita - row.Despesa];
    out.push(temAmort
      ? [...base, row.Amortizacao ?? 0, row.isProj ? "Projetado" : "Real"]
      : [...base, row.isProj ? "Projetado" : "Real"]);
    r += row.Receita; d += row.Despesa; a += row.Amortizacao ?? 0;
  }
  out.push(temAmort ? ["TOTAL", r, d, r - d, a, ""] : ["TOTAL", r, d, r - d, ""]);
  return out;
}


// ============== Histórico ==============

export function buildHistoryRows(summaries: { year: number; receita: number; despesa: number; resultado: number; margem: number }[]) {
  const out: (string | number)[][] = [
    ["Ano", "Receita", "Despesa", "Resultado", "Margem %"],
  ];
  let r = 0, d = 0;
  for (const s of summaries) {
    out.push([s.year, s.receita, s.despesa, s.resultado, +s.margem.toFixed(2)]);
    r += s.receita; d += s.despesa;
  }
  out.push(["TOTAL", r, d, r - d, r > 0 ? +(((r - d) / r) * 100).toFixed(2) : 0]);
  return out;
}

// ============== Existing year DRE export ==============

export interface YearExportInput {
  title: string;
  year: number;
  byMonth: Record<number, EntriesMap>;
  customRows?: CustomRowRef[];
  extraLinesByMonth?: Record<number, DreExtraLine[]>;
}

function buildRows(input: YearExportInput) {
  return buildRowsFiltered(
    input.byMonth,
    MONTHS.map((_, i) => i),
    input.year,
    input.customRows ?? [],
    input.extraLinesByMonth ?? {},
  );
}

export async function exportYearXlsx(input: YearExportInput) {
  const XLSX = await import("xlsx");
  const rows = buildRows(input);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const range = XLSX.utils.decode_range(ws["!ref"]!);
  for (let R = 1; R <= range.e.r; R++) {
    for (let C = 1; C <= range.e.c; C++) {
      const ref = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = ws[ref];
      if (cell && typeof cell.v === "number") cell.z = '#,##0.00;[Red](#,##0.00);"-"';
    }
  }
  ws["!cols"] = [{ wch: 38 }, ...Array(12).fill({ wch: 13 }), { wch: 15 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `DRE ${input.year}`);
  XLSX.writeFile(wb, `${input.title.replace(/\s+/g, "_")}_${input.year}.xlsx`);
}

export async function exportYearPdf(input: YearExportInput) {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, opts: unknown) => void }).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`${input.title} — DRE ${input.year}`, 40, 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`gerado em ${new Date().toLocaleDateString("pt-BR")}`, 40, 52);

  const rows = buildRows(input);
  const head = [rows[0]];
  const body = rows.slice(1).map((r) =>
    r.map((c, i) => {
      if (i === 0 || c === "" || typeof c !== "number") return c as string;
      return c.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }),
  );
  autoTable(doc, {
    head, body, startY: 70,
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [35, 35, 45], textColor: 240 },
    columnStyles: { 0: { cellWidth: 200, halign: "left" } },
    didParseCell: didParseCellDre,
  });
  doc.save(`${input.title.replace(/\s+/g, "_")}_${input.year}.pdf`);
}

// ============== Multi-year / month-filtered DRE export ==============

export interface DreMultiInput {
  title: string;
  subtitle?: string;
  fileBase: string; // without extension
  years: {
    year: number;
    byMonth: Record<number, EntriesMap>;
    months: number[];
    customRows?: CustomRowRef[];
    extraLinesByMonth?: Record<number, DreExtraLine[]>;
  }[];
}

function customActive(cr: CustomRowRef, year: number, month: number) {
  if (cr.active_until_year == null || cr.active_until_month == null) return true;
  if (year < cr.active_until_year) return true;
  if (year > cr.active_until_year) return false;
  return month <= cr.active_until_month;
}

/**
 * As linhas da DRE exportada: os grupos de RESULTADO na ordem do SCHEMA, com os subtotais da escada
 * («Receita Líquida», «Margem de Contribuição», «EBITDA», «EBIT», «RESULTADO LÍQUIDO») entre eles, e o
 * grupo `caixa` («Abaixo da linha») DEPOIS do resultado — movimenta caixa, nunca entra no resultado.
 */
function buildRowsFiltered(
  byMonth: Record<number, EntriesMap>,
  months: number[],
  year: number,
  customRows: CustomRowRef[] = [],
  extraLinesByMonth: Record<number, DreExtraLine[]> = {},
) {
  const header = ["Linha", ...months.map((m) => MONTHS[m]), "Total"];
  const rows: (string | number)[][] = [header];
  // a escada de cada mês, calculada uma vez — os subtotais entre grupos saem daqui
  const calcs = months.map((m) => calcMonth(byMonth[m] || {}, m, activeCustomRows(customRows, year, m)));

  const pushGrupo = (g: DreGroup) => {
    rows.push([g.label.toUpperCase(), ...Array(months.length + 1).fill("")]);
    const sinal = sinalDoGrupo(g);
    // Fixed SCHEMA rows
    for (const r of g.rows) {
      const vals: number[] = [];
      for (const m of months) {
        if (r.onlyMonths !== undefined && !r.onlyMonths.includes(m)) { vals.push(0); continue; }
        vals.push((byMonth[m] || {})[r.id] || 0);
      }
      const sum = vals.reduce((a, b) => a + b, 0);
      if (sum === 0) continue;
      const s = r.entrada ? inverter(sinal) : sinal; // linha de entrada num grupo de saída (rendimentos, aportes) sai com sinal contrário
      rows.push([r.name, ...vals.map((v) => comSinal(v, s)), comSinal(sum, s)]);
    }
    // Custom rows in this group
    for (const cr of customRows.filter((c) => c.group_id === g.id)) {
      const vals: number[] = [];
      for (const m of months) {
        if (!customActive(cr, year, m)) { vals.push(0); continue; }
        vals.push((byMonth[m] || {})[cr.id] || 0);
      }
      const sum = vals.reduce((a, b) => a + b, 0);
      if (sum === 0) continue;
      rows.push([cr.name, ...vals.map((v) => comSinal(v, sinal)), comSinal(sum, sinal)]);
    }
    // Group-kind extras (avulsas/parceladas): aggregate per label across selected months
    const labels = new Map<string, number[]>();
    const monthIdx = new Map(months.map((m, i) => [m, i] as const));
    for (const m of months) {
      const lines = (extraLinesByMonth[m] || []).filter((l) => l.groupId === g.id);
      for (const line of lines) {
        if (!labels.has(line.label)) labels.set(line.label, months.map(() => 0));
        const arr = labels.get(line.label)!;
        arr[monthIdx.get(m)!] += line.value;
      }
    }
    for (const [label, vals] of labels) {
      const sum = vals.reduce((a, b) => a + b, 0);
      if (sum === 0) continue;
      rows.push([label, ...vals.map((v) => comSinal(v, sinal)), comSinal(sum, sinal)]);
    }
    // Subtotal via sumGroup (includes __g_ extras + customRows; já aplica o `entrada` das linhas)
    const subtotals: number[] = [];
    for (const m of months) {
      const s = sumGroup(g, byMonth[m] || {}, m, activeCustomRows(customRows, year, m));
      subtotals.push(comSinal(s, sinal));
    }
    rows.push([`Subtotal — ${g.label}`, ...subtotals, subtotals.reduce((a, b) => a + b, 0)]);
  };

  const pushEscada = (label: string, campo: Exclude<keyof MonthSummary, "byGroup">) => {
    const vals = calcs.map((c) => c[campo]);
    rows.push([label, ...vals, vals.reduce((a, b) => a + b, 0)]);
  };

  // o subtotal da escada fecha depois do ÚLTIMO grupo de cada papel (os fixos são cinco grupos seguidos)
  const ultimoDoPapel = new Map<Papel, number>();
  GRUPOS_RESULTADO.forEach((g, i) => ultimoDoPapel.set(g.papel, i));
  GRUPOS_RESULTADO.forEach((g, i) => {
    pushGrupo(g);
    const sub = SUBTOTAL_APOS_PAPEL[g.papel];
    if (sub && ultimoDoPapel.get(g.papel) === i) pushEscada(sub.label, sub.campo);
  });
  // «Abaixo da linha» depois do resultado
  for (const g of SCHEMA) if (g.papel === "caixa") pushGrupo(g);
  return rows;
}

export async function exportDreMultiXlsx(input: DreMultiInput) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();
  for (const y of input.years) {
    if (y.months.length === 0) continue;
    const rows = buildRowsFiltered(y.byMonth, y.months, y.year, y.customRows ?? [], y.extraLinesByMonth ?? {});
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const range = XLSX.utils.decode_range(ws["!ref"]!);
    for (let R = 1; R <= range.e.r; R++) {
      for (let C = 1; C <= range.e.c; C++) {
        const ref = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = ws[ref];
        if (cell && typeof cell.v === "number") cell.z = '#,##0.00;[Red](#,##0.00);"-"';
      }
    }
    ws["!cols"] = [{ wch: 38 }, ...Array(y.months.length).fill({ wch: 13 }), { wch: 15 }];
    let name = `DRE ${y.year}`.slice(0, 31);
    let suf = 1;
    const base = name;
    while (used.has(name)) name = `${base.slice(0, 28)}_${++suf}`;
    used.add(name);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  XLSX.writeFile(wb, `${input.fileBase}.xlsx`);
}

export async function exportDreMultiPdf(input: DreMultiInput) {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, opts: unknown) => void }).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  let firstPage = true;
  for (const y of input.years) {
    if (y.months.length === 0) continue;
    if (!firstPage) doc.addPage();
    firstPage = false;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(`${input.title} — DRE ${y.year}`, 40, 36);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(120);
    const sub = [input.subtitle, `gerado em ${new Date().toLocaleDateString("pt-BR")}`].filter(Boolean).join(" · ");
    doc.text(sub, 40, 52);
    doc.setTextColor(0);

    const rows = buildRowsFiltered(y.byMonth, y.months, y.year, y.customRows ?? [], y.extraLinesByMonth ?? {});
    const head = [rows[0]];
    const body = rows.slice(1).map((r) =>
      r.map((c, i) => {
        if (i === 0 || c === "" || typeof c !== "number") return c as string;
        return c.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }),
    );
    autoTable(doc, {
      head, body, startY: 70,
      styles: { fontSize: 7, cellPadding: 3 },
      headStyles: { fillColor: [35, 35, 45], textColor: 240 },
      columnStyles: { 0: { cellWidth: 200, halign: "left" } },
      didParseCell: didParseCellDre,
    });
  }
  doc.save(`${input.fileBase}.pdf`);
}

// ============== Investor summary sections builder ==============

export function buildInvestorSummarySections(input: {
  months: { year: number; month: number; byMonth: EntriesMap; customRows?: CustomRowRef[] }[];
}): SummarySection[] {
  let receita = 0, receitaLiquida = 0, despesa = 0, resultado = 0;
  for (const m of input.months) {
    const c = calcMonth(m.byMonth, m.month, activeCustomRows(m.customRows, m.year, m.month));
    receita += c.receitaBruta;
    receitaLiquida += c.receitaLiquida;
    despesa += c.despesaTotal;
    resultado += c.resultado;
  }
  // margem do período sobre a receita LÍQUIDA (D4): `c.margem` é de UM mês e não se soma — num mês só dá o mesmo número
  const margem = receitaLiquida > 0 ? (resultado / receitaLiquida) * 100 : 0;

  // KPIs snapshot: use last selected month (point-in-time metrics)
  const last = input.months[input.months.length - 1]?.byMonth ?? {};
  const num = (k: string) => Number(last[k] || 0);
  const ativos = num("kpi_ativos");
  const inad = num("kpi_inadimplentes");
  const adimp = Math.max(0, ativos - inad);
  const inadPct = ativos > 0 ? (inad / ativos) * 100 : 0;
  const personais = num("kpi_personais");
  const gp = num("kpi_checkins_gp");
  const tp = num("kpi_checkins_tp");
  const avulsos = num("kpi_avulsos");

  // Sum check-ins across selected months
  let gpSum = 0, tpSum = 0;
  for (const m of input.months) {
    gpSum += Number(m.byMonth["kpi_checkins_gp"] || 0);
    tpSum += Number(m.byMonth["kpi_checkins_tp"] || 0);
  }
  void gp; void tp;

  return [
    {
      title: "Resultado do período",
      columns: ["Indicador", "Valor"],
      rows: [
        ["Faturamento", Math.round(receita)],
        ["Despesa total", Math.round(despesa)],
        ["Resultado líquido", Math.round(resultado)],
        ["Margem %", `${margem.toFixed(1)}%`],
      ],
    },
    {
      title: "Indicadores da unidade",
      columns: ["Indicador", "Valor"],
      rows: [
        ["Alunos ativos", ativos.toLocaleString("pt-BR")],
        ["Adimplentes", adimp.toLocaleString("pt-BR")],
        ["Inadimplência", `${inadPct.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`],
        ["Planos personais", personais.toLocaleString("pt-BR")],
        ["Planos avulsos", avulsos > 0 ? avulsos.toLocaleString("pt-BR") : "—"],
        ["Check-ins GymPass (período)", gpSum.toLocaleString("pt-BR")],
        ["Check-ins Totalpass (período)", tpSum.toLocaleString("pt-BR")],
        ["Total check-ins (período)", (gpSum + tpSum).toLocaleString("pt-BR")],
      ],
    },
  ];
}
