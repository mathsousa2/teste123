// A imagem do relatório de despesas do mês (PNG), desenhada AQUI: sem serviço
// de fora (QuickChart e afins mandariam os gastos da pessoa para terceiros), sem
// binário nativo e sem fonte do sistema — os glifos do Sora e do Manrope e o
// logo horizontal da M4 vêm já rasterizados em `fonte-grafico.gen.ts`
// (scripts/gerar_fonte_grafico.cjs). Só `node:zlib`.
//
// Desenho: o quadro «Gastos-Relatorio» aprovado pelo Gustavo em 06/12 (540 px
// de largura; aqui tudo em dobro, 1080). Cabeçalho marinho com o logo,
// «RELATÓRIO DE DESPESAS» em verde, o nome da pessoa e o mês; corpo creme com
// três cartões (total, comparação com o mês anterior, maior gasto), barras por
// categoria nas cores das categorias e colunas por semana (a maior em verde);
// rodapé «Gerado pelo Matheus IV em … · m4gestaofitness.com.br».

import { deflateSync, inflateSync } from "node:zlib";
import { FONTES_GRAFICO, LOGO_GRAFICO, LOGO_PLANILHA, type FonteGerada, type LogoGerado } from "./fonte-grafico.gen";
import {
  CORES_CATEGORIA,
  mesAnterior,
  mesTitulo,
  nomeMes,
  porcento,
  reais,
  variacao,
  variacaoTexto,
  type ResumoGastos,
} from "./despesas";
import { localDeInstante } from "./tempo";

type Cor = [number, number, number];
const hex = (h: string): Cor => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export const CORES_GRAFICO = {
  marinho: hex("#0F2E3D"),
  faixa: hex("#143847"),
  verde: hex("#90D67C"),
  areia: hex("#E5E1DA"),
  creme: hex("#F4F1EA"),
  branco: hex("#FFFFFF"),
  cinzaTopo: hex("#A9BCC1"),
  suave: hex("#55666A"),
  menos: hex("#1F7A44"),
  mais: hex("#B3261E"),
};

type NomeFonte = keyof typeof FONTES_GRAFICO;

// ── Fontes ──────────────────────────────────────────────────────────────────

type Glifo = { avanco: number; w: number; h: number; dx: number; dy: number; alfa: Uint8Array | null };
type Fonte = { glifos: Map<string, Glifo> };
const cacheFontes = new Map<string, Fonte>();

function fonte(nome: NomeFonte): Fonte {
  const pronta = cacheFontes.get(nome);
  if (pronta) return pronta;
  const g: FonteGerada = FONTES_GRAFICO[nome];
  const bytes = inflateSync(Buffer.from(g.dados, "base64"));
  const glifos = new Map<string, Glifo>();
  let pos = 0;
  [...g.chars].forEach((c, i) => {
    const [avanco, w, h, dx, dy] = g.metricas.slice(i * 5, i * 5 + 5);
    glifos.set(c, { avanco, w, h, dx, dy, alfa: w && h ? bytes.subarray(pos, pos + w * h) : null });
    pos += w * h;
  });
  const f = { glifos };
  cacheFontes.set(nome, f);
  return f;
}

/** Letra que a fonte não tem: a mesma sem acento; senão «?». */
function glifo(f: Fonte, c: string): Glifo {
  return f.glifos.get(c) ?? f.glifos.get(c.normalize("NFD").replace(/[̀-ͯ]/g, "")) ?? f.glifos.get("?")!;
}

export function larguraTexto(nome: NomeFonte, texto: string, espaco = 0): number {
  const f = fonte(nome);
  const cs = [...texto];
  return cs.reduce((s, c) => s + glifo(f, c).avanco, 0) + espaco * Math.max(0, cs.length - 1);
}

// ── Tela ────────────────────────────────────────────────────────────────────

