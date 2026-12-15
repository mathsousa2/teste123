// Modelo 3D em DXF (AutoCAD R12, texto puro) — o «DWG» do botão Baixar: o AutoCAD abre e um
// «Salvar como» já grava o .dwg (o navegador não escreve DWG, formato fechado). Cada peça vira uma
// malha POLYFACE (vértices soldados, arestas entre triângulos do mesmo plano escondidas, para a
// parede não aparecer riscada na diagonal). Camada = pavimento + tipo da peça (TERREO_PAREDE…);
// cor = a ACI mais próxima da cor da tela (R12 não tem cor verdadeira). Unidade: metro, z para cima.
// As peças chegam das mesmas leituras da cena que fazem o IFC (pecasDaCena, em exportarIfc.ts).

export type Peca3d = {
  /** null = no terreno (rua, grama, vizinhos) */
  pavimento: string | null;
  nome: string;
  /** triângulos: x, y, z de cada vértice, 9 números por triângulo */
  tris: ArrayLike<number>;
  cor?: [number, number, number];
  /** escrito no topo da peça (o modelo da máquina) */
  rotulo?: string;
};

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Nome de camada só com A–Z, 0–9 e _ (R12 não aceita acento nem espaço). */
export const nomeCamada = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "MODELO";

/** Texto do DXF: fora do ANSI vira \U+ do AutoCAD. */
const textoDxf = (t: string) =>
  t.replace(/[^\x20-\x7e]/g, (ch) => `\\U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`);

// ---------- cor: a paleta ACI (1–255) e a mais próxima ----------

const PALETA_ACI: [number, number, number][] = (() => {
  const p: [number, number, number][] = [[0, 0, 0]];
  const base: [number, number, number][] = [
    [255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], [255, 255, 255], [128, 128, 128], [192, 192, 192],
  ];
  p.push(...base);
  const brilho = [1, 0.65, 0.5, 0.3, 0.15];
  for (let i = 10; i <= 249; i++) {
    const h = ((i - 10) / 10) * 15, // 24 matizes de 15°
      sub = i % 10,
      v = brilho[sub >> 1],
      s = sub % 2 ? 0.5 : 1;
    const f = (k: number) => {
      const kk = (k + h / 60) % 6;
      return v * (1 - s * Math.max(0, Math.min(kk, 4 - kk, 1)));
    };
    p.push([Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]);
  }
  for (const g of [51, 80, 105, 130, 190, 255]) p.push([g, g, g]);
  return p;
})();

/** Cor linear do three (0–1) → índice ACI mais próximo (sem o 7, que vira preto no fundo branco). */
export function aciMaisProxima(c: [number, number, number]): number {
  const srgb = c.map((x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
  let melhor = 8,
    dist = Infinity;
  for (let i = 1; i < PALETA_ACI.length; i++) {
    if (i === 7) continue;
    const [r, g, b] = PALETA_ACI[i];
    const d = (r - srgb[0]) ** 2 + (g - srgb[1]) ** 2 + (b - srgb[2]) ** 2;
    if (d < dist) [dist, melhor] = [d, i];
  }
  return melhor;
}

// ---------- malha ----------

/** Índices 16 bits com sinal: até 32 767 vértices e faces por POLYFACE — peça maior sai em pedaços. */
const MAX_POLYFACE = 32000;

function polyface(camada: string, cor: number, tris: ArrayLike<number>, ini: number, fim: number): string[] {
  const idx = new Map<string, number>();
  const verts: number[] = [];
  const faces: [number, number, number][] = [];
  const v = (k: number) => {
    const chave = `${n(tris[k])},${n(tris[k + 1])},${n(tris[k + 2])}`;
    let i = idx.get(chave);
    if (i === undefined) {
      i = verts.length / 3 + 1;
      idx.set(chave, i);
      verts.push(tris[k], tris[k + 1], tris[k + 2]);
    }
    return i;
  };
  const normais: [number, number, number][] = [];
  for (let t = ini; t < fim; t++) {
    const k = t * 9;
    const f: [number, number, number] = [v(k), v(k + 3), v(k + 6)];
    if (f[0] === f[1] || f[1] === f[2] || f[0] === f[2]) continue; // triângulo degenerado
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, j) => tris[k + j]);
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    faces.push(f);
    normais.push([nx / l, ny / l, nz / l]);
  }
  if (!faces.length) return [];
  // aresta compartilhada por dois triângulos do mesmo plano = diagonal do quadrado: escondida
  const arestas = new Map<string, number[]>();
  faces.forEach((f, fi) => {
    for (let j = 0; j < 3; j++) {
      const a = f[j], b = f[(j + 1) % 3];
      const ch = a < b ? `${a}-${b}` : `${b}-${a}`;
      (arestas.get(ch) ?? arestas.set(ch, []).get(ch)!).push(fi);
    }
  });
  const escondida = (a: number, b: number) => {
    const fs = arestas.get(a < b ? `${a}-${b}` : `${b}-${a}`)!;
    if (fs.length !== 2) return false;
    const [p, q] = [normais[fs[0]], normais[fs[1]]];
    return p[0] * q[0] + p[1] * q[1] + p[2] * q[2] > 0.999;
  };

  const out = [
    "0", "POLYLINE", "8", camada, "62", String(cor), "66", "1",
    "10", "0", "20", "0", "30", "0", "70", "64", "71", String(verts.length / 3), "72", String(faces.length),
  ];
  for (let i = 0; i < verts.length; i += 3)
    out.push("0", "VERTEX", "8", camada, "10", n(verts[i]), "20", n(verts[i + 1]), "30", n(verts[i + 2]), "70", "192");
  for (const f of faces) {
    out.push("0", "VERTEX", "8", camada, "10", "0", "20", "0", "30", "0", "70", "128");
    for (let j = 0; j < 3; j++) out.push(String(71 + j), String(escondida(f[j], f[(j + 1) % 3]) ? -f[j] : f[j]));
  }
  out.push("0", "SEQEND", "8", camada);
  return out;
}

