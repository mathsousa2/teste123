/**
 * PDF DO PLANO DE AMORTIZAÇÃO — o documento que sai da mão do Gustavo para os
 * SÓCIOS e para INVESTIDORES.
 *
 * O leitor não conhece o vocabulário do Finance e não vai perguntar. Ele tem
 * três perguntas, nesta ordem: quando isso acaba, quanto está me custando,
 * quanto volta pra mim. O documento responde nessa ordem e só depois mostra a
 * mecânica. Tabela longa é ANEXO: vinte e quatro linhas na segunda página
 * afogam a mensagem.
 *
 * Nenhum número nasce aqui: o bloco de resultado vem de `resumoQuitacao()` e o
 * resto vem do `SimResult` do motor.
 *
 * NÃO ENTRA: parte de cada sócio. Os oito contratos estão cadastrados com
 * titular Rio das Pedras, inclusive os dois de Aricanduva — número por sócio
 * sairia errado, e errado num documento de investidor é pior do que ausente.
 */
import { fmtBRL, MONTHS } from "@/lib/finance/schema";
import {
  rotuloQuitados,
  type SimResult,
  type OrdemAtaque,
  type ResumoQuitacao,
} from "@/lib/finance/amortizacaoSim";
import { PORQUE_ESSA_ORDEM, AVISO_PROJECAO } from "@/lib/finance/planoAmortizacaoTexto";
import { planoInvestidor, PONTEIRO_ANEXO_C } from "@/lib/finance/planoInvestidorTexto";
import { agruparPorContrato } from "@/lib/finance/planoMatriz";
import { nomeArquivoPlano } from "@/lib/finance/planoExportNome";
import { PDF, type Rgb } from "@/lib/finance/pdfCores";

/** Positivo (economia) sai no azul do Contas — o verde agora é a cor do módulo. */
const POSITIVO = PDF.positivo;

const mes = (y: number | null, m: number | null) =>
  y === null || m === null ? "—" : `${MONTHS[m]}/${y}`;

type Doc = {
  internal: { pageSize: { getWidth: () => number; getHeight: () => number } };
  addPage: (f?: string, o?: string) => void;
  setPage: (n: number) => void;
  getNumberOfPages: () => number;
  setFont: (f: string, s?: string) => void;
  setFontSize: (n: number) => void;
  setTextColor: (...a: number[]) => void;
  setDrawColor: (...a: number[]) => void;
  setLineWidth: (n: number) => void;
  line: (a: number, b: number, c: number, d: number) => void;
  text: (t: string, x: number, y: number, o?: unknown) => void;
  splitTextToSize: (t: string, w: number) => string[];
  save: (n: string) => void;
  lastAutoTable: { finalY: number };
};

