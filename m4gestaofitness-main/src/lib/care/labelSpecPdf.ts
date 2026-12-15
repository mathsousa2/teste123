import { jsPDF } from "jspdf";
import { LABEL_MODE_INFO, type LabelColorMode } from "@/lib/care/labelColors";

const AMBER: [number, number, number] = [240, 168, 48];
const DARK: [number, number, number] = [26, 24, 21];
const GREY: [number, number, number] = [120, 114, 104];
const LINE: [number, number, number] = [214, 209, 200];
const AMBER_SOFT: [number, number, number] = [253, 240, 216];

async function downscalePng(dataUrl: string, maxWidth: number): Promise<string> {
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("img"));
    img.src = dataUrl;
  });
  if (img.width <= maxWidth) return dataUrl;
  const ratio = maxWidth / img.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * ratio);
  canvas.height = Math.round(img.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export async function generateLabelSpecPdf(args: {
  mode: LabelColorMode;
  unitCode: string;
  unitName: string;
  total: number;
  bleedMm: number;
  sampleLabelPngDataUrl: string | null;
}): Promise<Blob> {
  const { mode, unitCode, unitName, total, bleedMm, sampleLabelPngDataUrl } = args;
  const info = LABEL_MODE_INFO[mode];

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const PW = 210;
  const M = 18;
  const CW = PW - 2 * M;
  let y = M;

  const dateStr = new Date().toLocaleDateString("pt-BR");

  const ensure = (needed: number) => {
    if (y + needed > 297 - M - 10) {
      doc.addPage();
      y = M;
    }
  };

  const sectionTitle = (t: string) => {
    ensure(14);
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...DARK);
    doc.text(t, M, y);
    y += 2;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(M, y, M + CW, y);
    y += 5;
  };

  const kv = (label: string, value: string, width = CW) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(value, width - 52);
    ensure(lines.length * 4.6 + 2);
    doc.setTextColor(...GREY);
    doc.text(label, M, y);
    doc.setTextColor(...DARK);
    doc.text(lines, M + 50, y);
    y += lines.length * 4.6 + 1.6;
  };

  const bullet = (text: string, width = CW) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(text, width - 5);
    ensure(lines.length * 4.6 + 2);
    doc.setTextColor(...GREY);
    doc.text("-", M, y);
    doc.setTextColor(...DARK);
    doc.text(lines, M + 5, y);
    y += lines.length * 4.6 + 1.4;
  };

  const highlight = (text: string, width = CW) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(text, width - 10);
    const h = lines.length * 4.6 + 5;
    ensure(h + 3);
    doc.setFillColor(...AMBER_SOFT);
    doc.rect(M, y - 4, width, h, "F");
    doc.setDrawColor(...AMBER);
    doc.setLineWidth(0.6);
    doc.line(M, y - 4, M, y - 4 + h);
    doc.setTextColor(...DARK);
    doc.text(lines, M + 4, y);
    y += h;
  };

  // 1. Cabeçalho
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...DARK);
  doc.text("M4 ", M, y + 6);
  const wM4 = doc.getTextWidth("M4 ");
  doc.setTextColor(...AMBER);
  doc.text("Care", M + wM4, y + 6);
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GREY);
  doc.text("Especificação para impressão — etiqueta de identificação de equipamento", M, y);
  y += 6;
  doc.setDrawColor(...AMBER);
  doc.setLineWidth(0.8);
  doc.line(M, y, M + CW, y);
  y += 6;

  // 2. Este arquivo
  sectionTitle("Este arquivo");
  kv("Unidade", unitName ? `${unitName} (${unitCode})` : unitCode);
  kv("Quantidade de etiquetas", String(total));
  kv("Modo de cor", `${info.titulo} — ${info.resumo}`);
  kv("Data de geração", dateStr);

  // 3. Formato
  sectionTitle("Formato");
  kv("Tamanho final", "55 × 80 mm");
  kv("Cantos arredondados", "raio 5,4 mm");
  kv(
    "Sangria",
    bleedMm > 0
      ? `${bleedMm} mm em cada borda, acompanhando o contorno arredondado (raio ${5.4 + bleedMm} mm) e na cor da moldura (âmbar) — assim um desvio da faca nunca revela fundo preto fora da moldura, arquivo ${55 + 2 * bleedMm} × ${80 + 2 * bleedMm} mm`
      : "sem sangria — corte manual",
  );
  kv("Arquivo de cada etiqueta", "PDF, um por etiqueta, com a arte em 61 × 86 mm");
  kv(
    "Página do PDF",
    "61 × 86 mm — a arte com a sangria, sem margem extra",
  );
  kv("Material sugerido", "vinil adesivo branco");
  kv(
    "Corte",
    "kiss-cut no contorno arredondado de 55 × 80 mm, raio 5,4 mm — o caminho de faca vem desenhado no arquivo, em magenta 100%, fora do que deve ser impresso",
  );
  kv("Tipografia", 'Poppins (700 no número, 600 no nome e no "Care")');

  // 4. Cores
  sectionTitle("Cores");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...DARK);
  ensure(8);
  doc.text(info.titulo, M, y);
  y += 5.5;
  for (const s of info.specs) {
    if (/sangria/i.test(s)) continue; // já informado no bloco Formato
    const isDupla = mode === "pantone" && /dupla passagem/i.test(s);
    if (isDupla) highlight(s);
    else bullet(s);
  }

  // 5. QR Code e dados variáveis
  sectionTitle("QR Code e dados variáveis");
  bullet("Cada etiqueta tem um QR único que aponta para a ficha da máquina.");
  bullet("Correção de erro nível M.");
  bullet("Não reduzir a zona de silêncio (margem branca ao redor do QR).");
  bullet("Não arredondar, estilizar nem inverter os módulos do QR.");
  highlight(
    "Número, nome e QR mudam a cada etiqueta: a impressão precisa ser de DADOS VARIÁVEIS. Serigrafia normalmente não faz dados variáveis — confirmar o processo antes de fechar a tiragem.",
  );

  // 6. Antes de rodar a tiragem
  ensure(30);
  sectionTitle("Antes de rodar a tiragem");
  bullet("Enviar prova impressa no material definitivo (vinil adesivo branco) para aprovação.");
  if (mode === "pantone") {
    bullet(
      "A prova deve sair já com o preto em dupla passagem; caso contrário a cor avaliada será a errada.",
    );
  }
  bullet("Conferir leitura do QR com celular na prova impressa antes de liberar a produção.");

  // 7. Referência visual
  if (sampleLabelPngDataUrl) {
    ensure(115);
    sectionTitle("Referência visual");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...GREY);
    doc.text(
      "Impressa em tamanho real (1:1). Meça na folha para conferir a escala antes de rodar.",
      M,
      y,
    );
    y += 7;

    const iw = 55 + 2 * bleedMm;
    const ih = 80 + 2 * bleedMm;
    const imgTop = y;
    try {
      const small = await downscalePng(sampleLabelPngDataUrl, 720);
      doc.addImage(small, "PNG", M, imgTop, iw, ih, undefined, "FAST");
    } catch {
      /* ignora imagem inválida */
    }

    // Legenda lateral
    const lx = M + 70;
    let ly = imgTop + 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...DARK);
    doc.text("Medidas", lx, ly);
    ly += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...GREY);
    const medidas =
      bleedMm > 0
        ? [
            `Arte com sangria: ${55 + 2 * bleedMm} × ${80 + 2 * bleedMm} mm`,
            "Corte final: 55 × 80 mm",
            `Sangria: ${bleedMm} mm por borda`,
            "Página do PDF: 61 × 86 mm",
            "Cantos: raio 5,4 mm",
          ]
        : [
            "Arte: 55 × 80 mm",
            "Corte final: 55 × 80 mm",
            "Página do PDF: 61 × 86 mm",
            "Cantos: raio 5,4 mm",
          ];
    for (const m of medidas) {
      doc.text(m, lx, ly);
      ly += 5;
    }

    y = imgTop + ih + 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GREY);
    doc.text("Exemplo — o número, o nome e o QR mudam a cada etiqueta.", M, y);
    y += 6;
  }


  // 8. Rodapé
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(M, 297 - M + 2, M + CW, 297 - M + 2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GREY);
    doc.text("M4 Gestão Fitness", M, 297 - M + 6);
    doc.text(dateStr, M + CW, 297 - M + 6, { align: "right" });
  }

  return doc.output("blob");
}
