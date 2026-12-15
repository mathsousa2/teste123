// -----------------------------------------------------------------------------
// Etiqueta física oficial do M4 Care — padrão fechado com a gráfica no arquivo
// M4Care_RDP_177_etiquetas_CMYK.pdf. Tudo aqui é vetorial e em CMYK.
//
// Página: 57,4 × 82,4 mm (arte 55 × 80 mm + 1,2 mm de sangria em cada lado).
// Uma etiqueta por página, na ordem do número.
// -----------------------------------------------------------------------------

import QRCode from "qrcode";
import type { jsPDF as JsPdfType } from "jspdf";
import { BASE_QR } from "./machineCode";

// Fonte única do domínio oficial mora em machineCode.ts (usada na validação do QR).
export { BASE_QR };

/** Cores CMYK (canais 0..1, como o jsPDF espera no operador `k`). */
export const CMYK = {
  ambar: [0.01, 0.37, 1, 0] as const,
  pretoRico: [0.4, 0.3, 0.3, 1] as const,
  branco: [0, 0, 0, 0] as const,
  magentaCorte: [0, 1, 0, 0] as const,
};

/** Geometria oficial, em mm a partir do canto superior esquerdo da página. */
export const GEO = {
  pagW: 57.4,
  pagH: 82.4,
  sangria: 1.2,
  molduraRaio: 6.4,
  corteRaio: 5.2,
  painel: { x: 2.41, y: 2.41, w: 52.58, h: 77.56, r: 4.2 },
  selo: { x: 14.9, y: 6.44, lado: 6.46, r: 1.8, traco: 1.134 },
  qrPainel: { x: 6.6, y: 15.79, w: 44.16, h: 44.11, r: 2.65 },
  qr: { modulos: 33, modulo: 1.1263 },
  numero: { pt: 27, baseline: 69.68 },
  nome: { pt: 12.23, baseline: 77.22, larguraMax: 46.4 },
  cabecalho: { pt: 12.23, gap: 2.2 },
};

/** Traçado da chave (public/icons/care.svg) já convertido em curvas, base 24×24. */
type Seg = ["M" | "L", number, number] | ["C", number, number, number, number, number, number];
const CHAVE: Seg[] = [
  ["M", 7, 10],
  ["L", 10, 10],
  ["L", 10, 7],
  ["L", 6.5, 3.5],
  ["C", 8.7945, 2.4042, 11.5305, 2.8736, 13.3284, 4.6716],
  ["C", 15.1264, 6.4695, 15.5958, 9.2055, 14.5, 11.5],
  ["L", 20.5, 17.5],
  ["C", 21.3284, 18.3284, 21.3284, 19.6716, 20.5, 20.5],
  ["C", 19.6716, 21.3284, 18.3284, 21.3284, 17.5, 20.5],
  ["L", 11.5, 14.5],
  ["C", 9.2055, 15.5958, 6.4695, 15.1264, 4.6716, 13.3284],
  ["C", 2.8736, 11.5305, 2.4042, 8.7945, 3.5, 6.5],
  ["L", 7, 10],
];

/** Forma compacta impressa nas etiquetas: RDP128 (sem `-MAQ-`). */
export function codigoCompacto(unitCode: string, seq: number): string {
  return `${unitCode.toUpperCase()}${String(seq).padStart(3, "0")}`;
}

/** URL codificada no QR — compacta de propósito, para dar 33 módulos. */
export function urlQrOficial(unitCode: string, seq: number): string {
  return `${BASE_QR}/care/m/${codigoCompacto(unitCode, seq)}`;
}

export type EtiquetaItem = { seq: number; nome: string };

/** Nome do arquivo: M4Care_<UNIDADE>_<faixa>_etiquetas_CMYK.pdf */
export function nomeArquivoEtiquetas(unitCode: string, seqs: number[]): string {
  const ord = [...seqs].sort((a, b) => a - b);
  const min = ord[0] ?? 0;
  const max = ord[ord.length - 1] ?? 0;
  const faixa =
    ord.length === 1
      ? String(min).padStart(3, "0")
      : min === 1 && max === ord.length
        ? String(ord.length)
        : `${String(min).padStart(3, "0")}-${String(max).padStart(3, "0")}`;
  return `M4Care_${unitCode.toUpperCase()}_${faixa}_etiquetas_CMYK.pdf`;
}

// -----------------------------------------------------------------------------

const fonteBase64: Record<string, string | null> = { bold: null, semibold: null };

/** Pesos usados: Bold (700) só no número; SemiBold (600) no nome e no cabeçalho. */
export const ARQUIVO_FONTE = {
  bold: "/fonts/Poppins-Bold.ttf",
  semibold: "/fonts/Poppins-SemiBold.ttf",
} as const;

export type PesoFonte = keyof typeof ARQUIVO_FONTE;