export function modeloDxf3d(opts: { titulo: string; pecas: Peca3d[] }): string {
  // em pedaços: um push(...) de centenas de milhares de linhas estoura a pilha
  const ents: string[][] = [];
  const camadas = new Map<string, number>();
  const usa = (nome: string, cor: number) => {
    if (!camadas.has(nome)) camadas.set(nome, cor);
    return nome;
  };

  for (const p of opts.pecas) {
    const camada = usa(nomeCamada(`${p.pavimento ?? "Terreno"} ${p.nome}`), 8);
    const cor = p.cor ? aciMaisProxima(p.cor) : 8;
    if (camadas.get(camada) === 8) camadas.set(camada, cor); // a camada fica com a cor da 1ª peça
    const nt = Math.floor(p.tris.length / 9);
    for (let t = 0; t < nt; t += MAX_POLYFACE) ents.push(polyface(camada, cor, p.tris, t, Math.min(nt, t + MAX_POLYFACE)));
    if (p.rotulo && nt) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < p.tris.length; i += 3) {
        x0 = Math.min(x0, p.tris[i]); x1 = Math.max(x1, p.tris[i]);
        y0 = Math.min(y0, p.tris[i + 1]); y1 = Math.max(y1, p.tris[i + 1]);
        z1 = Math.max(z1, p.tris[i + 2]);
      }
      const cam = usa(nomeCamada(`${p.pavimento ?? "Terreno"} ${p.nome} nomes`), 7);
      const [x, y, z] = [(x0 + x1) / 2, (y0 + y1) / 2, z1 + 0.02];
      ents.push([
        "0", "TEXT", "8", cam, "10", n(x), "20", n(y), "30", n(z), "40", "0.15",
        "1", textoDxf(p.rotulo), "72", "1", "73", "2", "11", n(x), "21", n(y), "31", n(z),
      ]);
    }
  }

  const tabela = [...camadas].flatMap(([nome, cor]) => ["0", "LAYER", "2", nome, "70", "0", "62", String(cor), "6", "CONTINUOUS"]);
  const cabeca = [
    "999", textoDxf(`${opts.titulo} - modelo 3D do M4 (metros)`),
    "0", "SECTION", "2", "HEADER",
    "9", "$ACADVER", "1", "AC1009",
    "9", "$INSUNITS", "70", "6", // metros
    "0", "ENDSEC",
    "0", "SECTION", "2", "TABLES",
    "0", "TABLE", "2", "LAYER", "70", String(camadas.size),
    ...tabela,
    "0", "ENDTAB",
    "0", "ENDSEC",
    "0", "SECTION", "2", "ENTITIES",
  ];
  return [cabeca, ...ents, ["0", "ENDSEC", "0", "EOF"]].map((xs) => xs.join("\n")).filter(Boolean).join("\n");
}
