// Termômetro de marcas (estudo de ponto, INTERNO) — pedido do Gustavo em 01/12/2026.
//
// Duas perguntas:
//  1. «Com quais unidades de uma marca este ponto se parece?» → lista da mais parecida para a menos parecida.
//  2. «Quais marcas se encaixam neste ponto?» → uma nota de 0 a 100 POR MARCA, independente das outras: um ponto
//     pode servir a várias marcas ao mesmo tempo (ex.: Smart Fit a metros da Nation no Anália Franco). Nunca «a» marca.
//
// O que a nota mede: o quanto o ponto se parece com os lugares onde a marca JÁ ESTÁ, comparado com os outros pontos
// onde há academia de rede na Grande SP. Nota 90 = «mais parecido com a marca do que 90% desses pontos».
// O que ela NÃO mede: se a unidade vai dar certo. Medido em 26/11/2026 nas Gaviões: o perfil da região não acompanhou
// os check-ins (r≈0). A tela diz «parecido com», nunca «vai performar como».
//
// Convivência (pedido dele: «pode ser um parâmetro»): fica AO LADO da nota, não dentro. Medido em 01/12/2026 com 682 unidades:
// com a convivência dentro, a separação caiu de 61% para 58% (Bio Ritmo 79% → 63%), porque as redes se juntam nos mesmos
// pontos. A tela mostra: «X% das unidades da marca têm academia de rede a até 500 m; aqui há N».
//
// Teste de acerto (calculado no Mac, scripts/regiao/marcas/perfis.ts, guardado em regiao_marca_teste): cada unidade real é
// escondida e recebe a nota de cada marca; «separação» = em quantas comparações (unidade da marca × unidade de outra rede)
// a da marca tira nota maior. 50% = sorteio.
import type { Estudo } from "./estudoPonto";
import { academiasUnicas } from "./estudoPonto";

/** Perfil da região (estudo de raio 1,5 km) — o mesmo cálculo para o ponto e para cada unidade. */
export type PerfilMarca = {
  moradores: number;
  renda_pc: number;
  /** % da população em B2 ou acima (faixas DS) */
  pct_b2: number;
  /** % em A+ e A++ */
  pct_a: number;
  empregos50: number;
  hab_acad: number;
  /** metrô ou trem mais próximo (m); null = nenhum no entorno lido */
  d_trilho: number | null;
  /** shopping mais próximo (m); null = nenhum no entorno lido */
  d_shopping: number | null;
};

export type UnidadeMarca = {
  id: number;
  rede: string;
  unidade: string;
  lat: number;
  lon: number;
  preco_min: number | null;
  perfil: PerfilMarca;
  /** academia corporativa (dentro de empresa) — fora do perfil da marca */
  corporativa?: boolean;
};

/** Marcas premium (preço de entrada acima de ~R$ 250): o resto é «volume». */
export const PREMIUM = new Set(["Bio Ritmo", "Bodytech", "Nation CT"]);
/** Abaixo disso a marca não ganha nota (base pequena demais) — só a comparação unidade a unidade. */
export const MINIMO_UNIDADES = 10;
const K = 3;
const RAIO_CONVIVENCIA_M = 500;

export function perfilMarca(r: Estudo): PerfilMarca {
  const ds = r.classes?.ds ?? [];
  const soma = (cs: string[]) => ds.filter((c) => cs.includes(c.classe)).reduce((s, c) => s + c.pct, 0);
  const ac = academiasUnicas(r).length;
  const prox = r.entorno.mais_proximos ?? [];
  const minD = (f: (p: (typeof prox)[number]) => boolean) => {
    const d = prox.filter(f).map((p) => p.d);
    return d.length ? Math.min(...d) : null;
  };
  return {
    moradores: r.populacao_atual ?? 0,
    renda_pc: r.renda_corrigida?.renda_pc_media ?? r.censo.renda_pc_media ?? 0,
    pct_b2: soma(["B2", "B1", "A+", "A++"]),
    pct_a: soma(["A+", "A++"]),
    empregos50: r.empregos.rais.em_50mais,
    hab_acad: (r.populacao_atual ?? 0) / Math.max(1, ac),
    d_trilho: minD((p) => p.categoria === "transporte" && (p.tipo === "metro" || p.tipo === "trem")),
    d_shopping: minD((p) => p.tipo === "shopping"),
  };
}

