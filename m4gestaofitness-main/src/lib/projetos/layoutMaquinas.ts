// M4 Layout — teste de máquinas no 3D dos projetos (Gustavo, 18/10: «vamos testar no merces
// mesmo, pode escolher»). Doze modelos oficiais da Life Fitness / Hammer Strength (GLB do
// configurador da London Dynamics), comprimidos com gltf-transform (meshopt + texturas WebP 1024):
// 166 MB → 13 MB. Medidas lidas dos originais (metros, em escala real). O plano de fundo é
// ~/Downloads/m4-layout/PROJETO.md.
// Medidas em metros; x para a direita de quem olha da rua, y para o fundo (como mercesSubsolo).

import type { Planta } from "@/lib/projetos/mercesSubsolo";

export type ModeloMaquina = {
  k: string;
  nome: string;
  marca: string;
  zona: "cardio" | "selectorized" | "anilhas" | "peso livre";
  arquivo: string;
  /** esteira pede 2 m livres atrás (folgaDe) */
  esteira?: boolean;
  /** código do fabricante, quando o modelo vem do catálogo do Care */
  codigo?: string | null;
  /** largura (x do modelo) × comprimento (z do modelo) × altura, em metros */
  largura: number;
  comprimento: number;
  altura: number;
};

const BASE = "/projetos/maquinas/lf";
export const MODELOS: ModeloMaquina[] = [
  { k: "esteira", nome: "Esteira Integrity Plus", marca: "Life Fitness", zona: "cardio", arquivo: `${BASE}/esteira.glb`, largura: 0.92, comprimento: 2.09, altura: 1.6 },
  { k: "bike", nome: "Bike Integrity Plus Upright", marca: "Life Fitness", zona: "cardio", arquivo: `${BASE}/bike.glb`, largura: 0.61, comprimento: 1.13, altura: 1.57 },
  { k: "eliptico", nome: "Elíptico Integrity", marca: "Life Fitness", zona: "cardio", arquivo: `${BASE}/eliptico.glb`, largura: 0.77, comprimento: 2.22, altura: 1.68 },
  { k: "leg-press", nome: "Insignia Arc Leg Press", marca: "Life Fitness", zona: "selectorized", arquivo: `${BASE}/leg-press.glb`, largura: 1.13, comprimento: 2.02, altura: 1.65 },
  { k: "leg-curl", nome: "Insignia Seated Leg Curl", marca: "Life Fitness", zona: "selectorized", arquivo: `${BASE}/leg-curl.glb`, largura: 1.01, comprimento: 1.45, altura: 1.48 },
  { k: "leg-extension", nome: "Insignia Leg Extension", marca: "Life Fitness", zona: "selectorized", arquivo: `${BASE}/leg-extension.glb`, largura: 1.06, comprimento: 1.41, altura: 1.48 },
  { k: "pulldown", nome: "Insignia Pulldown", marca: "Life Fitness", zona: "selectorized", arquivo: `${BASE}/pulldown.glb`, largura: 1.25, comprimento: 1.4, altura: 1.94 },
  { k: "abdutora", nome: "Insignia Sit/Stand Hip Abductor", marca: "Life Fitness", zona: "selectorized", arquivo: `${BASE}/abdutora.glb`, largura: 0.81, comprimento: 1.7, altura: 1.48 },
  { k: "supino-iso", nome: "Iso-Lateral Horizontal Bench Press", marca: "Hammer Strength", zona: "anilhas", arquivo: `${BASE}/supino-iso.glb`, largura: 1.62, comprimento: 1.75, altura: 1.07 },
  { k: "remada-tbar", nome: "Iso-Lateral T-Bar Row", marca: "Hammer Strength", zona: "anilhas", arquivo: `${BASE}/remada-tbar.glb`, largura: 1.55, comprimento: 1.63, altura: 1.18 },
  { k: "banco", nome: "Banco Multi Adjustable LBR-MA", marca: "Life Fitness", zona: "peso livre", arquivo: `${BASE}/banco.glb`, largura: 0.74, comprimento: 1.45, altura: 1.03 },
  { k: "rack-halteres", nome: "Rack de halteres 2 andares", marca: "Life Fitness", zona: "peso livre", arquivo: `${BASE}/rack-halteres.glb`, largura: 2.28, comprimento: 0.63, altura: 0.83 },
];

