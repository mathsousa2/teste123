/**
 * Plantas do imóvel (Gustavo 11/12/2026): a planta 2D de cada andar/mezanino e as FORMAS desenhadas sobre ela, cada
 * uma ligada a uma área já cadastrada do imóvel («ir formando formatos geométricos … ligando a área que eu selecionei
 * da planta a uma área já criada do imóvel»). A planta-base é dado da unidade (m4_unidade_plantas, 0240), por andar ou mezanino de cada imóvel;
 * as formas ficam em m4_unidade_area_formas (0235), no mesmo quadro do Zelo: decímetros, y para baixo (10 por metro).
 * Com as formas, a área de cada equipamento sai da posição dele no mapa (care_machines.area_id).
 */
import type { LugarDoImovel } from "@/lib/m4/areasUnidade";

export type Pt = [number, number];

export type Forma = { id: string; andarId: string; mezaninoId: string | null; areaId: string | null; escadaId?: string | null; elevadorId?: string | null; pontos: Pt[] };

/** Zona do mapa do Zelo (contorno que o Zelo já tem: recepção, vestiário, escada…). */
export type ZonaZelo = { nome: string; pontos: Pt[] };

/** Desenho do andar no Zelo: o restaurado do executivo (0233/0234) quando existe, senão walls/stairs. */
export type BasePlanta = {
  chaveZelo: string;
  W: number;
  H: number;
  rotacao: 0 | 90 | 180 | 270;
  paredes: string;
  paredesCheias: string;
  escadas: string;
  portas: string;
  vidros: string;
  loucas: string;
  zonas: ZonaZelo[];
};

/**
 * Qual andar do Zelo desenha cada lugar do imóvel. O Zelo nomeia os andares por chave (terreo, subsolo, mezanino,
 * piso1, piso2); o M4 por nível. Só o imóvel principal tem mapa no Zelo.
 */
export function chaveZeloDoLugar(nivel: number, noMezanino: boolean): string | null {
  if (noMezanino) return "mezanino";
  if (nivel === 0) return "terreo";
  if (nivel === -1) return "subsolo";
  if (nivel >= 1 && nivel <= 9) return `piso${nivel}`;
  return null;
}

/** «M 1.8 1.8 L 144.8 1.8 … Z» → pontos (só o primeiro anel). */
export function pontosDoCaminho(d: string): Pt[] {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const pts: Pt[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]);
  if (pts.length > 1) {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    if (a[0] === b[0] && a[1] === b[1]) pts.pop();
  }
  return pts;
}

export const caminhoDosPontos = (pts: readonly Pt[]) => (pts.length ? "M" + pts.map((p) => `${p[0]} ${p[1]}`).join("L") + "Z" : "");

/** Metragem da forma (quadro em decímetros → m²). */
export function m2DaForma(pts: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2 / 100;
}

export function centroDaForma(pts: readonly Pt[]): Pt {
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}