export class Tela {
  readonly px: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
    fundo: Cor,
  ) {
    this.px = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) this.px.set(fundo, i * 3);
  }

  misturar(x: number, y: number, cor: Cor, a: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const i = (y * this.w + x) * 3;
    if (a >= 255) {
      this.px.set(cor, i);
      return;
    }
    for (let k = 0; k < 3; k++) this.px[i + k] = Math.round((cor[k] * a + this.px[i + k] * (255 - a)) / 255);
  }

  /** Retângulo com cantos arredondados (borda suave). `soTopo`: só os dois de cima. */
  retangulo(x: number, y: number, w: number, h: number, cor: Cor, raio = 0, soTopo = false) {
    const x0 = Math.round(x), y0 = Math.round(y), x1 = Math.round(x + w), y1 = Math.round(y + h);
    const r = Math.min(raio, (x1 - x0) / 2, (y1 - y0) / (soTopo ? 1 : 2));
    for (let yy = Math.max(0, y0); yy < Math.min(this.h, y1); yy++) {
      for (let xx = Math.max(0, x0); xx < Math.min(this.w, x1); xx++) {
        let a = 255;
        if (r > 0) {
          const emBaixo = yy >= y1 - r;
          const cx = xx < x0 + r ? x0 + r : xx >= x1 - r ? x1 - r : null;
          const cy = yy < y0 + r ? y0 + r : emBaixo && !soTopo ? y1 - r : null;
          if (cx != null && cy != null) {
            const d = Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy);
            a = d <= r - 0.5 ? 255 : d >= r + 0.5 ? 0 : Math.round((r + 0.5 - d) * 255);
          }
        }
        this.misturar(xx, yy, cor, a);
      }
    }
  }

  /** A faixa inclinada do cabeçalho: tudo à direita de uma reta que desce para a esquerda. */
  faixaInclinada(xTopo: number, inclinacao: number, ate: number, cor: Cor) {
    for (let y = 0; y < Math.min(ate, this.h); y++) {
      const borda = xTopo - inclinacao * y;
      for (let x = Math.max(0, Math.floor(borda)); x < this.w; x++) {
        const cobre = Math.min(1, Math.max(0, x + 1 - borda));
        this.misturar(x, y, cor, Math.round(cobre * 255));
      }
    }
  }

  /** Texto com a linha de base em `y`. `espaco`: entre letras, em px. Devolve a largura. */
  texto(nome: NomeFonte, texto: string, x: number, y: number, cor: Cor, alinhar: "esq" | "dir" | "centro" = "esq", espaco = 0): number {
    const f = fonte(nome);
    const largura = larguraTexto(nome, texto, espaco);
    let cx = alinhar === "esq" ? x : alinhar === "dir" ? x - largura : x - largura / 2;
    for (const c of texto) {
      const g = glifo(f, c);
      if (g.alfa) {
        const gx = Math.round(cx + g.dx);
        const gy = Math.round(y - g.dy);
        for (let yy = 0; yy < g.h; yy++) for (let xx = 0; xx < g.w; xx++) this.misturar(gx + xx, gy + yy, cor, g.alfa[yy * g.w + xx]);
      }
      cx += g.avanco + espaco;
    }
    return largura;
  }

  /** Corta o texto com «…» para caber em `max` px. */
  caber(nome: NomeFonte, texto: string, max: number): string {
    if (larguraTexto(nome, texto) <= max) return texto;
    let t = texto;
    while (t.length > 1 && larguraTexto(nome, `${t}…`) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  }

  /** Uma imagem RGBA (o logo) com o canto de cima à esquerda em (x, y). */
  imagem(img: { largura: number; altura: number; rgba: Uint8Array }, x: number, y: number) {
    for (let yy = 0; yy < img.altura; yy++) {
      for (let xx = 0; xx < img.largura; xx++) {
        const i = (yy * img.largura + xx) * 4;
        this.misturar(x + xx, y + yy, [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]], img.rgba[i + 3]);
      }
    }
  }

  png(): Uint8Array {
    return pngDe(this.w, this.h, this.px, 3);
  }
}

function logoDe(l: LogoGerado) {
  return { largura: l.largura, altura: l.altura, rgba: new Uint8Array(inflateSync(Buffer.from(l.rgba, "base64"))) };
}

/** O logo horizontal da M4 (creme + verde, fundo transparente) em PNG — para a faixa da planilha. */
export function logoPlanilhaPng(): { png: Uint8Array; largura: number; altura: number } {
  const l = logoDe(LOGO_PLANILHA);
  return { png: pngDe(l.largura, l.altura, l.rgba, 4), largura: l.largura, altura: l.altura };
}

// ── PNG ─────────────────────────────────────────────────────────────────────

function pngDe(w: number, h: number, px: Uint8Array, canais: 3 | 4): Uint8Array {
  const linha = w * canais + 1;
  const cru = Buffer.alloc(linha * h);
  for (let y = 0; y < h; y++) {
    cru[y * linha] = 0;
    cru.set(px.subarray(y * w * canais, (y + 1) * w * canais), y * linha + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = canais === 4 ? 6 : 2; // RGBA ou RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(cru, { level: 9 })),
    bloco("IEND", Buffer.alloc(0)),
  ]);
}

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const x of b) c = TABELA_CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo: string, dados: Buffer): Buffer {
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, "ascii"), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tam, corpo, crc]);
}