/** Uma máquina no térreo: o centro dela na planta e o giro (graus, anti-horário visto de cima). */
export type Posicao = { k: string; x: number; y: number; giro: number };

/**
 * Layout de teste no térreo (escolhido por mim, 18/10): cardio na frente, de frente para o vidro
 * (esteiras na 1ª fila, 2,00 livres atrás delas; elípticos e bikes na 2ª), anilhas e peso livre
 * no meio, entre a recepção e a escada do mezanino, e as máquinas de placas debaixo do mezanino,
 * numa fileira entre as duas linhas de pilares.
 */
export function layoutTeste(P: Planta): Posicao[] {
  const F = P.FRENTE,
    yb = P.Y_BORDA_FUNDO;
  const pos: Posicao[] = [];
  // 1ª fila: 6 esteiras à esquerda da recepção (que começa em x 10,10), a 0,80 do vidro
  // os modelos vêm com o painel virado para o fundo (+z do GLB): 180° para o aluno olhar o vidro
  // nas versões «Padrão» da Mercês a área de cardio fica vazia (Gustavo, 19/10: «tire os equipamentos
  // da área de cardio de ambas versões»)
  if (!P.CARDIO_VAZIO) {
    for (let i = 0; i < 6; i++) pos.push({ k: "esteira", x: 1.0 + i * 1.55, y: F + 0.8 + 2.09 / 2, giro: 180 });
    // 2ª fila: 3 elípticos e 3 bikes, depois dos 2,00 livres atrás das esteiras
    const y2 = F + 0.8 + 2.09 + 2.0 + 2.22 / 2;
    for (let i = 0; i < 3; i++) pos.push({ k: "eliptico", x: 1.0 + i * 1.4, y: y2, giro: 180 });
    for (let i = 0; i < 3; i++) pos.push({ k: "bike", x: 5.6 + i * 1.3, y: y2, giro: 180 });
  }
  // anilhas e peso livre: no vão do meio, antes da escada do mezanino
  const ym = F + 11;
  pos.push({ k: "supino-iso", x: 3.0, y: ym, giro: 0 });
  pos.push({ k: "remada-tbar", x: 6.2, y: ym, giro: 0 });
  pos.push({ k: "supino-iso", x: 3.0, y: ym + 3.0, giro: 0 });
  pos.push({ k: "remada-tbar", x: 6.2, y: ym + 3.0, giro: 0 });
  for (let i = 0; i < 3; i++) pos.push({ k: "banco", x: 16.0 + i * 1.6, y: ym, giro: 0 });
  pos.push({ k: "rack-halteres", x: 17.6, y: ym + 2.2, giro: 0 });
  // máquinas de placas debaixo do mezanino, entre as linhas de pilares (borda+0,20 e salas)
  const ys = yb + 3.6;
  const ordem = ["leg-press", "leg-curl", "leg-extension", "abdutora", "pulldown"];
  for (let i = 0; i < 10; i++) pos.push({ k: ordem[i % ordem.length], x: 1.4 + i * 2.35, y: ys, giro: 0 });
  return pos;
}

/* ---------- editor (Gustavo, 18/10: «a ferramenta tem como função organizar a disposição dos
   equipamentos, rotacionar, mover, colocar em outro pavimento» e, depois de ler o editor de mapa
   do M4 Zelo, «pode fazer tudo»: copiar/colar, laço, grupo, setas, ímã, grade, trocar de lugar,
   alinhar/distribuir/fileira, folga de uso, obstáculos, cotas, banco e ponte com o Care) ---------- */

export type Piso = "terreo" | "mezanino";
export const PISOS: { k: Piso; nome: string }[] = [
  { k: "terreo", nome: "Térreo" },
  { k: "mezanino", nome: "Mezanino" },
];
/** Uma máquina do layout: o modelo, o centro na planta, o giro e o pavimento. */
export type Item = Posicao & { id: string; piso: Piso };

let seq = 0;
export const novoId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

