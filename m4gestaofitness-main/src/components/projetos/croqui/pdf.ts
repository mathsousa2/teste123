// «Baixar PDF» do croqui (Gustavo, 17/10: «quando eu baixo o croqui pelo iPhone buga/corta/pula
// páginas»). O «Imprimir» depende do navegador: o Safari do iPhone ignora o @page A3 deitado e
// imprime em A4 em pé, cortando a folha. Aqui o PDF é montado na própria página, igual em qualquer
// aparelho: cada .croqui-folha vira uma página A3 deitada — o desenho (o SVG da folha, passado a
// imagem em alta) à esquerda e, à direita, o título, as tabelas e o carimbo lidos do próprio DOM.

/** A cor do papel das folhas (PAPEL em pecas.tsx; repetida aqui para não importar de volta quem nos importa). */
const PAPEL = "#f7f3ea";
/** A3 deitado, em mm. */
const PAG = { w: 420, h: 297, margem: 8, lado: 95, vao: 6 };
/** Largura em px do desenho rasterizado (abaixo do limite de canvas do iPhone). */
const PX = 2600;

// a fonte padrão do jsPDF é WinAnsi: fica de fora o que não existe nela
const limpar = (t: string) =>
  t
    .replace(/−/g, "-")
    .replace(/≈/g, "~")
    .replace(/[▽■►◄⚠️️]/g, "")
    .replace(/\s+/g, " ")
    .trim();

async function svgEmImagem(svg: SVGSVGElement): Promise<{ url: string; w: number; h: number }> {
  const vb = svg.viewBox.baseVal;
  const w = PX;
  const h = Math.round((PX * vb.height) / vb.width);
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copia.setAttribute("width", String(w));
  copia.setAttribute("height", String(h));
  copia.removeAttribute("class");
  copia.setAttribute("font-family", "Helvetica, Arial, sans-serif");
  const xml = new XMLSerializer().serializeToString(copia);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  // a cor do papel da tela: o corte pinta a escavação com ela (em branco, sobrava um retângulo bege)
  ctx.fillStyle = PAPEL;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const url = canvas.toDataURL("image/jpeg", 0.9);
  canvas.width = canvas.height = 0; // libera a memória já (o iPhone segura pouco)
  return { url, w, h };
}