export function distanciaM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Academias de rede a até 500 m, por tipo — sem contar a própria unidade. */
export function convivencia(p: { lat: number; lon: number }, unidades: UnidadeMarca[], semId?: number) {
  let volume = 0, premium = 0;
  for (const u of unidades) {
    if (u.id === semId || u.corporativa) continue;
    if (distanciaM(p, u) > RAIO_CONVIVENCIA_M) continue;
    if (PREMIUM.has(u.rede)) premium++;
    else volume++;
  }
  return { volume, premium };
}

type Vetor = number[];
const cap = (d: number | null) => Math.log(1 + Math.min(d ?? 3000, 3000));
function bruto(p: PerfilMarca): Vetor {
  return [
    Math.log(1 + p.moradores), Math.log(1 + p.renda_pc), p.pct_b2, p.pct_a,
    Math.log(1 + p.empregos50), Math.log(1 + p.hab_acad), cap(p.d_trilho), cap(p.d_shopping),
  ];
}

export type BaseMarcas = {
  unidades: UnidadeMarca[];
  /** vetores padronizados (z) de cada unidade, na ordem de `unidades` */
  z: Vetor[];
  media: Vetor;
  dp: Vetor;
  marcas: string[];
  /** marca pequena → marca estabelecida de perfil mais parecido (escolhida só pelas unidades da pequena) */
  vizinha: Record<string, string | null>;
};

export function montarBase(unidades: UnidadeMarca[]): BaseMarcas {
  const us = unidades.filter((u) => !u.corporativa);
  const brutos = us.map((u) => bruto(u.perfil));
  const nv = brutos[0]?.length ?? 0;
  const media = Array.from({ length: nv }, (_, i) => brutos.reduce((s, v) => s + v[i], 0) / Math.max(1, brutos.length));
  const dp = Array.from({ length: nv }, (_, i) => Math.sqrt(brutos.reduce((s, v) => s + (v[i] - media[i]) ** 2, 0) / Math.max(1, brutos.length)) || 1);
  const z = brutos.map((v) => v.map((x, i) => (x - media[i]) / dp[i]));
  const marcas = [...new Set(us.map((u) => u.rede))].sort();
  const base: BaseMarcas = { unidades: us, z, media, dp, marcas, vizinha: {} };
  base.vizinha = escolherVizinhas(base);
  return base;
}

const dist = (a: Vetor, b: Vetor) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));

/** Distância média às K unidades mais parecidas de um grupo (sem as que estão a < 300 m do ponto, nem a excluída). */
function dGrupo(base: BaseMarcas, v: Vetor, pos: { lat: number; lon: number }, noGrupo: (u: UnidadeMarca) => boolean, semIdx?: number): number | null {
  const ds: number[] = [];
  base.unidades.forEach((u, i) => {
    if (!noGrupo(u) || i === semIdx) return;
    if (distanciaM(pos, u) < 300) return;
    ds.push(dist(v, base.z[i]));
  });
  if (!ds.length) return null;
  ds.sort((a, b) => a - b);
  const k = ds.slice(0, Math.min(K, ds.length));
  return k.reduce((s, x) => s + x, 0) / k.length;
}

/**
 * Marca com poucas unidades (pedido do Gustavo, 01/12: «Nation é uma marca muito desenvolvida com poucas unidades»):
 * o perfil dela é completado com o do SEGMENTO (premium ou volume, sem ela), com peso que cai sozinho conforme ela cresce —
 * peso próprio = n / (n + K0). Só abaixo de LIMITE_MISTURA unidades; acima, a marca usa só as próprias (as grandes não mudam).
 */
export const K0 = 10;
export const LIMITE_MISTURA = 15;
// DESLIGADA (01/12/2026): testada fingindo Bio Ritmo/Bodytech com 2–3 unidades (20–40 sorteios). Completar com o segmento
// ou com a vizinha escolhida pela nota ajudou a Bio Ritmo (77% → 85%) e atrapalhou a Bodytech (77% → 73–75%), porque as duas
// premium ficam em lugares diferentes. Escolher a vizinha pela distância bruta caía sempre na Smart Fit (77% → 56%).
// Critério dele: «ligar se passar» — não passou nos quatro casos. Religar quando a marca pequena crescer e der para testar com ela.
export const opcoesTermometro = { mistura: false, k0: K0, vizinha: true };
export const segmento = (rede: string) => (PREMIUM.has(rede) ? "premium" : "volume");
export function pesoProprio(n: number): number {
  return !opcoesTermometro.mistura || n >= LIMITE_MISTURA ? 1 : n / (n + opcoesTermometro.k0);
}

