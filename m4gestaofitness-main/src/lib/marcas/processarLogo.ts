// Tratamento do arquivo de logo no navegador, antes de enviar (23/11/2026).
// Tudo o que fiz à mão na conferência dos logos, agora pelo Care:
// - corta a margem transparente (logo com sobra parece menor — caso Nautilus);
// - SVG: recusa script/evento/objeto externo; ajusta o viewBox ao desenho;
// - «gerar a outra versão»: troca SÓ a cor das partes neutras (branco, preto,
//   cinza, bege) — as cores da marca ficam (vermelho da Matrix, da Total Health).

export type LogoPronto = { blob: Blob; ext: "png" | "svg"; aspecto: number };

const LIMITE_BYTES = 2 * 1024 * 1024; // o bucket aceita até 2 MB
const ALFA_MIN = 16;
const NEUTRO_MAX = 48; // max(r,g,b) - min(r,g,b) abaixo disto = cor neutra

/** Pixel neutro: pouca diferença entre os canais (branco, preto, cinza, bege). */
export function ehNeutro(r: number, g: number, b: number): boolean {
  return Math.max(r, g, b) - Math.min(r, g, b) < NEUTRO_MAX;
}

/** Caixa do que é desenho (alfa acima do mínimo) numa imagem RGBA. */
export function caixaDoDesenho(
  dados: Uint8ClampedArray,
  largura: number,
  altura: number,
): { x: number; y: number; w: number; h: number } | null {
  let x0 = largura, y0 = altura, x1 = -1, y1 = -1;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (dados[(y * largura + x) * 4 + 3] > ALFA_MIN) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** SVG perigoso para servir de arquivo público: script, evento, objeto ou link externo. */
export function svgInseguro(texto: string): string | null {
  if (/<script\b/i.test(texto)) return "o arquivo tem script";
  if (/\son[a-z]+\s*=/i.test(texto)) return "o arquivo tem evento (on…)";
  if (/<foreignObject\b/i.test(texto)) return "o arquivo tem objeto externo";
  if (/(?:xlink:)?href\s*=\s*["']\s*(?:https?:|javascript:|\/\/)/i.test(texto))
    return "o arquivo aponta para fora";
  return null;
}

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não deu para abrir a imagem."));
    img.src = url;
  });
}

function paraBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Não deu para gerar a imagem."))), "image/png"),
  );
}

/** Recorta um canvas na caixa do desenho e devolve PNG + aspecto. */
async function recortar(c: HTMLCanvasElement): Promise<LogoPronto> {
  const ctx = c.getContext("2d")!;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const cx = caixaDoDesenho(d.data, c.width, c.height);
  if (!cx) throw new Error("A imagem está vazia (toda transparente).");
  const out = document.createElement("canvas");
  out.width = cx.w;
  out.height = cx.h;
  out.getContext("2d")!.drawImage(c, cx.x, cx.y, cx.w, cx.h, 0, 0, cx.w, cx.h);
  return { blob: await paraBlob(out), ext: "png", aspecto: cx.w / cx.h };
}

/** PNG enviado: corta a margem transparente. */
export async function prepararPng(arquivo: File): Promise<LogoPronto> {
  if (arquivo.size > LIMITE_BYTES) throw new Error("Arquivo maior que 2 MB.");
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await carregar(url);
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return await recortar(c);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** SVG enviado: confere segurança e ajusta o viewBox ao desenho (sem margem). */
export async function prepararSvg(arquivo: File): Promise<LogoPronto> {
  if (arquivo.size > LIMITE_BYTES) throw new Error("Arquivo maior que 2 MB.");
  const texto = await arquivo.text();
  const motivo = svgInseguro(texto);
  if (motivo) throw new Error(`SVG recusado: ${motivo}.`);
  const doc = new DOMParser().parseFromString(texto, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror"))
    throw new Error("Não é um SVG válido.");
  // mede o desenho de verdade: monta escondido na página e pede o getBBox
  const vivo = document.importNode(svg, true) as unknown as SVGSVGElement;
  vivo.setAttribute("style", "position:absolute;left:-99999px;top:0;visibility:hidden");
  document.body.appendChild(vivo);
  let caixa: DOMRect;
  try {
    caixa = vivo.getBBox();
  } finally {
    vivo.remove();
  }
  if (!caixa || caixa.width <= 0 || caixa.height <= 0) throw new Error("O SVG não tem desenho.");
  const r = (n: number) => Math.round(n * 1000) / 1000;
  svg.setAttribute("viewBox", `${r(caixa.x)} ${r(caixa.y)} ${r(caixa.width)} ${r(caixa.height)}`);
  // tamanho próprio igual ao viewBox: sem isso o canvas do PNG não acha o tamanho,
  // e largura/altura diferentes do viewBox encolhem o desenho (caso Technogym)
  svg.setAttribute("width", String(r(caixa.width)));
  svg.setAttribute("height", String(r(caixa.height)));
  const saida = new XMLSerializer().serializeToString(svg);
  return {
    blob: new Blob([saida], { type: "image/svg+xml" }),
    ext: "svg",
    aspecto: caixa.width / caixa.height,
  };
}

export async function prepararArquivo(arquivo: File): Promise<LogoPronto> {
  const svg = arquivo.type === "image/svg+xml" || /\.svg$/i.test(arquivo.name);
  if (svg) return prepararSvg(arquivo);
  if (arquivo.type === "image/png" || /\.png$/i.test(arquivo.name)) return prepararPng(arquivo);
  throw new Error("Use SVG ou PNG com fundo transparente.");
}

/**
 * Gera a versão que falta a partir da outra: desenha grande, troca só as partes
 * neutras para a cor-alvo (escuro #1A1A1A para fundo claro; branco para fundo
 * escuro) e corta a sobra. Sai sempre PNG.
 */
export async function gerarOutraVersao(
  url: string,
  aspecto: number,
  para: "claro" | "escuro",
): Promise<LogoPronto> {
  const img = await carregar(url);
  const altura = 240;
  const largura = Math.max(1, Math.round(altura * aspecto));
  const c = document.createElement("canvas");
  c.width = largura;
  c.height = altura;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, largura, altura);
  const d = ctx.getImageData(0, 0, largura, altura);
  const [r0, g0, b0] = para === "claro" ? [0x1a, 0x1a, 0x1a] : [0xff, 0xff, 0xff];
  for (let i = 0; i < d.data.length; i += 4) {
    if (d.data[i + 3] && ehNeutro(d.data[i], d.data[i + 1], d.data[i + 2])) {
      d.data[i] = r0;
      d.data[i + 1] = g0;
      d.data[i + 2] = b0;
    }
  }
  ctx.putImageData(d, 0, 0);
  return recortar(c);
}
