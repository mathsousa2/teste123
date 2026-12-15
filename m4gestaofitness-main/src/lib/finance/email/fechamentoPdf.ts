/**
 * PDF do fechamento do mês — um documento por sócio, anexado ao e-mail.
 * Roda no navegador (jsPDF + autotable), o mesmo motor de `exportRowsPdf`
 * em `src/lib/finance/export-data.ts`, usado na exportação da Projeção.
 */
import { fmtBRL } from "@/lib/finance/schema";
import { PDF } from "@/lib/finance/pdfCores";

const RODAPE = "M4 Contas — documento gerado automaticamente. Confidencial.";

export interface PdfLinha { nome: string; valor: number }
export interface PdfGrupo { id: string; label: string; sign: 1 | -1; total: number; linhas: PdfLinha[] }

export interface PdfDivida {
  contratos: number;
  saldoTotal: number;
  aPagarTotal: number;
  jurosFuturos: number;
  custoMedioAm: number;
  proximaQuitacao: string | null;
}

export interface FechamentoPdfData {
  unidade: string;
  mesLabel: string;
  faturamento: number;
  despesa: number;
  resultado: number;
  margem: number;
  grupos: PdfGrupo[];
  divida: PdfDivida | null;
}

export interface SocioPdf {
  nome: string;
  participacaoPct: number;
  participacaoValor: number;
}