/**
 * Para cada marca pequena, a marca estabelecida (≥ LIMITE_MISTURA unidades, qualquer segmento) cujas unidades ficam mais
 * perto, no perfil, das unidades da pequena. Testado em 01/12: completar com «todas as premium» ajudava a Bio Ritmo e
 * atrapalhava a Bodytech (que fica em lugares diferentes da Bio Ritmo) — a vizinha escolhida pelo próprio perfil resolve isso.
 */
function escolherVizinhas(base: BaseMarcas): Record<string, string | null> {
  // Escolha pela NOTA (percentual na régua comum), não pela distância bruta: medido em 01/12, pela distância a Smart Fit
  // (270 unidades, em todo tipo de lugar) «vencia» em 18 de 20 sorteios e piorava a nota da Bio Ritmo de 77% para 56%.
  const n = (m: string) => base.unidades.filter((u) => u.rede === m).length;
  const grandes = base.marcas.filter((m) => n(m) >= LIMITE_MISTURA);
  const ref: Record<string, number[]> = {};
  for (const c of grandes) {
    ref[c] = base.unidades.map((u, i) => dGrupo(base, base.z[i], u, (x) => x.rede === c, i)).filter((x): x is number => x != null).sort((a, b) => a - b);
  }
  const out: Record<string, string | null> = {};
  for (const m of base.marcas) {
    if (n(m) >= LIMITE_MISTURA) { out[m] = null; continue; }
    let melhor: string | null = null, maior = -1;
    for (const c of grandes) {
      const notas = base.unidades
        .map((u, i) => (u.rede === m ? nota(ref[c], dGrupo(base, base.z[i], u, (x) => x.rede === c, i)) : null))
        .filter((x): x is number => x != null);
      const media = notas.reduce((a, b) => a + b, 0) / Math.max(1, notas.length);
      if (notas.length && media > maior) { maior = media; melhor = c; }
    }
    out[m] = melhor;
  }
  return out;
}

function dMarca(base: BaseMarcas, v: Vetor, pos: { lat: number; lon: number }, rede: string, semIdx?: number): number | null {
  const propria = dGrupo(base, v, pos, (u) => u.rede === rede, semIdx);
  const n = base.unidades.filter((u, i) => u.rede === rede && i !== semIdx).length;
  const w = pesoProprio(n);
  if (w >= 1) return propria;
  const seg = segmento(rede);
  const viz = opcoesTermometro.vizinha ? base.vizinha[rede] : null;
  const doSegmento = viz
    ? dGrupo(base, v, pos, (u) => u.rede === viz, semIdx)
    : dGrupo(base, v, pos, (u) => u.rede !== rede && segmento(u.rede) === seg, semIdx);
  if (propria == null) return doSegmento;
  if (doSegmento == null) return propria;
  return w * propria + (1 - w) * doSegmento;
}

/** Referência da nota: para cada marca, a distância de TODOS os pontos de rede (cada um escondido) às unidades dela. */
export type Referencia = Record<string, number[]>;
export function referencia(base: BaseMarcas): Referencia {
  const ref: Referencia = {};
  for (const m of base.marcas) {
    ref[m] = base.unidades.map((u, i) => dMarca(base, base.z[i], u, m, i)).filter((x): x is number => x != null).sort((a, b) => a - b);
  }
  return ref;
}

/** Nota 0–100: % dos pontos de rede que estão MAIS LONGE da marca do que este ponto. */
function nota(ref: number[], d: number | null): number | null {
  if (d == null || !ref.length) return null;
  let mais = 0;
  for (const x of ref) if (x > d) mais++;
  return Math.round((100 * mais) / ref.length);
}

export type NotaMarca = {
  rede: string;
  premium: boolean;
  n: number;
  nota: number | null;
  /** base pequena (< LIMITE_MISTURA): a nota usa o segmento para completar o perfil */
  poucas: boolean;
  /** peso das unidades da própria marca na nota (1 = só as dela) */
  peso: number;
  /** teste de acerto (regiao_marca_teste): separação = % das comparações em que a unidade da marca tira nota maior que a de outra rede (50 = sorteio) */
  teste: TesteMarca | null;
  /** convivência: % das unidades da marca com outra academia de rede a até 500 m */
  conviv: { volume: number; premium: number };
};

