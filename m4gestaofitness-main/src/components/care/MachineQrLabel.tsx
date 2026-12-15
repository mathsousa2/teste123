import { useEffect, useState } from "react";
import QRCode from "qrcode";
import JSZip from "jszip";
import { Button } from "@/components/ui/button";
import { Copy, Download, Printer, QrCode } from "lucide-react";
import { toast } from "sonner";
import {
  LABEL_PALETTES,
  
  type LabelColorMode,
  type LabelPalette,
} from "@/lib/care/labelColors";
import { generateLabelSpecPdf } from "@/lib/care/labelSpecPdf";
import { urlQrCurto } from "@/lib/care/unidadesDoQR";

const BASE = "https://m4gestaofitness.com.br";

/**
 * O endereço no QR da etiqueta. Com o código curto da unidade (13/12/2026, opção B): `/i/<código>/<nº>`, que leva à
 * peça no inventário. Sem ele (unidade ainda sem código): a forma antiga `/care/m/<código>`, que continua valendo.
 */
export function qrUrlForCode(code: string, codigoQr?: string | null) {
  const seq = /(\d{1,4})$/.exec(code)?.[1];
  if (codigoQr && seq) return urlQrCurto(codigoQr, Number(seq));
  return `${BASE}/care/m/${code}`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!
  ));
}

function useQrDataUrl(text: string | null, size = 512) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!text) { setUrl(null); return; }
    QRCode.toDataURL(text, { margin: 1, width: size, errorCorrectionLevel: "M" })
      .then((u) => { if (alive) setUrl(u); })
      .catch(() => { if (alive) setUrl(null); });
    return () => { alive = false; };
  }, [text, size]);
  return url;
}

// -----------------------------------------------------------------------------
// Medida do nome na etiqueta — fonte única de verdade (usada pela prévia do
// formulário e pelo próprio renderizador da etiqueta).
// -----------------------------------------------------------------------------

export const LABEL_NAME_MAX_MM = 55 - 8.6; // 46,4 mm

const LABEL_NAME_PT = 12.5;
const MEASURE_PPM = 20; // px por mm no canvas de medição
const LABEL_NAME_PX = (LABEL_NAME_PT * MEASURE_PPM * 25.4) / 72;

let measureCtx: CanvasRenderingContext2D | null = null;
function labelNameCtx(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!measureCtx) {
    const c = document.createElement("canvas");
    c.width = 8; c.height = 8;
    measureCtx = c.getContext("2d");
  }
  if (!measureCtx) return null;
  measureCtx.font = `600 ${LABEL_NAME_PX}px "Poppins", sans-serif`;
  return measureCtx;
}

/** Garante que a Poppins esteja carregada antes de medir. */
export async function ensureLabelFonts() {
  try {
    const f: any = (document as any).fonts;
    if (f?.load) {
      await Promise.all([
        f.load(`700 ${LABEL_NAME_PX}px "Poppins"`),
        f.load(`600 ${LABEL_NAME_PX}px "Poppins"`),
      ]);
    }
    if (f?.ready) await f.ready;
  } catch {}
}

export function measureLabelNameMm(text: string): number {
  const ctx = labelNameCtx();
  if (!ctx) return 0;
  return ctx.measureText(text).width / MEASURE_PPM;
}

export function truncateLabelName(text: string): string {
  const ctx = labelNameCtx();
  if (!ctx) return text;
  if (ctx.measureText(text).width / MEASURE_PPM <= LABEL_NAME_MAX_MM) return text;
  let nm = text;
  while (nm.length > 1 && ctx.measureText(nm + "…").width / MEASURE_PPM > LABEL_NAME_MAX_MM) {
    nm = nm.slice(0, -1);
  }
  return nm + "…";
}

// -----------------------------------------------------------------------------
// Renderizador único da etiqueta (canvas). Padrão oficial 55×80mm.
// Usado tanto pelo download individual quanto pela folha A4.
// -----------------------------------------------------------------------------




