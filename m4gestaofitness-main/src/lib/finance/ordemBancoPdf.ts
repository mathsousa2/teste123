/**
 * PDF DA ORDEM PARA O BANCO — uma página por contrato.
 *
 * Cada página se sustenta sozinha: o Gustavo pode mandar o arquivo inteiro ao
 * gerente ou destacar uma única folha por operação. Por isso a identificação do
 * contrato, as datas e as frases de pedido se repetem em toda página.
 *
 * REGRA DURA: aqui não entra estudo. Nada de critério, desconto, economia,
 * projeção — nem valor em reais. A ordem é POR PARCELA; quem apura é quem cobra.
 * O rodapé do plano (`AVISO_PROJECAO`) NÃO se aplica: aquilo é projeção, isto é
 * pedido. O rodapé daqui é próprio.
 */
import type { PaginaOrdem } from "@/lib/finance/ordemBancoTexto";
import { nomeArquivoOrdem } from "@/lib/finance/ordemBancoTexto";
import { PDF } from "@/lib/finance/pdfCores";


export const RODAPE_ORDEM =
  "Documento de solicitação. A conferência dos valores é do banco, na data do efetivo pagamento.";

export const TITULO_ORDEM = "Ordem de liquidação antecipada parcial";

/** Monta o documento (sem baixar) — usado pelo export e pela conferência visual. */
export async function construirOrdemBancoPdf(paginas: PaginaOrdem[]) {
  const opts = { paginas };
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, o: unknown) => void }).default;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 44;

  opts.paginas.forEach((p, idx) => {
    if (idx > 0) doc.addPage();
    let y = 56;

    // Título
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...PDF.tinta);
    doc.text(TITULO_ORDEM, M, y);
    y += 22;

    // Identificação do contrato
    doc.setTextColor(...PDF.marinho);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(p.titulo, M, y);
    y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF.texto);
    for (const i of p.identificacao) {
      doc.text(`${i.rotulo}: ${i.valor}`, M, y);
      y += 12.5;
    }

    // Emissão e pagamento pretendido
    y += 4;
    doc.setTextColor(...PDF.marinho);
    doc.text(`Emissão: ${p.emissao}`, M, y);
    y += 12.5;
    doc.text(`Pagamento pretendido: ${p.pagamento}`, M, y);
    y += 20;

    // A frase do pedido
    doc.setFontSize(10);
    for (const l of doc.splitTextToSize(p.pedido, W - M * 2 - 6) as string[]) {
      doc.text(l, M, y);
      y += 13;
    }
    y += 8;

    // Tabela: parcela e vencimento APENAS
    // A margem inferior reserva o espaço dos dois blocos de assinatura: se a
    // lista for longa, a tabela quebra de página e os blocos ficam na última.
    autoTable(doc, {
      startY: y,
      head: [["Parcela", "Vencimento"]],
      body: p.parcelas.map((l) => [l.parcela, l.vencimento]),
      styles: { fontSize: 9.5, cellPadding: 5 },
      headStyles: { fillColor: PDF.acento, textColor: 255 },
      columnStyles: { 0: { cellWidth: 140 } },
      margin: { left: M, right: M, bottom: 300 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

    // Apuração e encargos
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF.marinho);
    for (const par of [p.apuracao, p.encargos]) {
      for (const l of doc.splitTextToSize(par, W - M * 2 - 6) as string[]) {
        doc.text(l, M, y);
        y += 12.5;
      }
      y += 8;
    }

    /** Caixa com título e linhas em branco rotuladas. */
    const caixa = (topo: number, altura: number, titulo: string, rotulos: string[]) => {
      doc.setDrawColor(...PDF.linha);
      doc.setLineWidth(0.7);
      doc.rect(M, topo, W - M * 2, altura);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...PDF.texto);
      doc.text(titulo, M + 12, topo + 18);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...PDF.muted);
      doc.setLineWidth(0.5);
      // O rótulo fica ABAIXO da linha, então a última precisa de folga até a
      // borda: sem isso "Assinatura" encosta no traço da caixa.
      const passo = (altura - 34 - 14) / rotulos.length;
      rotulos.forEach((r, i) => {
        const ly = topo + 34 + passo * (i + 1) - 12;
        doc.line(M + 12, ly, W - M - 12, ly);
        doc.text(r, M + 12, ly + 10);
      });
    };

    // Quem está pedindo — em branco, para assinar à mão.
    const alturaSolicitante = 152;
    const alturaProtocolo = 104;
    const topoSolic = Math.max(y + 10, H - 60 - alturaProtocolo - 14 - alturaSolicitante);
    caixa(topoSolic, alturaSolicitante, p.solicitante, p.camposSolicitante);

    // Bloco em branco para o protocolo do banco
    caixa(topoSolic + alturaSolicitante + 14, alturaProtocolo, p.protocolo, [
      "Data e hora do recebimento",
      "Nome, matrícula e assinatura",
    ]);
  });

  // Rodapé PRÓPRIO — a ordem não é projeção.
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF.muted);
    doc.text(RODAPE_ORDEM, M, H - 26);
    doc.setFont("helvetica", "normal");
    doc.text(`${i}/${total}`, W - M, H - 26, { align: "right" });
  }
  return doc;
}

/** Gera e baixa o PDF. Uma página por contrato, na ordem recebida. */
export async function exportOrdemBancoPdf(opts: { unidade: string; paginas: PaginaOrdem[] }) {
  const doc = await construirOrdemBancoPdf(opts.paginas);
  doc.save(nomeArquivoOrdem(opts.unidade));
}