/** O layout de teste como ponto de partida do editor (tudo no térreo). */
export const layoutInicial = (P: Planta): Item[] =>
  layoutTeste(P).map((p) => ({ ...p, id: novoId(), piso: "terreo" as Piso }));

/*
 * Catálogo do Care (0073/0074): os produtos com modelo 3D entram aqui com k = "care:<id do produto>",
 * registrados pelo editor depois de ler care_products. As medidas de partida são as do cadastro;
 * a cena troca pelas do arquivo assim que ele carrega (medirModelo), porque o footprint do editor
 * é o do 3D — o do cadastro pode estar com a máquina aberta, em uso.
 */
const CATALOGO: ModeloMaquina[] = [];
export const PREFIXO_CATALOGO = "care:";
export function registrarCatalogo(ms: ModeloMaquina[]) {
  const medidos = new Map(CATALOGO.filter((m) => MEDIDOS.has(m.k)).map((m) => [m.k, m]));
  CATALOGO.splice(0, CATALOGO.length, ...ms.map((m) => medidos.get(m.k) ?? m));
}
export const catalogoRegistrado = (): readonly ModeloMaquina[] => CATALOGO;
const MEDIDOS = new Set<string>();
/** Medidas lidas do arquivo (m): x = largura, z = comprimento, y = altura. Devolve true se mudou. */
export function medirModelo(k: string, x: number, z: number, y: number): boolean {
  const m = CATALOGO.find((c) => c.k === k);
  if (!m || MEDIDOS.has(k) || !(x > 0 && z > 0)) return false;
  MEDIDOS.add(k);
  m.largura = Math.round(x * 100) / 100;
  m.comprimento = Math.round(z * 100) / 100;
  m.altura = Math.round(y * 100) / 100;
  return true;
}

/** Linha de care_products (com a marca) que vira modelo do editor. */
export type ProdutoCatalogo3d = {
  id: string;
  name: string;
  manufacturer_code: string | null;
  sector: string;
  load_type: string | null;
  cardio_tipo: string | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  marca: string | null;
};
/** Medidas de partida: largura do cadastro no x do modelo, comprimento no z (1 m na falta). */
export function modeloDoProduto(p: ProdutoCatalogo3d, arquivo: string): ModeloMaquina {
  const zona: ModeloMaquina["zona"] =
    p.sector === "cardio" ? "cardio" : p.sector === "peso_livre" ? "peso livre" : p.load_type === "anilheiro" ? "anilhas" : "selectorized";
  return {
    k: `${PREFIXO_CATALOGO}${p.id}`,
    nome: p.name,
    marca: p.marca ?? "—",
    zona,
    arquivo,
    esteira: p.sector === "cardio" && p.cardio_tipo === "esteira",
    codigo: p.manufacturer_code,
    largura: (p.width_cm ?? 100) / 100,
    comprimento: (p.length_cm ?? 100) / 100,
    altura: (p.height_cm ?? 150) / 100,
  };
}

/**
 * Modelo sem 3D (Gustavo, 19/10: «adicionar máquinas parecido com o pátio»): todo produto do catálogo
 * do Care com medida, e todo equipamento próprio (proj_equipamentos, k = "own:<id>"), entra como caixa
 * na medida do cadastro — `arquivo` vazio, a cena desenha o volume. A altura, que o Care quase nunca
 * tem, sai do setor.
 */
export const PREFIXO_PROPRIO = "own:";
export type ProdutoCaixa = {
  key: string;
  nome: string;
  marca: string;
  codigo: string | null;
  setor: string;
  comprimento_cm: number | null;
  largura_cm: number | null;
};
const ALTURA_POR_SETOR: Record<string, number> = { cardio: 1.6, peso_livre: 1.0 };
export function modeloCaixa(p: ProdutoCaixa): ModeloMaquina | null {
  if (!(p.comprimento_cm && p.largura_cm)) return null;
  return {
    k: p.key,
    nome: p.nome,
    marca: p.marca,
    zona: p.setor === "cardio" ? "cardio" : p.setor === "peso_livre" ? "peso livre" : "selectorized",
    arquivo: "",
    // o Pátio não traz o tipo de cardio: a esteira (2 m livres atrás) sai do nome
    esteira: p.setor === "cardio" && /esteira|treadmill/i.test(p.nome),
    codigo: p.codigo,
    largura: p.largura_cm / 100,
    comprimento: p.comprimento_cm / 100,
    altura: ALTURA_POR_SETOR[p.setor] ?? 1.5,
  };
}
/** Item que só se desenha depois de o catálogo chegar do banco. */
export const doCatalogo = (k: string) => k.startsWith(PREFIXO_CATALOGO) || k.startsWith(PREFIXO_PROPRIO);