/** Carrega uma Poppins (subset latino) para embutir no PDF. */
export async function carregarPoppins(
  peso: PesoFonte = "bold",
  ler: () => Promise<ArrayBuffer> = async () => {
    const r = await fetch(ARQUIVO_FONTE[peso]);
    if (!r.ok) throw new Error("fonte");
    return r.arrayBuffer();
  },
): Promise<string> {
  const cache = fonteBase64[peso];
  if (cache) return cache;
  const buf = new Uint8Array(await ler());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  fonteBase64[peso] = btoa(bin);
  return fonteBase64[peso]!;
}

function caminho(doc: JsPdfType, segs: Seg[], escala: number, dx: number, dy: number) {
  const api = doc as unknown as { internal: { write: (s: string) => void; getCoordinateString: (v: number) => number | string; getVerticalCoordinateString: (v: number) => number | string } };
  const X = (v: number) => api.internal.getCoordinateString(dx + v * escala);
  const Y = (v: number) => api.internal.getVerticalCoordinateString(dy + v * escala);
  for (const s of segs) {
    if (s[0] === "M") api.internal.write(`${X(s[1])} ${Y(s[2])} m`);
    else if (s[0] === "L") api.internal.write(`${X(s[1])} ${Y(s[2])} l`);
    else {
      const c = s as ["C", number, number, number, number, number, number];
      api.internal.write(`${X(c[1])} ${Y(c[2])} ${X(c[3])} ${Y(c[4])} ${X(c[5])} ${Y(c[6])} c`);
    }
  }

  api.internal.write("S");
}

/** Desenha uma etiqueta na página atual do documento. */
export function desenharEtiqueta(
  doc: JsPdfType,
  args: { unitCode: string; seq: number; nome: string; qrModulos: boolean[][] },
) {
  const { unitCode, seq, nome, qrModulos } = args;
  const cx = GEO.pagW / 2;
  type Cmyk = readonly [number, number, number, number];
  const fill = (c: Cmyk) => doc.setFillColor(c[0], c[1], c[2], c[3]);
  const draw = (c: Cmyk) => doc.setDrawColor(c[0], c[1], c[2], c[3]);

  // 1. moldura âmbar cobrindo a página inteira
  fill(CMYK.ambar);
  doc.roundedRect(0, 0, GEO.pagW, GEO.pagH, GEO.molduraRaio, GEO.molduraRaio, "F");

  // 2. linha de corte magenta (guia da gráfica)
  draw(CMYK.magentaCorte);
  doc.setLineWidth(0.25 / 2.834645669);
  doc.roundedRect(GEO.sangria, GEO.sangria, 55, 80, GEO.corteRaio, GEO.corteRaio, "S");

  // 3. painel preto rico
  const pn = GEO.painel;
  fill(CMYK.pretoRico);
  doc.roundedRect(pn.x, pn.y, pn.w, pn.h, pn.r, pn.r, "F");

  // Tudo que vem depois é recortado pelo próprio painel arredondado: assim
  // nenhum retângulo reto invade a curva do canto e come a moldura âmbar.
  const g = doc as unknown as {
    saveGraphicsState: () => void;
    restoreGraphicsState: () => void;
    clip: () => void;
    discardPath: () => void;
  };
  g.saveGraphicsState();
  doc.roundedRect(pn.x, pn.y, pn.w, pn.h, pn.r, pn.r, null as never);
  g.clip();
  g.discardPath();

  // 4. cabeçalho: selo da chave + "M4 Care"
  const s = GEO.selo;
  draw(CMYK.ambar);
  doc.setLineWidth(s.traco / 2.834645669);
  doc.roundedRect(s.x, s.y, s.lado, s.lado, s.r, s.r, "S");
  const pad = 0.95;
  const escala = (s.lado - 2 * pad) / 24;
  // o ícone é espelhado no eixo X (igual ao care.svg)
  const espelhado: Seg[] = CHAVE.map((g) =>
    g[0] === "C"
      ? (["C", 24 - g[1], g[2], 24 - g[3], g[4], 24 - g[5], g[6]] as Seg)
      : ([g[0], 24 - g[1], g[2]] as Seg),
  );
  doc.setLineWidth(2 * escala);
  (doc as unknown as { setLineJoin: (v: string) => void; setLineCap: (v: string) => void }).setLineJoin("round");
  (doc as unknown as { setLineCap: (v: string) => void }).setLineCap("round");
  caminho(doc, espelhado, escala, s.x + pad, s.y + pad);

  doc.setFont("Poppins", "bold");
  doc.setFontSize(GEO.cabecalho.pt);
  const wM4 = doc.getTextWidth("M4 ");
  const wCare = doc.getTextWidth("Care");
  // o selo fica em x fixo (14,9 mm) e o bloco selo+texto é centralizado na
  // página; o respiro entre eles absorve a diferença de métrica da fonte.
  const gap = Math.max(1.4, GEO.pagW - 2 * s.x - s.lado - (wM4 + wCare));
  const tx = s.x + s.lado + gap;
  const baseSelo = s.y + s.lado;
  doc.setTextColor(CMYK.branco[0], CMYK.branco[1], CMYK.branco[2], CMYK.branco[3]);
  doc.text("M4 ", tx, baseSelo);
  doc.setTextColor(CMYK.ambar[0], CMYK.ambar[1], CMYK.ambar[2], CMYK.ambar[3]);
  doc.text("Care", tx + wM4, baseSelo);


  // 5. painel branco do QR
  const p = GEO.qrPainel;
  fill(CMYK.branco);
  doc.roundedRect(p.x, p.y, p.w, p.h, p.r, p.r, "F");

  // 6. QR — 33 × 33 módulos de 1,1263 mm, centralizado no painel branco
  const n = qrModulos.length;
  const lado = n * GEO.qr.modulo;
  const qx = p.x + (p.w - lado) / 2;
  const qy = p.y + (p.h - lado) / 2;
  fill(CMYK.pretoRico);
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!qrModulos[r][c]) { c++; continue; }
      let fim = c;
      while (fim + 1 < n && qrModulos[r][fim + 1]) fim++;
      doc.rect(qx + c * GEO.qr.modulo, qy + r * GEO.qr.modulo, (fim - c + 1) * GEO.qr.modulo, GEO.qr.modulo, "F");
      c = fim + 1;
    }
  }

  // 7. número — Poppins Bold (700)
  doc.setFont("Poppins", "bold");
  doc.setFontSize(GEO.numero.pt);
  doc.setTextColor(CMYK.ambar[0], CMYK.ambar[1], CMYK.ambar[2], CMYK.ambar[3]);
  doc.text(String(seq).padStart(3, "0"), cx, GEO.numero.baseline, { align: "center" });

  // 8. nome — Poppins SemiBold (600); só o número é Bold (700)
  doc.setFont("Poppins", "semibold");
  let ptNome = GEO.nome.pt;
  doc.setFontSize(ptNome);
  const texto = (nome ?? "").trim() || codigoCompacto(unitCode, seq);
  while (ptNome > 5 && doc.getTextWidth(texto) > GEO.nome.larguraMax) {
    ptNome -= 0.1;
    doc.setFontSize(ptNome);
  }
  doc.setTextColor(CMYK.branco[0], CMYK.branco[1], CMYK.branco[2], CMYK.branco[3]);
  doc.text(texto, cx, GEO.nome.baseline, { align: "center" });

  g.restoreGraphicsState();
}