export type TermometroMarcas = {
  notas: NotaMarca[];
  conviv: { volume: number; premium: number };
  nPontos: number;
};

export type TesteMarca = { separacao: number; mediana: number; acima70: number; n: number };

const mediana = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/**
 * Teste de acerto de TODAS as marcas (lento: roda no Mac e vai para o banco). Cada unidade é escondida da base inteira e recebe
 * a nota de cada marca. Separação (AUC) = % dos pares (unidade da marca × unidade de outra rede) em que a da marca tira nota maior.
 */
export function testesDeAcerto(base: BaseMarcas, ref: Referencia): Record<string, TesteMarca> {
  const notasPorMarca: Record<string, { propria: number[]; outras: number[] }> = {};
  for (const m of base.marcas) notasPorMarca[m] = { propria: [], outras: [] };
  base.unidades.forEach((u, i) => {
    for (const m of base.marcas) {
      const d = dMarca(base, base.z[i], u, m, i);
      const r = ref[m].slice();
      const k = d == null ? -1 : r.indexOf(d);
      if (k >= 0) r.splice(k, 1); // a própria unidade sai da régua
      const nt = nota(r, d);
      if (nt == null) continue;
      (u.rede === m ? notasPorMarca[m].propria : notasPorMarca[m].outras).push(nt);
    }
  });
  const out: Record<string, TesteMarca> = {};
  for (const m of base.marcas) {
    const { propria, outras } = notasPorMarca[m];
    if (propria.length < MINIMO_UNIDADES || !outras.length) continue;
    let w = 0;
    for (const a of propria) for (const b of outras) w += a > b ? 1 : a === b ? 0.5 : 0;
    out[m] = {
      separacao: Math.round((100 * w) / (propria.length * outras.length)),
      mediana: mediana(propria),
      acima70: Math.round((100 * propria.filter((x) => x >= 70).length) / propria.length),
      n: propria.length,
    };
  }
  return out;
}

export function termometroMarcas(ponto: { lat: number; lon: number }, perfil: PerfilMarca, base: BaseMarcas, ref: Referencia, testes: Record<string, TesteMarca>): TermometroMarcas {
  const c = convivencia(ponto, base.unidades);
  const v = bruto(perfil).map((x, i) => (x - base.media[i]) / base.dp[i]);
  const notas: NotaMarca[] = base.marcas.map((m) => {
    const us = base.unidades.filter((u) => u.rede === m);
    // base pequena: ganha nota (com o segmento completando o perfil) e um selo; teste de acerto só com 10+ unidades
    const poucas = us.length < (opcoesTermometro.mistura ? LIMITE_MISTURA : MINIMO_UNIDADES);
    const conv = us.map((u) => convivencia(u, base.unidades, u.id));
    return {
      rede: m,
      premium: PREMIUM.has(m),
      n: us.length,
      poucas,
      nota: us.length && (opcoesTermometro.mistura || us.length >= MINIMO_UNIDADES) ? nota(ref[m], dMarca(base, v, ponto, m)) : null,
      peso: pesoProprio(us.length),
      teste: testes[m] ?? null,
      conviv: {
        volume: Math.round((100 * conv.filter((x) => x.volume > 0).length) / Math.max(1, conv.length)),
        premium: Math.round((100 * conv.filter((x) => x.premium > 0).length) / Math.max(1, conv.length)),
      },
    };
  });
  notas.sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1));
  return { notas, conviv: c, nPontos: base.unidades.length };
}

/** Unidades de uma marca da mais parecida para a menos parecida com o ponto (semelhança 0–100, como no Termômetro Gaviões). */
export function parecidasDaMarca(ponto: { lat: number; lon: number }, perfil: PerfilMarca, base: BaseMarcas, rede: string) {
  const v = bruto(perfil).map((x, i) => (x - base.media[i]) / base.dp[i]);
  return base.unidades
    .map((u, i) => ({ u, i }))
    .filter(({ u }) => u.rede === rede)
    .map(({ u, i }) => ({
      ...u,
      distanciaKm: distanciaM(ponto, u) / 1000,
      semelhanca: Math.max(0, Math.round(100 * (1 - dist(v, base.z[i]) / (2 * Math.sqrt(v.length))))),
    }))
    .sort((a, b) => b.semelhanca - a.semelhanca);
}