export async function renderLabelCanvas(
  code: string,
  productName: string,
  qrDataUrl: string,
  PPM = 12, // ~300dpi @ 55×80mm
  palette: LabelPalette = LABEL_PALETTES.rgb,
  bleedMm = 0,
): Promise<HTMLCanvasElement> {
  const CARD_W = 55 * PPM, CARD_H = 80 * PPM;
  const B = bleedMm * PPM;
  const W = CARD_W + 2 * B, H = CARD_H + 2 * B;
  const mm = (v: number) => v * PPM;
  const pt = (v: number) => (v * PPM * 25.4) / 72;
  const { amber, dark, seal: badgeBg } = palette;

  try {
    const f: any = (document as any).fonts;
    if (f?.load) {
      await Promise.all([
        f.load(`700 ${pt(27)}px "Poppins"`),
        f.load(`600 ${pt(12.5)}px "Poppins"`),
      ]);
    }
    if (f?.ready) await f.ready;
  } catch {}


  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };

  // fundo sangrado ocupa TODO o canvas (55+2·bleed × 80+2·bleed).
  // Fora da etiqueta fica branco (vinil sem tinta), para o arquivo ter a FORMA
  // da peça. A sangria é o contorno arredondado da etiqueta (raio 5,4 mm)
  // dilatado em `bleedMm`, preenchido na cor âmbar da moldura: se a faca
  // desviar, nunca revela fundo preto fora da moldura. O card final 55×80 mm
  // mantém canto raio 5,4 mm; a sangria acompanha a curva com raio 5,4+bleed.
  if (B > 0) {
    // fora da sangria: branco (vinil sem tinta), para o arquivo ter a FORMA da etiqueta
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    // sangria = o contorno de corte (raio 5,4) dilatado em `bleedMm` -> raio 5,4 + bleed
    ctx.fillStyle = amber; rr(0, 0, W, H, mm(5.4 + bleedMm)); ctx.fill();
    ctx.fillStyle = dark; rr(B, B, CARD_W, CARD_H, mm(5.4)); ctx.fill();
  } else {
    ctx.fillStyle = dark; rr(0, 0, W, H, mm(5.4)); ctx.fill();
  }

  // A partir daqui, todo o conteúdo é posicionado dentro do retângulo 55×80
  // centralizado (offset de bleed em cada lado).
  ctx.save();
  ctx.translate(B, B);

  // moldura (dentro do card 55×80)
  ctx.strokeStyle = amber; ctx.lineWidth = mm(0.6);
  rr(mm(0.3), mm(0.3), CARD_W - mm(0.6), CARD_H - mm(0.6), mm(5.2)); ctx.stroke();

  const cx = CARD_W / 2;
  const drawTextAtGlyphTop = (text: string, x: number, glyphTopMm: number, fallbackRatio: number, sizePt: number) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    const asc = m.actualBoundingBoxAscent || pt(sizePt) * fallbackRatio;
    ctx.fillText(text, x, mm(glyphTopMm) + asc);
  };
  let y = mm(5.04);

  // badge da chave + "M4 Zelo"
  const badge = mm(6.86), gap = mm(2.33);
  ctx.font = `600 ${pt(12.5)}px "Poppins", sans-serif`;
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const wM4 = ctx.measureText("M4 ").width, wCare = ctx.measureText("Care").width;
  const totalW = badge + gap + wM4 + wCare;
  const bx = cx - totalW / 2;
  ctx.fillStyle = badgeBg; rr(bx, y, badge, badge, mm(1.9)); ctx.fill();
  ctx.strokeStyle = amber; ctx.lineWidth = mm(0.4);
  rr(bx + mm(0.2), y + mm(0.2), badge - mm(0.4), badge - mm(0.4), mm(1.7)); ctx.stroke();
  ctx.save();
  const pad = mm(1), inner = badge - 2 * pad;
  ctx.translate(bx + pad, y + pad); ctx.scale(inner / 24, inner / 24);
  ctx.translate(24, 0); ctx.scale(-1, 1);
  ctx.strokeStyle = amber; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.stroke(new Path2D("M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5"));
  ctx.restore();
  const midY = y + badge / 2;
  const tx = bx + badge + gap;
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.fillStyle = "#fff"; ctx.fillText("M4 ", tx, midY);
  ctx.fillStyle = amber; ctx.fillText("Care", tx + wM4, midY);
  y += badge + mm(2.66);

  // caixa branca do QR (44,2mm)
  const qrBox = mm(44.2);
  ctx.fillStyle = "#fff"; rr(cx - qrBox / 2, y, qrBox, qrBox, mm(2.7)); ctx.fill();
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("qr"));
    img.src = qrDataUrl;
  });
  const qpad = mm(2.4), qsz = qrBox - 2 * qpad;
  ctx.drawImage(img, cx - qrBox / 2 + qpad, y + qpad, qsz, qsz);

  // número grande (topo do glifo em 61,43mm)
  const seq = (String(code).match(/(\d+)\s*$/) || [])[1] || code;
  ctx.fillStyle = amber;
  ctx.font = `700 ${pt(27)}px "Poppins", sans-serif`;
  drawTextAtGlyphTop(seq, cx, 61.43, 0.694, 27);

  // nome (uma linha, truncada com "…") — topo do glifo em 72,56mm
  ctx.fillStyle = "#fff"; ctx.font = `600 ${pt(12.5)}px "Poppins", sans-serif`;
  const nm = truncateLabelName(productName);

  drawTextAtGlyphTop(nm, cx, 72.56, 0.635, 12.5);


  ctx.restore();

  return canvas;
}