/** O PDF das folhas que estão na página. */
export async function gerarPdfCroqui(): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });
  const folhas = Array.from(document.querySelectorAll<HTMLElement>(".croqui-folha"));
  const xLado = PAG.w - PAG.margem - PAG.lado;
  const wDesenho = xLado - PAG.vao - PAG.margem;
  const hUtil = PAG.h - 2 * PAG.margem;

  for (const [i, folha] of folhas.entries()) {
    if (i > 0) pdf.addPage("a3", "landscape");

    // o desenho, cabendo na caixa da esquerda sem deformar
    pdf.setDrawColor(35, 38, 43);
    pdf.setLineWidth(0.4);
    pdf.rect(PAG.margem, PAG.margem, wDesenho, hUtil);
    const svg = folha.querySelector<SVGSVGElement>("svg.croqui-svg");
    if (svg) {
      const im = await svgEmImagem(svg);
      const esc = Math.min((wDesenho - 6) / im.w, (hUtil - 6) / im.h);
      const w = im.w * esc,
        h = im.h * esc;
      pdf.addImage(
        im.url,
        "JPEG",
        PAG.margem + (wDesenho - w) / 2,
        PAG.margem + (hUtil - h) / 2,
        w,
        h,
      );
    }

    // a coluna da direita: título, tabelas, carimbo
    pdf.rect(xLado, PAG.margem, PAG.lado, hUtil);
    const x = xLado + 4;
    const wTxt = PAG.lado - 8;
    let y = PAG.margem + 7;
    const num = folha.querySelector(".croqui-num")?.textContent ?? "";
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(138, 90, 43);
    pdf.text(limpar(num), x, y);
    y += 7;
    pdf.setFontSize(16);
    pdf.setTextColor(35, 38, 43);
    for (const l of pdf.splitTextToSize(
      limpar(folha.querySelector("h2")?.textContent ?? ""),
      wTxt,
    )) {
      pdf.text(l, x, y);
      y += 6.5;
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(85, 85, 85);
    for (const l of pdf.splitTextToSize(
      limpar(folha.querySelector(".croqui-sub")?.textContent ?? ""),
      wTxt,
    )) {
      pdf.text(l, x, y);
      y += 4;
    }
    y += 3;

    const carimbo = folha.querySelector(".croqui-carimbo");
    const linhasCarimbo = carimbo
      ? Array.from(carimbo.children).flatMap(
          (c) => pdf.splitTextToSize(limpar(c.textContent ?? ""), wTxt) as string[],
        )
      : [];
    const yLimite = PAG.h - PAG.margem - 6 - linhasCarimbo.length * 3.6;

    const COL = [30, 24]; // rótulo, valor; a nota fica com o resto
    const wNota = wTxt - COL[0] - COL[1] - 2;
    let cortou = false;
    for (const tab of Array.from(folha.querySelectorAll(".croqui-tab"))) {
      for (const tr of Array.from(tab.querySelectorAll("tr"))) {
        const tds = Array.from(tr.querySelectorAll("td")).map((td) => limpar(td.textContent ?? ""));
        pdf.setFontSize(7.5);
        const a = pdf.splitTextToSize(tds[0] ?? "", COL[0] - 1) as string[];
        pdf.setFont("helvetica", "bold");
        const b = pdf.splitTextToSize(tds[1] ?? "", COL[1] - 1) as string[];
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(6.5);
        const c = tds[2] ? (pdf.splitTextToSize(tds[2], wNota) as string[]) : [];
        const n = Math.max(a.length, b.length, c.length, 1);
        const hLinha = n * 3 + 1.4;
        if (y + hLinha > yLimite) {
          cortou = true;
          break;
        }
        pdf.setFontSize(7.5);
        pdf.setTextColor(35, 38, 43);
        a.forEach((t, k) => pdf.text(t, x, y + k * 3));
        pdf.setFont("helvetica", "bold");
        b.forEach((t, k) => pdf.text(t, x + COL[0], y + k * 3));
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(6.5);
        pdf.setTextColor(102, 102, 102);
        c.forEach((t, k) => pdf.text(t, x + COL[0] + COL[1], y + k * 3));
        pdf.setDrawColor(221, 213, 196);
        pdf.setLineWidth(0.15);
        pdf.line(x, y + hLinha - 2.2, x + wTxt, y + hLinha - 2.2);
        y += hLinha;
      }
      if (cortou) break;
      y += 2.5;
    }
    if (cortou) {
      pdf.setFontSize(6.5);
      pdf.setTextColor(138, 90, 43);
      pdf.text("(continua na tela do croqui)", x, y + 1);
    }

    // carimbo no pé da coluna
    pdf.setDrawColor(35, 38, 43);
    pdf.setLineWidth(0.4);
    let yc = PAG.h - PAG.margem - 4 - linhasCarimbo.length * 3.6;
    pdf.line(x, yc - 2, x + wTxt, yc - 2);
    pdf.setFontSize(7.5);
    pdf.setTextColor(35, 38, 43);
    linhasCarimbo.forEach((t, k) => {
      pdf.setFont("helvetica", k === 0 ? "bold" : "normal");
      pdf.text(t, x, yc + 1.5);
      yc += 3.6;
    });
  }

  return pdf.output("blob");
}

/** Baixa o PDF (no computador vai para Downloads; no iPhone abre a prévia). */
export function salvarPdf(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * No celular, o menu de compartilhar (Salvar em Arquivos, WhatsApp, e-mail) direto, sem passar pela
 * prévia (Gustavo, 17/10). Só quando a tela é de toque e o navegador compartilha arquivo.
 */
export function podeCompartilhar(arquivo: File) {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    window.matchMedia("(pointer: coarse)").matches &&
    navigator.canShare({ files: [arquivo] })
  );
}