/** Matriz de módulos do QR (correção Q, forma compacta da URL). */
export async function modulosQr(unitCode: string, seq: number): Promise<boolean[][]> {
  const qr = QRCode.create(urlQrOficial(unitCode, seq), { errorCorrectionLevel: "Q" });
  const n = qr.modules.size;
  const data = qr.modules.data;
  const out: boolean[][] = [];
  for (let r = 0; r < n; r++) {
    const linha: boolean[] = [];
    for (let c = 0; c < n; c++) linha.push(!!data[r * n + c]);
    out.push(linha);
  }
  return out;
}

/** PDF CMYK completo, uma página por etiqueta, na ordem do número. */
export async function gerarEtiquetasOficiaisPdf(args: {
  unitCode: string;
  itens: EtiquetaItem[];
  lerFonte?: (peso: PesoFonte) => Promise<ArrayBuffer>;
}): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const itens = [...args.itens].sort((a, b) => a.seq - b.seq);
  const lf = args.lerFonte;
  const bold = await carregarPoppins("bold", lf ? () => lf("bold") : undefined);
  const semibold = await carregarPoppins("semibold", lf ? () => lf("semibold") : undefined);

  const doc = new jsPDF({ unit: "mm", format: [GEO.pagW, GEO.pagH], orientation: "portrait" });
  doc.addFileToVFS("Poppins-Bold.ttf", bold);
  doc.addFont("Poppins-Bold.ttf", "Poppins", "bold");
  doc.addFileToVFS("Poppins-SemiBold.ttf", semibold);
  doc.addFont("Poppins-SemiBold.ttf", "Poppins", "semibold");

  for (let i = 0; i < itens.length; i++) {
    if (i > 0) doc.addPage([GEO.pagW, GEO.pagH], "portrait");
    const it = itens[i];
    desenharEtiqueta(doc, {
      unitCode: args.unitCode,
      seq: it.seq,
      nome: it.nome,
      qrModulos: await modulosQr(args.unitCode, it.seq),
    });
  }
  return doc.output("blob");
}