/** Ponto dentro do polígono (raio). */
export function pontoNaForma(x: number, y: number, pts: readonly Pt[]): boolean {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/**
 * A área de um ponto do mapa: a forma LIGADA mais justa que o contém (uma sala dentro do salão ganha do salão).
 * null = fora de toda forma ligada.
 */
export function areaDoPonto(x: number, y: number, formas: readonly Pick<Forma, "areaId" | "escadaId" | "elevadorId" | "pontos">[]): string | null {
  // a forma MENOR que contém o ponto vence; se ela é escada/elevador (0242), o equipamento não ganha área por ela
  let melhor: { area: string | null; m2: number } | null = null;
  for (const f of formas) {
    if (!formaLigada(f) || !pontoNaForma(x, y, f.pontos)) continue;
    const m = m2DaForma(f.pontos);
    if (!melhor || m < melhor.m2) melhor = { area: f.areaId ?? null, m2: m };
  }
  return melhor?.area ?? null;
}

export const MIN_M2_FORMA = 0.5;

export function erroDaForma(pts: readonly Pt[]): string | null {
  if (pts.length < 3) return "Uma forma precisa de pelo menos 3 pontos.";
  if (pts.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return "Há um ponto inválido na forma.";
  if (pts.length > 200) return "A forma tem pontos demais (máximo 200).";
  if (m2DaForma(pts) < MIN_M2_FORMA) return "A forma é pequena demais (menos de 0,5 m²).";
  return null;
}

const sem = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Sugere a área para uma zona do Zelo pelo nome («VESTIÁRIO FEMININO» → «Vestiário feminino»; «RECEPÇÃO» →
 * «Entrada / Recepção»). Só sugere quando UMA área bate; a pessoa confirma.
 */
export function sugerirArea(nomeZona: string, areas: readonly { id: string; nome: string }[]): string | null {
  const z = sem(nomeZona);
  if (!z) return null;
  const exatas = areas.filter((a) => sem(a.nome) === z);
  if (exatas.length === 1) return exatas[0].id;
  const contem = areas.filter((a) => {
    const n = sem(a.nome);
    return n.split(" ").filter((p) => p.length > 3).some((p) => z.split(" ").includes(p)) && (n.includes(z) || z.includes(n) || n.split(" ").some((p) => p.length > 3 && z.startsWith(p)));
  });
  return contem.length === 1 ? contem[0].id : null;
}

/** Lugares do imóvel que têm planta no Zelo (só o imóvel principal tem mapa). */
export function lugaresComPlanta(
  lugares: readonly LugarDoImovel[],
  nivelDoAndar: (andarId: string) => number,
  chavesNoZelo: readonly string[],
): { lugar: LugarDoImovel; chaveZelo: string | null }[] {
  return lugares.map((l) => {
    const ch = chaveZeloDoLugar(nivelDoAndar(l.andarId), !!l.mezaninoId);
    return { lugar: l, chaveZelo: ch && chavesNoZelo.includes(ch) ? ch : null };
  });
}

/** Pontas das paredes: a forma «gruda» nelas para ligar pontos da planta. */
export function pontasDasParedes(caminho: string): Pt[] {
  const n = (caminho.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const vistos = new Set<string>();
  const r: Pt[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) {
    const k = `${n[i]},${n[i + 1]}`;
    if (!vistos.has(k)) {
      vistos.add(k);
      r.push([n[i], n[i + 1]]);
    }
  }
  return r;
}

export function grudar(p: Pt, pontas: readonly Pt[], raio = 4): Pt {
  let melhor: Pt | null = null;
  let dist = raio;
  for (const q of pontas) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < dist) {
      dist = d;
      melhor = q;
    }
  }
  return melhor ?? [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2];
}

/**
 * Escada ou elevador do prédio que o nome do contorno sugere (Gustavo 11/12: as escadas já estão em Áreas, a planta só
 * liga). «ESCADA (CENTRAL)» → «Escada 1 · Central»; se o lugar só tem UMA escada, é ela. Mesmo para elevador/plataforma.
 */
export function sugerirCirculacao(nomeZona: string, itens: readonly { id: string; tipo: "escada" | "elevador" | "plataforma"; nome: string | null }[]): string | null {
  const z = sem(nomeZona);
  for (const tipo of ["escada", "elevador", "plataforma"] as const) {
    if (!z.split(" ").includes(tipo)) continue;
    const doTipo = itens.filter((i) => i.tipo === tipo);
    const pelo = doTipo.filter((i) => i.nome && sem(i.nome) && z.split(" ").some((w) => w.length > 2 && sem(i.nome!).split(" ").includes(w)));
    if (pelo.length === 1) return pelo[0].id;
    return doTipo.length === 1 ? doTipo[0].id : null;
  }
  return null;
}

/** A forma está ligada a algo (área, escada ou elevador)? */
export const formaLigada = (f: Pick<Forma, "areaId" | "escadaId" | "elevadorId">) => !!(f.areaId || f.escadaId || f.elevadorId);

/**
 * m² de cada forma descontando as formas ligadas a OUTRA coisa (outra área, escada, elevador) cujo centro cai dentro dela:
 * a escada desenhada por cima da Musculação não conta duas vezes (ele, 11/12: «ficou por cima da área de musculação»).
 */
export function m2Liquido(f: Pick<Forma, "id" | "areaId" | "pontos">, todas: readonly Pick<Forma, "id" | "areaId" | "escadaId" | "elevadorId" | "pontos">[]): number {
  const bruto = m2DaForma(f.pontos);
  let dentro = 0;
  for (const o of todas) {
    if (o.id === f.id || !formaLigada(o) || (o.areaId && o.areaId === f.areaId)) continue;
    const mo = m2DaForma(o.pontos);
    if (mo >= bruto) continue;
    const [cx, cy] = centroDaForma(o.pontos);
    if (pontoNaForma(cx, cy, f.pontos)) dentro += mo;
  }
  return Math.max(0, bruto - dentro);
}