// ── Ticket sugerido (item 4): faixas de preço das redes no raio ────────────────────────────────
export type FaixaTicket = { nome: "volume" | "intermediário" | "premium"; de: number; ate: number; mediana: number; n: number; redes: string[] };
export function faixasDeTicket(precos: { rede: string; preco: number }[]): { faixas: FaixaTicket[]; vao: [number, number] | null } {
  const grupos: Record<FaixaTicket["nome"], { rede: string; preco: number }[]> = { volume: [], intermediário: [], premium: [] };
  for (const p of precos) {
    if (!(p.preco > 0)) continue;
    grupos[p.preco < 200 ? "volume" : p.preco < 350 ? "intermediário" : "premium"].push(p);
  }
  const faixas = (Object.keys(grupos) as FaixaTicket["nome"][])
    .filter((k) => grupos[k].length)
    .map((k) => {
      const ps = grupos[k].map((x) => x.preco);
      return { nome: k, de: Math.min(...ps), ate: Math.max(...ps), mediana: mediana(ps), n: ps.length, redes: [...new Set(grupos[k].map((x) => x.rede))] };
    });
  // vão: maior intervalo sem nenhuma rede entre duas faixas vizinhas, se passar de R$ 100
  let vao: [number, number] | null = null;
  const ord = [...precos.filter((p) => p.preco > 0).map((p) => p.preco)].sort((a, b) => a - b);
  for (let i = 1; i < ord.length; i++) if (ord[i] - ord[i - 1] >= 100 && (!vao || ord[i] - ord[i - 1] > vao[1] - vao[0])) vao = [ord[i - 1], ord[i]];
  return { faixas, vao };
}

// ── Por que é parecida (pedido do Gustavo, 01/12: «precisamos de mais informações do por que aquela unidade é parecida») ──
// Os mesmos 8 critérios e a mesma régua da nota: a diferença de cada critério em desvios-padrão da base (z).
export const CRITERIOS: { chave: keyof PerfilMarca; rotulo: string; curto: string }[] = [
  { chave: "moradores", rotulo: "Moradores", curto: "moradores" },
  { chave: "renda_pc", rotulo: "Renda per capita", curto: "renda" },
  { chave: "pct_b2", rotulo: "Classe B2 ou acima", curto: "classe B2+" },
  { chave: "pct_a", rotulo: "Classe A", curto: "classe A" },
  { chave: "empregos50", rotulo: "Empregos em empresas 50+", curto: "empregos 50+" },
  { chave: "hab_acad", rotulo: "Moradores por academia", curto: "moradores por academia" },
  { chave: "d_trilho", rotulo: "Metrô / trem mais próximo", curto: "metrô/trem" },
  { chave: "d_shopping", rotulo: "Shopping mais próximo", curto: "shopping" },
];
/** ≈ até meio desvio-padrão; «próximo» até 1; ≠ acima de 1 */
export type GrauCriterio = "igual" | "proximo" | "diferente";
export type LinhaComparacao = { chave: keyof PerfilMarca; rotulo: string; curto: string; ponto: number | null; unidade: number | null; dz: number; grau: GrauCriterio };

export function compararCriterios(perfilPonto: PerfilMarca, perfilUnidade: PerfilMarca, base: BaseMarcas): LinhaComparacao[] {
  const a = bruto(perfilPonto), b = bruto(perfilUnidade);
  return CRITERIOS.map((c, i) => {
    const dz = Math.abs(a[i] - b[i]) / base.dp[i];
    return { ...c, ponto: perfilPonto[c.chave], unidade: perfilUnidade[c.chave], dz, grau: dz <= 0.5 ? "igual" : dz <= 1 ? "proximo" : "diferente" };
  });
}

/** «Parecida em renda, moradores e classes · diferente em shopping» — até 3 mais próximos e os diferentes (até 2). */
export function frasePorque(linhas: LinhaComparacao[]): string {
  const juntar = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);
  const iguais = linhas.filter((l) => l.grau !== "diferente").sort((x, y) => x.dz - y.dz).slice(0, 3).map((l) => l.curto);
  const dif = linhas.filter((l) => l.grau === "diferente").sort((x, y) => y.dz - x.dz).slice(0, 2).map((l) => l.curto);
  const p = iguais.length ? `Parecida em ${juntar(iguais)}` : "";
  const d = dif.length ? `diferente em ${juntar(dif)}` : "sem critério muito diferente";
  return p ? `${p} · ${d}` : d[0].toUpperCase() + d.slice(1);
}