// -----------------------------------------------------------------------------

export function MachineQrSection({
  code, productName, labelName, canManage, codigoQr,
}: { code: string | null; productName: string; labelName?: string | null; canManage: boolean; codigoQr?: string | null }) {
  const url = code ? qrUrlForCode(code, codigoQr) : null;
  const qr = useQrDataUrl(url, 512);
  const printName = (labelName && labelName.trim()) || productName;


  if (!code) {
    return (
      <div className="mt-3 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
        <div className="font-semibold text-foreground/70 flex items-center gap-1.5 mb-0.5">
          <QrCode className="size-3.5" /> Etiqueta e QR
        </div>
        Disponível após iniciar a unidade.
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url!);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  const download = () => {
    if (!qr) return;
    const canvas = document.createElement("canvas");
    const S = 700;
    canvas.width = S;
    canvas.height = S + 140;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 40, 40, S - 80, S - 80);
      ctx.fillStyle = "#000000";
      ctx.textAlign = "center";
      ctx.font = "bold 44px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(code, canvas.width / 2, S + 40);
      ctx.font = "24px system-ui, -apple-system, sans-serif";
      const name = productName.length > 42 ? productName.slice(0, 39) + "…" : productName;
      ctx.fillText(name, canvas.width / 2, S + 90);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${code}.png`;
      a.click();
    };
    img.src = qr;
  };

  const downloadLabel = async () => {
    if (!qr) return;
    try {
      const canvas = await renderLabelCanvas(code, printName, qr, 20);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${code}.png`;
      a.click();
    } catch {
      toast.error("Falha ao gerar etiqueta");
    }
  };

  const printLabel = () => {
    if (!qr) return;
    const w = window.open("", "_blank", "width=460,height=680");
    if (!w) { toast.error("Bloqueado pelo navegador"); return; }
    (async () => {
      let dataUrl: string;
      try {
        const canvas = await renderLabelCanvas(code, printName, qr, 12);
        dataUrl = canvas.toDataURL("image/png");
      } catch {
        w.close();
        toast.error("Falha ao gerar etiqueta");
        return;
      }
      w.document.open();
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(code)}</title>
        <style>
          @page { size: A4; margin: 0; }
          html, body { margin:0; height:100%; display:flex; align-items:center; justify-content:center; background:#fff;
            -webkit-print-color-adjust:exact; print-color-adjust:exact; }
          img { width:55mm; height:80mm; display:block; }
        </style></head><body>
        <img src="${dataUrl}" alt="${escapeHtml(code)}"/>
        <script>window.onload=function(){ setTimeout(function(){ window.print(); }, 500); };</script>
        </body></html>`);
      w.document.close();
    })();
  };

  return (
    <div className="mt-3 rounded-lg border border-border p-3">
      <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
        <QrCode className="size-3.5" /> Etiqueta e QR
      </div>
      <div className="flex items-start gap-3 flex-wrap">
        <div className="size-28 rounded bg-white flex items-center justify-center flex-shrink-0 border border-border overflow-hidden">
          {qr ? <img src={qr} alt={code} className="w-full h-full" /> : null}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-mono text-sm font-bold">{code}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{productName}</div>
          <div className="text-[11px] text-muted-foreground mt-1 break-all">{url}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={copy}>
              <Copy className="size-3.5 mr-1.5" /> Copiar link
            </Button>
            {canManage && (
              <>
                <Button type="button" size="sm" variant="outline" onClick={download} disabled={!qr}>
                  <Download className="size-3.5 mr-1.5" /> Baixar PNG
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={downloadLabel} disabled={!qr}>
                  <Download className="size-3.5 mr-1.5" /> Baixar etiqueta
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={printLabel} disabled={!qr}>
                  <Printer className="size-3.5 mr-1.5" /> Imprimir etiqueta
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Folha A4: mesma etiqueta do download individual, apenas dispostas em grade.
// -----------------------------------------------------------------------------

export async function printLabelSheet(
  items: { code: string; name: string }[],
  codigoQr?: string | null,
) {
  if (items.length === 0) {
    toast.error("Nenhuma máquina com código nesta unidade");
    return;
  }
  const w = window.open("", "_blank", "width=900,height=1200");
  if (!w) { toast.error("Bloqueado pelo navegador"); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Etiquetas</title></head>
    <body style="font-family:system-ui;padding:24px;color:#555">Gerando etiquetas…</body></html>`);
  w.document.close();

  const pngs: Record<string, string> = {};
  try {
    for (const it of items) {
      const qr = await QRCode.toDataURL(qrUrlForCode(it.code, codigoQr), {
        margin: 1, width: 400, errorCorrectionLevel: "M",
      });
      const canvas = await renderLabelCanvas(it.code, it.name, qr, 12);
      pngs[it.code] = canvas.toDataURL("image/png");
    }
  } catch {
    w.close();
    toast.error("Falha ao gerar etiquetas");
    return;
  }

  const PER_PAGE = 9;
  const pages: { code: string; name: string }[][] = [];
  for (let i = 0; i < items.length; i += PER_PAGE) pages.push(items.slice(i, i + PER_PAGE));
  const body = pages
    .map(
      (g) =>
        `<section class="page"><div class="grid">${g
          .map(
            (it) =>
              `<img src="${pngs[it.code]}" alt="${escapeHtml(it.code)}"/>`,
          )
          .join("")}</div></section>`,
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Etiquetas M4 Zelo</title>
    <style>
      @page { size: A4; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin:0; padding:0; background:#fff;
        -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page { width:210mm; height:297mm; padding:9mm 8mm; page-break-after:always; overflow:hidden; }
      .page:last-child { page-break-after:auto; }
      .grid { display:grid; grid-template-columns: repeat(3, 55mm); gap:6mm 7mm; justify-content:center; align-content:start; }
      .grid img { width:55mm; height:80mm; display:block; }
    </style></head><body>${body}
    <script>window.onload=function(){ setTimeout(function(){ window.print(); }, 800); };</script>
    </body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

// -----------------------------------------------------------------------------
// PDF de uma etiqueta (imagem do canvas já renderizado + marcas de corte).
// -----------------------------------------------------------------------------

export async function labelCanvasToPdf(
  canvas: HTMLCanvasElement,
  bleedMm: number,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const artW = 55 + 2 * bleedMm;
  const artH = 80 + 2 * bleedMm;

  const doc = new jsPDF({ unit: "mm", format: [artW, artH] });
  doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, artW, artH, undefined, "FAST");

  // caminho de faca (kiss-cut) em magenta 100%, no corte final
  doc.setDrawColor(255, 0, 255);
  doc.setLineWidth(0.1);
  doc.roundedRect(bleedMm, bleedMm, 55, 80, 5.4, 5.4, "S");

  return doc.output("blob");
}

// -----------------------------------------------------------------------------
// ZIP com todas as etiquetas (PNG interno / PDF gráfica).
// -----------------------------------------------------------------------------

export async function downloadLabelsZip(args: {
  items: { code: string; name: string }[];
  unitCode: string;
  unitName: string;
  dest: "interno" | "grafica";
  mode: LabelColorMode;
  includeSpec: boolean;
  codigoQr?: string | null;
}) {
  const { items, unitCode, unitName, dest, mode, includeSpec, codigoQr } = args;
  if (items.length === 0) {
    toast.error("Nenhuma máquina com código nesta unidade");
    return;
  }
  const palette = LABEL_PALETTES[mode];
  const bleed = dest === "grafica" ? 3 : 0;
  const suffix = dest === "interno" ? "INTERNO" : mode.toUpperCase();
  const total = items.length;
  const toastId = "zip-labels";
  toast.loading(`Gerando etiquetas… 0/${total}`, { id: toastId });
  try {
    // caso especial: uma única etiqueta de uso interno -> PNG direto
    if (dest === "interno" && items.length === 1) {
      const it = items[0];
      const qr = await QRCode.toDataURL(qrUrlForCode(it.code, codigoQr), {
        margin: 1, width: 600, errorCorrectionLevel: "M",
      });
      const canvas = await renderLabelCanvas(it.code, it.name, qr, 20, palette, bleed);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${it.code}.png`;
      a.click();
      toast.success("Etiqueta pronta", { id: toastId });
      return;
    }

    const zip = new JSZip();
    const folderName = `Etiquetas ${unitCode} ${suffix}`;
    const folder = zip.folder(folderName)!;
    let sampleDataUrl: string | null = null;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const qr = await QRCode.toDataURL(qrUrlForCode(it.code, codigoQr), {
        margin: 1, width: 600, errorCorrectionLevel: "M",
      });
      const canvas = await renderLabelCanvas(it.code, it.name, qr, 20, palette, bleed);
      if (i === 0) sampleDataUrl = canvas.toDataURL("image/png");
      if (dest === "grafica") {
        const pdf = await labelCanvasToPdf(canvas, bleed);
        folder.file(`${it.code}.pdf`, pdf);
      } else {
        const blob: Blob = await new Promise((res, rej) => {
          canvas.toBlob((b) => (b ? res(b) : rej(new Error("blob"))), "image/png");
        });
        folder.file(`${it.code}.png`, blob);
      }
      if ((i + 1) % 10 === 0 || i === items.length - 1) {
        toast.loading(`Gerando etiquetas… ${i + 1}/${total}`, { id: toastId });
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    if (dest === "grafica" && includeSpec) {
      const specPdf = await generateLabelSpecPdf({
        mode,
        unitCode,
        unitName,
        total,
        bleedMm: bleed,
        sampleLabelPngDataUrl: sampleDataUrl,
      });
      folder.file("ESPECIFICACAO.pdf", specPdf);
    }

    const zipBlob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zipBlob);
    a.download = `Etiquetas-${unitCode}-${suffix}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast.success(`${total} etiquetas prontas`, { id: toastId });
  } catch {
    toast.error("Falha ao gerar etiquetas", { id: toastId });
  }
}



// -----------------------------------------------------------------------------
// Prévia do nome na etiqueta (usada no formulário do produto).
// -----------------------------------------------------------------------------

/** Garante as fontes da etiqueta e força re-render quando carregarem. */
export function useLabelFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void ensureLabelFonts().then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);
  return ready;
}

/** Precisa de apelido: sem label_name e o nome do catálogo não cabe. */
export function labelNameNeedsFix(name: string, labelName: string | null | undefined) {
  if (labelName && labelName.trim()) return false;
  const v = (name ?? "").trim();
  if (!v) return false;
  return measureLabelNameMm(v) > LABEL_NAME_MAX_MM;
}

export function LabelNamePreview({ text, inherited }: { text: string; inherited?: boolean }) {

  const [, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    void ensureLabelFonts().then(() => { if (alive) setTick((t) => t + 1); });
    return () => { alive = false; };
  }, []);
  const value = text.trim();
  if (!value) return null;
  const mmWidth = measureLabelNameMm(value);
  const fits = mmWidth <= LABEL_NAME_MAX_MM;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 flex-wrap">
        <div
          style={{
            background: "#0f0c0a",
            borderRadius: 6,
            padding: "5px 9px",
            fontFamily: "Poppins, sans-serif",
            fontWeight: 600,
            color: "#fff",
            fontSize: 13,
            lineHeight: 1.2,
          }}
        >
          {truncateLabelName(value)}
        </div>
        <span
          title={`${mmWidth.toFixed(1)} mm de ${LABEL_NAME_MAX_MM.toFixed(1)} mm`}
          className={
            "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide " +
            (fits ? "bg-emerald-500/15 text-emerald-500" : "bg-[#f0a830]/15 text-[#f0a830]")
          }
        >
          {fits ? "cabe" : "corta"}
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {inherited ? "herdado do nome do produto" : "apelido definido para a etiqueta"}
      </p>
    </div>
  );
}