// ── O relatório ─────────────────────────────────────────────────────────────

/** «01/12/2026 às 8h» / «às 8h05», no relógio de São Paulo. */
export function geradoEmTexto(instante: Date): string {
  const l = localDeInstante(instante);
  const h = Number(l.slice(11, 13));
  const m = l.slice(14, 16);
  return `${l.slice(8, 10)}/${l.slice(5, 7)}/${l.slice(0, 4)} às ${h}h${m === "00" ? "" : m}`;
}

export type DadosGrafico = {
  resumo: ResumoGastos;
  /** O mês anterior, para o cartão «Comparado a…» (`null` = sem gasto lá). */
  anterior: ResumoGastos | null;
  semanas: { rotulo: string; totalCentavos: number }[];
  /** O nome inteiro da pessoa, como está na lista do Matheus IV. */
  nome: string;
  geradoEm: Date;
  /** Parcelas de compras parceladas que vencem depois deste mês. 0/ausente = sem a faixa. */
  aVencerCentavos?: number;
};

const L = 1080; // largura (o quadro tem 540; tudo em dobro)
const PAD = 44; // 22 × 2
const TOPO = 292; // a altura do cabeçalho marinho

/** O PNG do relatório do mês, no desenho aprovado. */
export function graficoGastosPng(d: DadosGrafico): Uint8Array {
  const c = CORES_GRAFICO;
  const r = d.resumo;
  const linhas = r.porCategoria;
  const nCat = Math.max(1, linhas.length);
  const yKpi = TOPO + 36;
  const hKpi = 180;
  // A faixa «Parcelas a vencer» (06/12) só entra quando há compra parcelada: sem ela o desenho é o aprovado.
  const aVencer = d.aVencerCentavos ?? 0;
  const yPar = yKpi + hKpi + 28;
  const hPar = aVencer ? 96 : 0;
  const yCat = yPar + (hPar ? hPar + 28 : 0);
  const hCat = 96 + nCat * 54 + 14;
  const ySem = yCat + hCat + 28;
  const hSem = 364;
  const yRod = ySem + hSem + 32;
  const altura = yRod + 72;
  const t = new Tela(L, altura, c.creme);

  // ── Cabeçalho ──
  t.retangulo(0, 0, L, TOPO, c.marinho);
  t.faixaInclinada(925, 0.532, TOPO, c.faixa);
  const logo = logoDe(LOGO_GRAFICO);
  t.imagem(logo, PAD, 40);
  t.texto("medio22", "Matheus IV", L - PAD, 40 + logo.altura / 2 + 8, c.cinzaTopo, "dir");
  t.texto("forte20", "RELATÓRIO DE DESPESAS", PAD, 150, c.verde, "esq", 2.2);
  t.texto("nome", t.caber("nome", d.nome || "Seus gastos", L - 2 * PAD), PAD, 206, c.areia);
  t.texto("texto26", mesTitulo(r.mes), PAD, 250, c.cinzaTopo);

  // ── Os três cartões ──
  const wKpi = (L - 2 * PAD - 2 * 20) / 3;
  const mesAnt = nomeMes(mesAnterior(`${r.mes}-01`)).split(" de ")[0];
  const v = variacao(r.totalCentavos, d.anterior?.totalCentavos);
  const dif = d.anterior ? r.totalCentavos - d.anterior.totalCentavos : 0;
  const maior = linhas[0];
  const kpis: { rotulo: string[]; valor: string; sub: string; corSub: Cor; forteSub: boolean }[] = [
    { rotulo: ["TOTAL DO MÊS"], valor: reais(r.totalCentavos), sub: `${r.quantos} ${r.quantos === 1 ? "lançamento" : "lançamentos"}`, corSub: c.suave, forteSub: false },
    {
      rotulo: ["COMPARADO A", mesAnt.toUpperCase()],
      valor: variacaoTexto(v),
      sub: v == null ? `sem gastos em ${mesAnt}` : dif === 0 ? "o mesmo valor" : `${reais(Math.abs(dif)).replace(/,\d\d$/, "")} ${dif < 0 ? "a menos" : "a mais"}`,
      corSub: v == null || dif === 0 ? c.suave : dif < 0 ? c.menos : c.mais,
      forteSub: v != null && dif !== 0,
    },
    { rotulo: ["MAIOR GASTO"], valor: maior?.categoria ?? "—", sub: maior ? `${porcento(maior.fracao)} do total` : "nenhum gasto", corSub: c.suave, forteSub: false },
  ];
  kpis.forEach((k, i) => {
    const x = PAD + i * (wKpi + 20);
    t.retangulo(x, yKpi, wKpi, hKpi, c.branco, 28);
    const xi = x + 28;
    const larg = wKpi - 56;
    k.rotulo.forEach((linha, j) => t.texto("forte20", t.caber("forte20", linha, larg), xi, yKpi + 48 + j * 28, c.suave, "esq", 1.6));
    const yv = yKpi + 48 + (k.rotulo.length - 1) * 28 + 46;
    t.texto("kpi", t.caber("kpi", k.valor, larg), xi, yv, c.marinho);
    t.texto(k.forteSub ? "forte22" : "texto22", t.caber("texto22", k.sub, larg), xi, yv + 36, k.corSub);
  });

  // ── Parcelas a vencer ──
  if (aVencer) {
    t.retangulo(PAD, yPar, L - 2 * PAD, hPar, c.branco, 28);
    t.retangulo(PAD + 28, yPar + 26, 8, hPar - 52, c.verde, 4);
    t.texto("forte20", "PARCELAS A VENCER", PAD + 56, yPar + hPar / 2 + 8, c.suave, "esq", 1.6);
    const xv = L - PAD - 32;
    const resto = "nos próximos meses";
    t.texto("texto22", resto, xv, yPar + hPar / 2 + 8, c.suave, "dir");
    t.texto("forte26", reais(aVencer), xv - larguraTexto("texto22", resto) - 16, yPar + hPar / 2 + 9, c.marinho, "dir");
  }

  // ── Por categoria ──
  t.retangulo(PAD, yCat, L - 2 * PAD, hCat, c.branco, 28);
  const xc = PAD + 32;
  t.texto("secao", "Por categoria", xc, yCat + 56, c.marinho);
  const xBarra = xc + 184 + 20;
  const xValor = L - PAD - 32;
  const wBarra = xValor - 192 - 20 - xBarra;
  const topoCat = linhas[0]?.totalCentavos ?? 0;
  if (!linhas.length) t.texto("medio26", "Nenhum gasto anotado neste mês.", xc, yCat + 112, c.suave);
  linhas.forEach((l, i) => {
    const y = yCat + 92 + i * 54; // topo da linha
    t.texto("medio26", t.caber("medio26", l.categoria, 184), xc, y + 23, c.marinho);
    t.retangulo(xBarra, y + 4, wBarra, 28, c.areia, 14);
    const w = topoCat ? Math.max(28, Math.round((wBarra * l.totalCentavos) / topoCat)) : 0;
    if (w) t.retangulo(xBarra, y + 4, w, 28, hex(CORES_CATEGORIA[l.categoria]), 14);
    t.texto("forte26", reais(l.totalCentavos), xValor, y + 23, c.marinho, "dir");
  });

  // ── Por semana ──
  t.retangulo(PAD, ySem, L - 2 * PAD, hSem, c.branco, 28);
  t.texto("secao", "Por semana", xc, ySem + 56, c.marinho);
  const wArea = L - 2 * PAD - 64;
  const wCol = wArea / Math.max(1, d.semanas.length);
  const maxSem = Math.max(0, ...d.semanas.map((s) => s.totalCentavos));
  const base = ySem + hSem - 64; // pé das colunas
  d.semanas.forEach((s, i) => {
    const cx = xc + wCol * i + wCol / 2;
    const h = maxSem ? Math.round((180 * s.totalCentavos) / maxSem) : 0;
    if (h > 0) t.retangulo(cx - 44, base - h, 88, h, s.totalCentavos === maxSem ? c.verde : c.marinho, 16, true);
    t.texto("forte22", reais(s.totalCentavos), cx, base - h - 16, c.marinho, "centro");
    t.texto("texto22", s.rotulo, cx, base + 38, c.suave, "centro");
  });

  // ── Rodapé ──
  t.retangulo(0, yRod, L, 2, c.areia);
  t.texto("texto20", `Gerado pelo Matheus IV em ${geradoEmTexto(d.geradoEm)}`, PAD, yRod + 44, c.suave);
  t.texto("texto20", "m4gestaofitness.com.br", L - PAD, yRod + 44, c.suave, "dir");
  return t.png();
}
