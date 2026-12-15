// Gera src/lib/assessor/fonte-grafico.gen.ts: os glifos do Sora e do Manrope
// já rasterizados (alfa 8 bits), para o gráfico dos gastos ser desenhado no
// servidor SEM binário nativo, SEM fonte do sistema e SEM serviço de fora.
// Roda no Mac (o resvg é dependência de desenvolvimento):
//   node scripts/gerar_fonte_grafico.cjs ~/Library/Fonts
// Fontes: Sora e Manrope (SIL Open Font License) — as da identidade M4.
const { Resvg } = require("@resvg/resvg-js");
const { deflateSync } = require("zlib");
const { writeFileSync } = require("fs");
const { join } = require("path");

const pasta = process.argv[2];
if (!pasta) throw new Error("uso: node scripts/gerar_fonte_grafico.cjs <pasta com Sora-Bold.ttf, Manrope-*.ttf>");

const BASE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÇ·—–ºª•";
// Os tamanhos são o dobro do quadro aprovado (Gastos-Relatorio, 540 px de largura → imagem de 1080).
const SORA = { arquivo: "Sora-Bold.ttf", familia: "Sora", peso: 700 };
const M = (peso, arquivo) => ({ arquivo, familia: "Manrope", peso });
const M4 = M(400, "Manrope-Regular.ttf"), M6 = M(600, "Manrope-SemiBold.ttf"), M7 = M(700, "Manrope-Bold.ttf");
const FONTES = {
  nome: { ...SORA, tamanho: 48, chars: BASE },
  kpi: { ...SORA, tamanho: 34, chars: BASE },
  secao: { ...SORA, tamanho: 28, chars: BASE },
  forte26: { ...M7, tamanho: 26, chars: BASE },
  forte22: { ...M7, tamanho: 22, chars: BASE },
  forte20: { ...M7, tamanho: 20, chars: BASE },
  medio26: { ...M6, tamanho: 26, chars: BASE },
  medio22: { ...M6, tamanho: 22, chars: BASE },
  texto26: { ...M4, tamanho: 26, chars: BASE },
  texto22: { ...M4, tamanho: 22, chars: BASE },
  texto20: { ...M4, tamanho: 20, chars: BASE },
};

const esc = (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c;

function svg(f, texto, w, h, x, y) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${x}" y="${y}" font-family="${f.familia}" font-weight="${f.peso}" font-size="${f.tamanho}" xml:space="preserve">${[...texto].map(esc).join("")}</text></svg>`;
}
function opcoes(f) {
  return { font: { fontFiles: [join(pasta, f.arquivo)], loadSystemFonts: false, defaultFontFamily: f.familia } };
}
function bboxDireita(f, texto) {
  const w = f.tamanho * 6, h = f.tamanho * 2;
  const b = new Resvg(svg(f, texto, w, h, 0, f.tamanho * 1.4), opcoes(f)).getBBox();
  return b ? b.x + b.width : 0;
}

let saida = "// GERADO por scripts/gerar_fonte_grafico.cjs — não editar à mão.\n// Glifos do Sora e do Manrope (SIL OFL), alfa 8 bits, comprimidos com deflate.\n\n";
saida += "export type FonteGerada = { tamanho: number; ascendente: number; chars: string; metricas: number[]; dados: string };\n\n";
saida += "export const FONTES_GRAFICO: Record<string, FonteGerada> = {\n";
for (const [nome, f] of Object.entries(FONTES)) {
  const T = f.tamanho;
  const W = T * 2, H = T * 2, X0 = Math.round(T * 0.4), Y0 = Math.round(T * 1.4);
  const ref = bboxDireita(f, "HH");
  const metricas = [];
  const blocos = [];
  for (const c of f.chars) {
    const avanco = Math.round((bboxDireita(f, `H${c}H`) - ref) * 10) / 10;
    const img = new Resvg(svg(f, c, W, H, X0, Y0), opcoes(f)).render();
    const px = img.pixels;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { metricas.push(avanco, 0, 0, 0, 0); continue; }
    const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
    const a = Buffer.alloc(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) a[y * gw + x] = px[((y0 + y) * W + x0 + x) * 4 + 3];
    blocos.push(a);
    // avanço, largura, altura, deslocamento x (da origem), deslocamento y (do topo até a linha de base)
    metricas.push(avanco, gw, gh, x0 - X0, Y0 - y0);
  }
  const dados = deflateSync(Buffer.concat(blocos), { level: 9 }).toString("base64");
  saida += `  ${nome}: { tamanho: ${T}, ascendente: ${Math.round(T * 0.75)}, chars: ${JSON.stringify(f.chars)}, metricas: ${JSON.stringify(metricas)}, dados: ${JSON.stringify(dados)} },\n`;
}
saida += "};\n\n";

// O logo horizontal oficial da M4 (versão creme + verde, para o fundo marinho), em RGBA.
// Recorte limpo de «02. Logotipos/01. Marca-mãe/02. Horizontal/05. SVG/M4_LOGO_MARCA_MÃE_20.svg».
const svgLogo = require("fs").readFileSync(join(__dirname, "m4-logo-horizontal-creme.svg"), "utf8");
saida += "export type LogoGerado = { largura: number; altura: number; rgba: string };\n\n";
for (const [nome, altura] of [["LOGO_GRAFICO", 52], ["LOGO_PLANILHA", 80]]) {
  const img = new Resvg(svgLogo, { fitTo: { mode: "height", value: altura }, background: "rgba(0,0,0,0)" }).render();
  const rgba = deflateSync(Buffer.from(img.pixels), { level: 9 }).toString("base64");
  saida += `export const ${nome}: LogoGerado = { largura: ${img.width}, altura: ${img.height}, rgba: ${JSON.stringify(rgba)} };\n`;
}
writeFileSync(join(__dirname, "../src/lib/assessor/fonte-grafico.gen.ts"), saida);
console.log("ok", (saida.length / 1024).toFixed(0), "KB");