/** Monta o documento (sem baixar) — usado pelo export e pela conferência visual. */
export async function construirPlanoPdf(opts: {
  unidade: string;
  criterioLabel: string;
  ordem: OrdemAtaque;
  parametros: string[];
  sim: SimResult;
  semAmort: SimResult;
  /** o título resgatado volta ao orçamento neste cenário (afeta a ressalva) */
  reinvestirCapitalizacao?: boolean;
  /** resumo da quitação — traz capitalização, economia líquida e a escada */
  resumo?: ResumoQuitacao | null;
}) {
  const [{ default: jsPDF }, autoMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = (autoMod as unknown as { default: (doc: unknown, o: unknown) => void }).default;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" }) as unknown as Doc;
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  let y = 44;

  const quebra = (limite = 760) => {
    if (y > limite) {
      doc.addPage();
      y = 44;
    }
  };
  const paragrafo = (txt: string, size = 9, cor: Rgb = PDF.texto, larg = W - M * 2) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...cor);
    for (const l of doc.splitTextToSize(txt, larg)) {
      quebra();
      doc.text(l, M, y);
      y += size + 2.5;
    }
  };
  const secao = (titulo: string) => {
    quebra(720);
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...PDF.marinho);
    doc.text(titulo, M, y);
    y += 15;
  };
  const linha = (rotulo: string, valor: string, destaque = false, verde = false) => {
    quebra();
    doc.setFont("helvetica", destaque ? "bold" : "normal");
    doc.setFontSize(destaque ? 10 : 9.5);
    doc.setTextColor(...(destaque ? PDF.marinho : PDF.texto));
    doc.text(rotulo, M, y);
    if (verde) doc.setTextColor(...POSITIVO);
    doc.text(valor, W - M, y, { align: "right" });
    doc.setTextColor(...PDF.marinho);
    y += destaque ? 16 : 14;
  };

  // ---------------- Cabeçalho ----------------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...PDF.tinta);
  doc.text("M4 Contas — Plano de amortização", M, y);
  doc.setTextColor(...PDF.texto);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  y += 15;
  doc.text(`${opts.unidade} · gerado em ${new Date().toLocaleString("pt-BR")}`, M, y);
  y += 12;
  doc.text(`Objetivo: ${opts.criterioLabel}`, M, y);
  y += 12;
  for (const p of opts.parametros) {
    doc.text(p, M, y);
    y += 12;
  }

  const bloco = opts.resumo
    ? planoInvestidor(opts.resumo, { reinvestirCapitalizacao: opts.reinvestirCapitalizacao })
    : null;

  // ---------------- Primeira dobra: A RESPOSTA ----------------
  y += 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...PDF.marinho);
  if (bloco) {
    doc.text(bloco.resposta.manchete, M, y);
    y += 20;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...PDF.texto);
    doc.text(bloco.resposta.apoio, M, y);
    y += 10;
  } else {
    const n = opts.sim.meses.length;
    doc.text(`A dívida acaba em ${mes(opts.sim.fimYear, opts.sim.fimMonth)}`, M, y);
    y += 20;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...PDF.texto);
    doc.text(
      `Em vez de ${mes(opts.semAmort.fimYear, opts.semAmort.fimMonth)} — ${n} ${n === 1 ? "mês" : "meses"} de plano.`,
      M,
      y,
    );
    y += 10;
  }

  if (bloco) {
    // ---------------- O que custa ----------------
    secao(bloco.custa.titulo);
    for (const l of bloco.custa.linhas) linha(l.rotulo, l.valor, l.destaque);
    if (bloco.custa.nota) {
      y += 4;
      paragrafo(bloco.custa.nota);
    }

    // ---------------- O que volta ----------------
    secao(bloco.volta.titulo);
    for (const l of bloco.volta.linhas) {
      // Verde só quando o número é de fato ganho: sinal negativo não vira verde.
      linha(l.rotulo, l.valor, l.destaque, l.destaque === true && !l.valor.startsWith("-"));
    }
    if (bloco.volta.nota) {
      y += 4;
      paragrafo(bloco.volta.nota);
    }

    // ---------------- Escada de liberação de caixa ----------------
    // Sem degraus não há escada: uma tabela só de cabeçalho não diz nada.
    if (bloco.escada.degraus.length) {
      secao(bloco.escada.titulo);
      paragrafo(bloco.escada.nota);
      y += 6;
      autoTable(doc, {
        startY: y,
        head: [
          [
            "Mês",
            "Contrato",
            { content: "Parcela liberada", styles: { halign: "right" } },
            { content: "Acumulado por mês", styles: { halign: "right" } },
          ],
        ],
        body: bloco.escada.degraus.map((d) => [
          d.mes,
          d.ultimo ? `${d.label} — tudo quitado` : d.label,
          d.parcela,
          d.acumulado,
        ]),
        styles: { fontSize: 8.5, cellPadding: 4 },
        headStyles: { fillColor: PDF.acento, textColor: 255 },
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
        margin: { left: M, right: M, bottom: 84 },
      });
      y = doc.lastAutoTable.finalY + 10;
    }
  } else {
    const economia = opts.semAmort.totalPago - opts.sim.totalPago;
    secao("Resultado");
    linha("Total amortizado", fmtBRL(opts.sim.totalAmortizado));
    linha("Total aportado", fmtBRL(opts.sim.totalAportado));
    linha("Economia total", fmtBRL(economia), true, economia > 0);
  }

  // ---------------- Por que essa ordem (texto atual, intocado) ----------------
  secao("Por que essa ordem");
  for (const par of PORQUE_ESSA_ORDEM[opts.ordem]) {
    paragrafo(par);
    y += 5;
  }

  // ---------------- Ressalvas ----------------
  // BLOCO QUE NÃO SE PARTE: duas linhas órfãs numa página quase vazia leem como
  // erro num documento que vai para investidor. Mede antes; se não couber
  // inteiro no que resta da página, vai inteiro para a próxima.
  {
    const larg = W - M * 2 - 12;
    const ressalvas = bloco?.ressalvas ?? [AVISO_PROJECAO];
    const alturas = ressalvas.map((r) => doc.splitTextToSize(r, larg).length * 11 + 6);
    const altura = 27 + alturas.reduce((s, a) => s + a, 0);
    const H0 = doc.internal.pageSize.getHeight();
    if (y + altura > H0 - 70) {
      doc.addPage();
      y = 44;
    }
    secao("Ressalvas");
    for (const r of ressalvas) {
      doc.setDrawColor(...PDF.linha);
      doc.setLineWidth(2);
      const topo = y - 8;
      const antes = y;
      paragrafo(r, 8.5, PDF.muted, larg);
      if (y > antes) doc.line(M - 6, topo, M - 6, y - 10);
      y += 6;
    }
  }

  // ---------------- ANEXOS ----------------
  // Só quebra se as ressalvas não abriram página nova: senão a página das
  // ressalvas ficaria quase vazia — foi exatamente o defeito reportado.
  const H1 = doc.internal.pageSize.getHeight();
  if (y > H1 - 260) {
    doc.addPage();
    y = 44;
  } else {
    y += 18;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...PDF.tinta);
  doc.text("Anexos", M, y);
  y += 8;
  paragrafo(
    "O detalhamento mês a mês fica aqui para quem quiser cavar. A planilha em Excel traz os mesmos dados em formato editável.",
  );

  // Anexo A — o que fazer neste mês, agrupado por contrato
  const m0 = opts.sim.meses[0];
  if (m0 && m0.compras.length) {
    secao(`Anexo A — o que fazer em ${mes(m0.year, m0.month)}`);
    for (const g of agruparPorContrato(m0)) {
      quebra(700);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...PDF.marinho);
      doc.text(
        `${g.label} — ${g.parcelas} ${g.parcelas === 1 ? "parcela" : "parcelas"} — ${fmtBRL(g.custo)}`,
        M,
        y,
      );
      if (g.pedido) {
        // A frase do pedido pode listar dezenas de parcelas: quebra na margem.
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(...PDF.muted);
        for (const l of doc.splitTextToSize(g.pedido, W - M * 2)) {
          y += 11;
          doc.text(l, M, y);
        }
      }

      autoTable(doc, {
        startY: y + 6,
        head: [
          [
            "Parcela",
            "Vencimento",
            { content: "Custo hoje", styles: { halign: "right" } },
            { content: "Desconto", styles: { halign: "right" } },
          ],
        ],
        body: g.compras.map((c) => [
          c.nro ? `${c.nro}${c.prazoMeses ? ` de ${c.prazoMeses}` : ""}` : "—",
          `${c.vencimento.slice(8, 10)}/${c.vencimento.slice(5, 7)}/${c.vencimento.slice(0, 4)}`,
          fmtBRL(c.custo),
          fmtBRL(c.desconto),
        ]),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: PDF.acento, textColor: 255 },
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
        margin: { left: M, right: M, bottom: 84 },
      });
      y = doc.lastAutoTable.finalY + 16;
    }
    quebra(740);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...PDF.marinho);
    doc.text(
      `Total geral: ${fmtBRL(m0.compras.reduce((s, c) => s + c.custo, 0))} em ${m0.compras.length} ${m0.compras.length === 1 ? "parcela" : "parcelas"}`,
      M,
      y,
    );
    y += 14;
    if (m0.sobra > 0.004) {
      paragrafo(
        `Sobra ${fmtBRL(m0.sobra)} que não compra mais nenhuma parcela — entra no orçamento do mês que vem.`,
      );
    }
  }

  // Anexo B — plano completo, mês a mês
  secao("Anexo B — plano completo, mês a mês");
  autoTable(doc, {
    startY: y,
    head: [
      [
        "Mês",
        ...["Parcelas", "Amortizado", "Saída total", "Saldo devedor"].map((t) => ({
          content: t,
          styles: { halign: "right" as const },
        })),
        "Contratos quitados",
      ],
    ],
    body: opts.sim.meses.map((m) => [
      mes(m.year, m.month),
      fmtBRL(m.parcelas),
      fmtBRL(m.amortizacao),
      fmtBRL(m.parcelas + m.amortizacao),
      fmtBRL(m.saldoDevedor),
      rotuloQuitados(m),
    ]),
    styles: { fontSize: 7.5, cellPadding: 3 },
    headStyles: { fillColor: PDF.acento, textColor: 255 },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
    margin: { left: M, right: M, bottom: 84 },
  });
  y = doc.lastAutoTable.finalY + 18;

  // Anexo C — POR CONTRATO: NÃO ENTRA NO PDF.
  // A matriz contrato × mês tem uma coluna por mês do plano. Em A4 retrato ela
  // sai ilegível ("Ago/2 6", célula em duas linhas) e em paisagem continua
  // ilegível — foi renderizado e conferido antes de decidir. Matriz é dado para
  // cavar, e cavar se faz na planilha: aqui fica só o ponteiro.
  secao("Anexo C — por contrato");
  paragrafo(PONTEIRO_ANEXO_C);

  // ---------------- Rodapé em todas as páginas ----------------
  const H = doc.internal.pageSize.getHeight();
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...PDF.muted);
    const linhas = doc.splitTextToSize(AVISO_PROJECAO, W - 140);
    let fy = H - 26 - (linhas.length - 1) * 8;
    for (const l of linhas) {
      doc.text(l, M, fy);
      fy += 8;
    }
    doc.setFont("helvetica", "normal");
    doc.text(`${i}/${total}`, W - M, H - 26, { align: "right" });
  }

  return doc;
}

/** Gera e baixa o PDF do plano. */
export async function exportPlanoPdf(opts: Parameters<typeof construirPlanoPdf>[0]) {
  const doc = await construirPlanoPdf(opts);
  doc.save(nomeArquivoPlano(opts.unidade, "pdf"));
}