/** "Rio das Pedras" -> "RioDasPedras" (sem acento, sem espaço). */
function slugArquivo(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

export function nomeArquivoFechamento(opts: {
  unidade: string;
  year: number;
  /** 0-indexed */
  month: number;
  nomeSocio: string;
}): string {
  const mm = String(opts.month + 1).padStart(2, "0");
  const primeiro = opts.nomeSocio.trim().split(/\s+/)[0] || "Socio";
  return `M4Contas_${slugArquivo(opts.unidade)}_${opts.year}-${mm}_${slugArquivo(primeiro)}.pdf`;
}

type Doc = {
  internal: { pageSize: { getWidth: () => number; getHeight: () => number }; getNumberOfPages: () => number };
  setFont: (f: string, s?: string) => void;
  setFontSize: (n: number) => void;
  setTextColor: (r: number, g?: number, b?: number) => void;
  setDrawColor: (r: number, g?: number, b?: number) => void;
  setFillColor: (r: number, g?: number, b?: number) => void;
  text: (t: string, x: number, y: number, o?: unknown) => void;
  rect: (x: number, y: number, w: number, h: number, s?: string) => void;
  line: (x1: number, y1: number, x2: number, y2: number) => void;
  addPage: () => void;
  setPage: (n: number) => void;
  output: (t: string) => string;
};

/** Monta o documento e devolve o PDF em base64 puro (sem data-url). */
export async function gerarFechamentoPdf(
  dados: FechamentoPdfData,
  socio: SocioPdf,
): Promise<string> {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as {
    default: (doc: unknown, opts: Record<string, unknown>) => void;
  }).default;

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" }) as unknown as Doc;
  const W = doc.internal.pageSize.getWidth();
  const M = 40;

  // ---------- 1) Cabeçalho ----------
  doc.setFillColor(...PDF.acento);
  doc.rect(0, 0, W, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...PDF.marinho);
  doc.text("M4 Contas", M, 44);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...PDF.muted);
  doc.text("Fechamento do mês", M + 92, 44);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...PDF.marinho);
  doc.text(`${dados.unidade} — ${dados.mesLabel}`, M, 68);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...PDF.muted);
  doc.text(
    `Gerado em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`,
    M,
    84,
  );

  // ---------- 2) Resumo ----------
  autoTable(doc, {
    startY: 100,
    head: [["Resumo do mês", "Valor"]],
    body: [
      ["Faturamento", fmtBRL(dados.faturamento)],
      ["Despesa total", fmtBRL(dados.despesa)],
      ["Resultado líquido", fmtBRL(dados.resultado)],
      ["Margem", `${dados.margem.toFixed(1)}%`],
    ],
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: PDF.acento, textColor: 255 },
    columnStyles: { 1: { halign: "right" } },
    margin: { left: M, right: M },
  });

  // ---------- 3) DRE completo ----------
  const body: (string | number)[][] = [];
  const boldRows: number[] = [];
  for (const g of dados.grupos) {
    boldRows.push(body.length);
    body.push([g.label, fmtBRL(g.total)]);
    for (const l of g.linhas) body.push([`    ${l.nome}`, fmtBRL(l.valor)]);
  }
  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20,
    head: [["DRE do mês", "Valor"]],
    body,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: PDF.acento, textColor: 255 },
    columnStyles: { 1: { halign: "right", cellWidth: 110 } },
    margin: { left: M, right: M },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    didParseCell: (d: any) => {
      if (d.section === "body" && boldRows.includes(d.row.index)) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = PDF.creme;
      }
    },
  });

  // ---------- 4) Posição da dívida ----------
  const d = dados.divida;
  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20,
    head: [["Posição da dívida da unidade", "Valor"]],
    body: d && d.contratos > 0
      ? [
          ["Contratos ativos", String(d.contratos)],
          ["Saldo devedor total", fmtBRL(d.saldoTotal)],
          ["Total a pagar até o fim", fmtBRL(d.aPagarTotal)],
          ["Juros futuros embutidos", fmtBRL(d.jurosFuturos)],
          ["Custo médio ponderado (a.m.)", `${d.custoMedioAm.toFixed(2)}%`],
          [
            "Próxima quitação",
            d.proximaQuitacao
              ? new Date(`${String(d.proximaQuitacao).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR")
              : "—",
          ],
        ]
      : [["Sem financiamentos ativos nesta unidade", "—"]],
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: PDF.acento, textColor: 255 },
    columnStyles: { 1: { halign: "right" } },
    margin: { left: M, right: M },
  });

  // ---------- 5) Última página: a parte do sócio ----------
  doc.addPage();
  doc.setFillColor(...PDF.acento);
  doc.rect(0, 0, W, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...PDF.marinho);
  doc.text("A sua parte", M, 56);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF.muted);
  doc.text(`${dados.unidade} — ${dados.mesLabel}`, M, 74);

  doc.setDrawColor(...PDF.linha);
  doc.setFillColor(...PDF.creme);
  doc.rect(M, 96, W - M * 2, 150, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...PDF.marinho);
  doc.text(socio.nome, M + 22, 128);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...PDF.muted);
  doc.text("Participação", M + 22, 152);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...PDF.marinho);
  doc.text(`${socio.participacaoPct.toLocaleString("pt-BR")}%`, M + 22, 172);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...PDF.muted);
  doc.text("Resultado correspondente", M + 22, 198);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...(socio.participacaoValor < 0 ? PDF.negativo : PDF.positivo));
  doc.text(fmtBRL(socio.participacaoValor), M + 22, 226);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF.muted);
  doc.text(
    `Cálculo: resultado líquido do mês (${fmtBRL(dados.resultado)}) × ${socio.participacaoPct.toLocaleString("pt-BR")}%.`,
    M,
    272,
  );

  // ---------- 6) Rodapé em todas as páginas ----------
  const total = doc.internal.getNumberOfPages();
  const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...PDF.linha);
    doc.line(M, H - 40, W - M, H - 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF.muted);
    doc.text(RODAPE, M, H - 26);
    doc.text(`${i}/${total}`, W - M, H - 26, { align: "right" });
  }

  return doc.output("datauristring").split(",")[1] ?? "";
}

/** Abre/baixa o PDF no navegador (botão de prévia). */
export async function baixarFechamentoPdf(
  dados: FechamentoPdfData,
  socio: SocioPdf,
  filename: string,
): Promise<void> {
  const base64 = await gerarFechamentoPdf(dados, socio);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
