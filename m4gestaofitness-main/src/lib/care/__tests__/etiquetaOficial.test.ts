import { describe, it, expect } from "vitest";
import { desenharEtiqueta, GEO, CMYK, urlQrOficial, nomeArquivoEtiquetas } from "../etiquetaOficial";

type Cmyk = readonly [number, number, number, number];
type Forma = { x: number; y: number; w: number; h: number; r: number; cor: Cmyk };

/** Ponto dentro de um retângulo de cantos arredondados. */
function dentro(f: { x: number; y: number; w: number; h: number; r: number }, px: number, py: number) {
  if (px < f.x || px > f.x + f.w || py < f.y || py > f.y + f.h) return false;
  const r = f.r;
  if (r <= 0) return true;
  const cx = px < f.x + r ? f.x + r : px > f.x + f.w - r ? f.x + f.w - r : px;
  const cy = py < f.y + r ? f.y + r : py > f.y + f.h - r ? f.y + f.h - r : py;
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r + 1e-9;
}

/**
 * Documento falso que grava só o que pinta. Serve de rasterizador de pontos:
 * aplica o algoritmo do pintor respeitando o clip vigente.
 */
function docFalso() {
  const pinturas: { forma: Forma; clip: Forma | null }[] = [];
  let cor: Cmyk = CMYK.branco;
  let clip: Forma | null = null;
  const pilha: (Forma | null)[] = [];
  let pendente: Forma | null = null;
  const fonte: string[] = [];

  const doc = {
    setFillColor: (...c: number[]) => { cor = c as unknown as Cmyk; },
    setDrawColor: () => {},
    setLineWidth: () => {},
    setLineJoin: () => {},
    setLineCap: () => {},
    setTextColor: () => {},
    setFontSize: () => {},
    setFont: (_f: string, peso: string) => { fonte.push(peso); },
    getTextWidth: (t: string) => t.length * 2,
    text: () => {},
    roundedRect: (x: number, y: number, w: number, h: number, r: number, _ry: number, estilo: string | null) => {
      const forma: Forma = { x, y, w, h, r, cor };
      if (estilo === "F") pinturas.push({ forma, clip });
      else if (estilo === null) pendente = forma;
    },
    rect: (x: number, y: number, w: number, h: number, _e: string) => {
      pinturas.push({ forma: { x, y, w, h, r: 0, cor }, clip });
    },
    saveGraphicsState: () => { pilha.push(clip); },
    restoreGraphicsState: () => { clip = pilha.pop() ?? null; },
    clip: () => { clip = pendente; },
    discardPath: () => { pendente = null; },
    internal: { write: () => {}, getCoordinateString: (v: number) => v, getVerticalCoordinateString: (v: number) => v },
  };

  const corEm = (px: number, py: number): Cmyk => {
    let out: Cmyk = CMYK.branco;
    for (const p of pinturas) {
      if (p.clip && !dentro(p.clip, px, py)) continue;
      if (dentro(p.forma, px, py)) out = p.forma.cor;
    }
    return out;
  };

  return { doc, corEm, fonte };
}

const qrCheio = Array.from({ length: 33 }, () => Array.from({ length: 33 }, () => true));

function render(nome = "Leg Press 45") {
  const f = docFalso();
  desenharEtiqueta(f.doc as never, { unitCode: "RDP", seq: 170, nome, qrModulos: qrCheio });
  return f;
}

describe("moldura âmbar da etiqueta oficial", () => {
  const cantos: [number, number][] = [
    [1.8, 3],
    [55.6, 3],
    [1.8, 79.4],
    [55.6, 79.4],
  ];

  it.each(cantos)("o canto (%s, %s) mm continua âmbar", (x, y) => {
    expect(render().corEm(x, y)).toEqual(CMYK.ambar);
  });

  it("nada desenhado depois do painel escapa da curva dele", () => {
    // um ponto do canto inferior do painel que está fora do arredondamento
    const p = GEO.painel;
    const canto = { x: p.x + 0.2, y: p.y + p.h - 0.2 };
    expect(render("Um nome bem comprido de máquina").corEm(canto.x, canto.y)).toEqual(CMYK.ambar);
  });

  it("o miolo do painel segue preto rico", () => {
    expect(render().corEm(GEO.pagW / 2, 12)).toEqual(CMYK.pretoRico);
  });
});

describe("pesos da tipografia", () => {
  it("número em Bold e nome em SemiBold", () => {
    const { fonte } = render();
    expect(fonte).toEqual(["bold", "bold", "semibold"]);
  });
});

describe("conteúdo e nome do arquivo", () => {
  it("o QR usa a forma compacta", () => {
    expect(urlQrOficial("rdp", 170)).toBe("https://m4gestaofitness.com.br/care/m/RDP170");
  });

  it("nomeia por unidade e faixa", () => {
    expect(nomeArquivoEtiquetas("rdp", [170])).toBe("M4Care_RDP_170_etiquetas_CMYK.pdf");
  });
});