export const modeloDe = (k: string) => MODELOS.find((m) => m.k === k) ?? CATALOGO.find((m) => m.k === k);

export type Pt = [number, number];

/*
 * Eixos locais da máquina na planta (giro 0): x para a direita, y para o fundo. Os modelos de
 * cardio vêm com o painel para +y; quem cai da esteira cai para −y — é ali que mora a folga de
 * 2,00 (ISO 20957). Nas outras máquinas, 0,60 em volta.
 */
const FOLGA_PADRAO = 0.6;
export const folgaDe = (k: string) => ({
  lados: FOLGA_PADRAO,
  frente: FOLGA_PADRAO,
  tras: k === "esteira" || modeloDe(k)?.esteira ? 2.0 : FOLGA_PADRAO,
});

/** Retângulo local [x0, x1] × [y0, y1] da máquina → os quatro cantos na planta. */
function cantos(it: Posicao, x0: number, x1: number, y0: number, y1: number): Pt[] {
  const a = (it.giro * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  // o giro é o rotation.y do three; com y da planta = −z da cena, (x, y) → (x·cos − y·sen, x·sen + y·cos)
  return ([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ] as Pt[]).map(([x, y]) => [it.x + x * c - y * s, it.y + x * s + y * c] as Pt);
}
/** Os quatro cantos do corpo da máquina no piso (com uma folga uniforme opcional). */
export function contorno(it: Posicao, folga = 0): Pt[] {
  const m = modeloDe(it.k);
  if (!m) return [];
  const w = m.largura / 2 + folga,
    d = m.comprimento / 2 + folga;
  return cantos(it, -w, w, -d, d);
}
/** A zona de uso: o corpo mais a folga de cada lado (a da esteira é maior atrás). */
export function zonaDeUso(it: Posicao): Pt[] {
  const m = modeloDe(it.k);
  if (!m) return [];
  const f = folgaDe(it.k);
  const w = m.largura / 2,
    d = m.comprimento / 2;
  return cantos(it, -w - f.lados, w + f.lados, -d - f.tras, d + f.frente);
}

/** Separação por eixos (SAT) entre dois polígonos convexos. */
function sobrepoe(a: Pt[], b: Pt[]) {
  if (!a.length || !b.length) return false;
  for (const poli of [a, b])
    for (let i = 0; i < poli.length; i++) {
      const [x1, y1] = poli[i],
        [x2, y2] = poli[(i + 1) % poli.length];
      const nx = y2 - y1,
        ny = x1 - x2;
      const proj = (p: Pt[]) => p.map(([x, y]) => x * nx + y * ny);
      const pa = proj(a),
        pb = proj(b);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
    }
  return true;
}
export function dentro([x, y]: Pt, poli: Pt[]) {
  let d = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i],
      [xj, yj] = poli[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}
const ret = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** O piso de cada pavimento: a projeção da academia no térreo, a laje do mezanino em cima. */
export const pisoDe = (P: Planta, p: Piso): Pt[] => (p === "mezanino" ? (P.MEZANINO as Pt[]) : (P.PROJECAO as Pt[]));

/**
 * O que não pode receber máquina, como as «zonas proibidas» do mapa do Care: no térreo os pilares
 * do mezanino, a escada dele, o elevador e a escada do subsolo e a recepção; no mezanino os
 * vestiários, a copa, o escritório e o DML (a sala fitness e o recovery recebem máquina).
 */
export function obstaculos(P: Planta, p: Piso): { nome: string; poli: Pt[] }[] {
  if (p === "mezanino")
    return P.SALAS_MEZ.filter((s) => !["fitness", "recovery"].includes(s.k)).map((s) => ({
      nome: s.nome,
      poli: ret(s.x, s.y, s.x + s.w, s.y + s.h),
    }));
  const E = P.ESCADA_MEZ,
    R = P.RECEPCAO,
    F = P.FRENTE;
  return [
    ...P.PILARES_MEZ.map(([x, y], i) => ({ nome: `pilar ${i + 1}`, poli: ret(x - 0.15, y - 0.15, x + 0.15, y + 0.15) })),
    { nome: "escada do mezanino", poli: ret(E.x0, E.y0, E.x0 + E.w, E.y0 + E.h) },
    { nome: "elevador", poli: ret(P.ELEVADOR.x, P.ELEVADOR.y, P.ELEVADOR.x + P.ELEVADOR.w, P.ELEVADOR.y + P.ELEVADOR.caixa) },
    { nome: "escada do subsolo", poli: ret(P.ESCADA.x, P.ESCADA.y, P.ESCADA.x + P.ESCADA.w, P.ESCADA.y + P.ESCADA.h) },
    { nome: "recepção", poli: ret(R.x0, F, R.x1, F + R.apoio.y + R.apoio.prof) },
  ];
}

export type Avaliacao = { colide: boolean; fora: boolean; obstaculo: boolean; folga: boolean };
export const temProblema = (a?: Avaliacao) => !!a && (a.colide || a.fora || a.obstaculo || a.folga);
/**
 * Por máquina: encosta noutra do mesmo pavimento (corpo com corpo), sai do pavimento, cai num
 * obstáculo, e — com `comFolga` — invade a zona de uso de outra (ou outra invade a sua).
 */
export function avaliar(itens: Item[], P: Planta, comFolga = false): Map<string, Avaliacao> {
  const r = new Map<string, Avaliacao>();
  const corpo = new Map(itens.map((it) => [it.id, contorno(it)]));
  const uso = comFolga ? new Map(itens.map((it) => [it.id, zonaDeUso(it)])) : null;
  const obs = { terreo: obstaculos(P, "terreo"), mezanino: obstaculos(P, "mezanino") };
  const pisos = { terreo: pisoDe(P, "terreo"), mezanino: pisoDe(P, "mezanino") };
  for (const it of itens) {
    const c = corpo.get(it.id)!;
    const outros = itens.filter((o) => o.id !== it.id && o.piso === it.piso);
    r.set(it.id, {
      colide: outros.some((o) => sobrepoe(c, corpo.get(o.id)!)),
      fora: c.some((p) => !dentro(p, pisos[it.piso])),
      obstaculo: obs[it.piso].some((o) => sobrepoe(c, o.poli)),
      folga: !!uso && outros.some((o) => sobrepoe(c, uso.get(o.id)!) || sobrepoe(uso.get(it.id)!, corpo.get(o.id)!)),
    });
  }
  return r;
}

/**
 * A posição mais perto de `it` onde a máquina cabe inteira no piso do pavimento dela, sem cair em
 * obstáculo (salas, escadas, núcleo). Gustavo, 19/10: «quando adicionamos uma máquina no mezanino
 * ela aparece voando fora da área do mezanino» — o clique cai num plano na altura do mezanino, e
 * fora da laje não há chão. Já válida, volta igual; nenhum lugar cabe, null. Grade de 5 cm.
 */
export function encaixarNoPiso(
  it: Posicao & { piso: Piso },
  P: Planta,
  /** as outras máquinas: o lugar achado também não encosta nelas (dois cliques fora da laje não empilham) */
  outros: Item[] = [],
): { x: number; y: number } | null {
  const piso = pisoDe(P, it.piso);
  const obs = [...obstaculos(P, it.piso).map((o) => o.poli), ...outros.filter((o) => o.piso === it.piso).map((o) => contorno(o))];
  // 3 cm de margem da borda: o lugar mais perto é encostado nela, e o arredondamento do clique
  // (passo de 5 cm) não pode empurrar para fora
  const cabe = (x: number, y: number) => {
    const c = contorno({ ...it, x, y }, 0.03);
    return c.every((q) => dentro(q, piso)) && !obs.some((o) => sobrepoe(c, o));
  };
  if (cabe(it.x, it.y)) return { x: it.x, y: it.y };
  // a busca anda na grade de 5 cm do editor (o mesmo passo do arrasto)
  const g = (v: number) => Math.round(v / 0.05) * 0.05;
  // anéis quadrados em volta do ponto, de 10 em 10 cm: para quando o anel já está mais longe que o
  // melhor achado (todo ponto do anel k fica a ≥ k·10 cm) — roda a cada movimento do mouse
  const xs = piso.map((q) => q[0]),
    ys = piso.map((q) => q[1]);
  const passo = 0.05;
  const maxK = Math.ceil(
    Math.max(Math.max(...xs) - it.x, it.x - Math.min(...xs), Math.max(...ys) - it.y, it.y - Math.min(...ys)) / passo,
  );
  let melhor: { x: number; y: number } | null = null,
    dMelhor = Infinity;
  for (let k = 1; k <= maxK; k++) {
    if (melhor && (k - 1) * passo >= Math.sqrt(dMelhor)) break;
    for (let i = -k; i <= k; i++)
      for (const [dx, dy] of [
        [i, -k],
        [i, k],
        [-k, i],
        [k, i],
      ]) {
        if (Math.abs(dy) !== k && Math.abs(dx) !== k) continue;
        const x = g(it.x + dx * passo),
          y = g(it.y + dy * passo),
          d = (x - it.x) ** 2 + (y - it.y) ** 2;
        if (d < dMelhor && cabe(x, y)) {
          dMelhor = d;
          melhor = { x: r2(x), y: r2(y) };
        }
      }
  }
  return melhor;
}

/** Quantas máquinas e quantos m² de chão elas ocupam (corpo e zona de uso), por pavimento. */
export function resumo(itens: Item[]) {
  return PISOS.map((p) => {
    const doPiso = itens.filter((i) => i.piso === p.k);
    let area = 0,
      areaUso = 0;
    for (const i of doPiso) {
      const m = modeloDe(i.k);
      if (!m) continue;
      const f = folgaDe(i.k);
      area += m.largura * m.comprimento;
      areaUso += (m.largura + 2 * f.lados) * (m.comprimento + f.frente + f.tras);
    }
    return { ...p, n: doPiso.length, area, areaUso };
  });
}

/* ---------- caixas, alinhar, distribuir, fileira ---------- */

export type Caixa = { x0: number; y0: number; x1: number; y1: number };
export function caixa(pts: Pt[]): Caixa {
  return {
    x0: Math.min(...pts.map((p) => p[0])),
    x1: Math.max(...pts.map((p) => p[0])),
    y0: Math.min(...pts.map((p) => p[1])),
    y1: Math.max(...pts.map((p) => p[1])),
  };
}
const r2 = (n: number) => Math.round(n * 100) / 100;

export type Alinhamento = "esquerda" | "centro-x" | "direita" | "frente" | "centro-y" | "fundo";
/** Alinha as selecionadas pela caixa delas (como no Figma): bordas ou centros. */
export function alinhar(sel: Item[], como: Alinhamento): Item[] {
  if (sel.length < 2) return sel;
  const cx = sel.map((i) => ({ i, c: caixa(contorno(i)) }));
  const tudo = caixa(cx.flatMap(({ c }) => [[c.x0, c.y0] as Pt, [c.x1, c.y1] as Pt]));
  return cx.map(({ i, c }) => {
    let { x, y } = i;
    if (como === "esquerda") x += tudo.x0 - c.x0;
    else if (como === "direita") x += tudo.x1 - c.x1;
    else if (como === "centro-x") x += (tudo.x0 + tudo.x1) / 2 - (c.x0 + c.x1) / 2;
    else if (como === "frente") y += tudo.y0 - c.y0;
    else if (como === "fundo") y += tudo.y1 - c.y1;
    else if (como === "centro-y") y += (tudo.y0 + tudo.y1) / 2 - (c.y0 + c.y1) / 2;
    return { ...i, x: r2(x), y: r2(y) };
  });
}
/** Distribui com o mesmo vão entre as caixas, da primeira à última (em x ou em y). */
export function distribuir(sel: Item[], eixo: "x" | "y"): Item[] {
  if (sel.length < 3) return sel;
  const cx = sel.map((i) => ({ i, c: caixa(contorno(i)) }));
  const a0 = eixo === "x" ? "x0" : "y0",
    a1 = eixo === "x" ? "x1" : "y1";
  cx.sort((p, q) => p.c[a0] - q.c[a0]);
  const ocupado = cx.reduce((t, { c }) => t + (c[a1] - c[a0]), 0);
  const vao = (cx[cx.length - 1].c[a1] - cx[0].c[a0] - ocupado) / (cx.length - 1);
  let pos = cx[0].c[a0];
  return cx.map(({ i, c }) => {
    const d = pos - c[a0];
    pos += c[a1] - c[a0] + vao;
    return eixo === "x" ? { ...i, x: r2(i.x + d) } : { ...i, y: r2(i.y + d) };
  });
}
/**
 * Fileira: as selecionadas em linha (ao longo de x), a partir da que está mais à esquerda, todas
 * com o mesmo giro e `vao` metros entre os corpos — «6 esteiras olhando o vidro, 0,60 entre elas».
 */
export function fileira(sel: Item[], vao: number, giro: number): Item[] {
  if (!sel.length) return sel;
  const ord = [...sel].sort((a, b) => a.x - b.x);
  const y = ord[0].y;
  const girados = ord.map((i) => ({ ...i, giro, y }));
  let x = caixa(contorno(girados[0])).x0;
  return girados.map((i) => {
    const c = caixa(contorno(i));
    const w = c.x1 - c.x0;
    const novo = { ...i, x: r2(x + w / 2) };
    x += w + vao;
    return novo;
  });
}

/* ---------- cotas: distância livre a partir da máquina ---------- */

type Seg = [Pt, Pt];
const segmentos = (p: Pt[]): Seg[] => p.map((a, i) => [a, p[(i + 1) % p.length]] as Seg);
/** Raio de `o` na direção (dx, dy) contra os segmentos: a menor distância até bater (∞ se não bate). */
function raio(o: Pt, dx: number, dy: number, segs: Seg[]) {
  let best = Infinity;
  for (const [[ax, ay], [bx, by]] of segs) {
    const ex = bx - ax,
      ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((ax - o[0]) * ey - (ay - o[1]) * ex) / den;
    const u = ((ax - o[0]) * dy - (ay - o[1]) * dx) / den;
    if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
  }
  return best;
}
/**
 * O vão livre de cada lado da caixa da máquina — até a parede do pavimento, um obstáculo ou outra
 * máquina — medido do meio de cada lado: esquerda, direita, frente (para a rua) e fundo.
 */
export function folgas(it: Item, itens: Item[], P: Planta) {
  const c = caixa(contorno(it));
  const segs: Seg[] = [
    ...segmentos(pisoDe(P, it.piso)),
    ...obstaculos(P, it.piso).flatMap((o) => segmentos(o.poli)),
    ...itens.filter((o) => o.id !== it.id && o.piso === it.piso).flatMap((o) => segmentos(contorno(o))),
  ];
  const mx = (c.x0 + c.x1) / 2,
    my = (c.y0 + c.y1) / 2;
  return {
    esquerda: raio([c.x0, my], -1, 0, segs),
    direita: raio([c.x1, my], 1, 0, segs),
    frente: raio([mx, c.y0], 0, -1, segs),
    fundo: raio([mx, c.y1], 0, 1, segs),
  };
}

/* ---------- ponte com o M4 Zelo ---------- */

/**
 * O layout no formato do mapa do Care (`care_machines`): coordenadas em unidades de 10 cm
 * (map_x = x·10), giro em graus e o andar com as mesmas chaves (`terreo`, `mezanino`). A origem é
 * a do projeto (canto esquerdo da testada); no Care ela precisa ser casada com a planta da unidade.
 */
export function paraCare(itens: Item[]) {
  return itens.map((i) => {
    const m = modeloDe(i.k);
    return {
      modelo: m?.nome ?? i.k,
      marca: m?.marca ?? null,
      map_x: Math.round(i.x * 100) / 10,
      map_y: Math.round(i.y * 100) / 10,
      map_rotation: i.giro,
      map_floor: i.piso,
      length_cm: m ? Math.round(m.comprimento * 100) : null,
      width_cm: m ? Math.round(m.largura * 100) : null,
    };
  });
}
