/**
 * Catálogo M4 e inventário (Gustavo 10–11/12/2026; plano em M4/log/2026-12-11_0717_…).
 * O catálogo guarda o MODELO (care_products, número interno); o inventário guarda o que a unidade — ou a própria
 * empresa M4, que NÃO é unidade — tem: PEÇA (care_machines, número + QR) ou CONJUNTO contado por quantidade
 * (m4_inventario_conjuntos). Peça ou quantidade é da CATEGORIA (care_categorias.controle, herdado do pai).
 */

export type Controle = "peca" | "quantidade";
export type CampoTipo = "numero" | "texto" | "sim_nao" | "data";
export type CampoDaCategoria = { chave: string; rotulo: string; tipo: CampoTipo; unidade?: string; nivel: "modelo" | "peca" };
export type Categoria = { slug: string; nome: string; pai: string | null; controle: Controle | null; ordem: number; campos: CampoDaCategoria[] };

/** Os 4 grupos do inventário (decididos 11/12): cada um é uma raiz de care_categorias. */
export const GRUPOS = [
  { slug: "equipamentos", nome: "Equipamentos" },
  { slug: "predial", nome: "Predial" },
  { slug: "moveis", nome: "Móveis" },
  { slug: "utensilios", nome: "Utensílios" },
] as const;
export type Grupo = (typeof GRUPOS)[number]["slug"];

export const MEDIDAS = { pecas: "peças", pares: "pares", m2: "m²", kits: "kits" } as const;
export type Medida = keyof typeof MEDIDAS;

const porSlug = (cats: readonly Categoria[]) => new Map(cats.map((c) => [c.slug, c]));

/** A cadeia da raiz até a categoria (para a trilha «Equipamentos › Treino › Musculação › Máquinas»). */
export function caminhoDa(slug: string, cats: readonly Categoria[]): Categoria[] {
  const m = porSlug(cats);
  const r: Categoria[] = [];
  let c = m.get(slug);
  const vistos = new Set<string>();
  while (c && !vistos.has(c.slug)) {
    vistos.add(c.slug);
    r.unshift(c);
    c = c.pai ? m.get(c.pai) : undefined;
  }
  return r;
}

export const trilhaDa = (slug: string, cats: readonly Categoria[]) => caminhoDa(slug, cats).map((c) => c.nome).join(" › ");

/** Peça ou quantidade: o da própria categoria, senão o do ancestral mais próximo que diz. */
export function controleDa(slug: string | null, cats: readonly Categoria[]): Controle | null {
  if (!slug) return null;
  const cadeia = caminhoDa(slug, cats);
  for (let i = cadeia.length - 1; i >= 0; i--) if (cadeia[i].controle) return cadeia[i].controle;
  return null;
}

export function grupoDa(slug: string | null, cats: readonly Categoria[]): Grupo | null {
  if (!slug) return null;
  const raiz = caminhoDa(slug, cats)[0]?.slug;
  return (GRUPOS.find((g) => g.slug === raiz)?.slug as Grupo | undefined) ?? null;
}

/** Os campos que valem para a categoria (os dela e os herdados), num nível. */
export function camposDa(slug: string | null, cats: readonly Categoria[], nivel: "modelo" | "peca"): CampoDaCategoria[] {
  if (!slug) return [];
  return caminhoDa(slug, cats).flatMap((c) => c.campos.filter((x) => x.nivel === nivel));
}

/**
 * Endereço da peça, para onde o QR aponta (decidido 10/12): `/<rede>/<unidade>/inventario/<caminho da categoria>/<nº>`.
 * A categoria vai sem acento e com hífen (é o slug); o grupo «equipamentos» já é a raiz do caminho.
 */
export function enderecoDaPeca(o: { rede: string; unidade: string | null; categoria: string | null; numero: number }, cats: readonly Categoria[]): string {
  const caminho = o.categoria ? caminhoDa(o.categoria, cats).map((c) => c.slug.split("/").at(-1)).join("/") : "equipamentos";
  return `/${o.rede}${o.unidade ? `/${o.unidade}` : ""}/inventario/${caminho}/${o.numero}`;
}

/**
 * O endereço que vai no QR da peça (D-24, 12/12/2026): só a categoria-folha e o número —
 * `/gavioes/riodaspedras/inventario/maquinas/30`. O número é único no dono (unidade ou empresa); se a peça
 * mudar de categoria, a página leva a etiqueta antiga para o endereço certo.
 */
export function qrDaPeca(o: { rede: string; unidade: string | null; categoria: string | null; numero: number }): string {
  const folha = o.categoria ? o.categoria.split("/").at(-1) : "equipamentos";
  return `/${o.rede}${o.unidade ? `/${o.unidade}` : ""}/inventario/${folha}/${o.numero}`;
}

/** Próximo número de peça do dono: o maior já dado + 1 (o número nunca se reaproveita). */
export function proximoNumeroDePeca(numeros: readonly (number | null)[]): number {
  return Math.max(0, ...numeros.filter((n): n is number => typeof n === "number")) + 1;
}

export type Quantidades = Record<string, number>;

export const totalDe = (q: Quantidades) => Object.values(q).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

/**
 * Compara a contagem nova com a anterior, variação a variação. Não dá baixa: o que não bate vira apontamento
 * (princípio dele, 10/12: quando uma fonte não bate, aponta; ninguém corrige sozinho).
 */
export function compararContagem(anterior: Quantidades, contado: Quantidades): { bate: boolean; diferencas: { variacao: string; antes: number; agora: number }[] } {
  const chaves = [...new Set([...Object.keys(anterior), ...Object.keys(contado)])].sort();
  const diferencas = chaves
    .map((v) => ({ variacao: v, antes: anterior[v] ?? 0, agora: contado[v] ?? 0 }))
    .filter((d) => d.antes !== d.agora);
  return { bate: diferencas.length === 0, diferencas };
}

export function textoDaDiferenca(d: { variacao: string; antes: number; agora: number }, medida: Medida): string {
  const rot = d.variacao ? `${d.variacao}: ` : "";
  return `${rot}${d.antes} → ${d.agora} ${MEDIDAS[medida]}`;
}

export function erroDasQuantidades(q: Quantidades): string | null {
  for (const [k, v] of Object.entries(q)) {
    if (k.length > 40) return "Nome de variação longo demais.";
    if (!Number.isInteger(v) || v < 0 || v > 100_000) return `Quantidade inválida${k ? ` em «${k}»` : ""}.`;
  }
  return null;
}

/** Valor de um campo do tipo, já validado; null = vazio. */
export function valorDoCampo(c: CampoDaCategoria, bruto: string): string | number | boolean | null {
  const t = bruto.trim();
  if (!t) return null;
  if (c.tipo === "numero") {
    const n = Number(t.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  if (c.tipo === "sim_nao") return t === "sim" ? true : t === "nao" ? false : null;
  if (c.tipo === "data") return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
  return t.slice(0, 200);
}

export const SITUACOES = { ok: "Funcionando", manutencao: "Em manutenção", parado: "Parado", interdicao_solicitada: "Interdição pedida" } as const;
export type Situacao = keyof typeof SITUACOES;

/** O pedaço do endereço de uma categoria: `equipamentos/treino/musculacao/maquinas` (sem o «/<nº>» da peça). */
export const caminhoDoEndereco = (slug: string, cats: readonly Categoria[]) =>
  caminhoDa(slug, cats)
    .map((c) => c.slug.split("/").at(-1))
    .join("/");

/** As categorias logo abaixo de uma (ou as raízes, com null), na ordem do banco. */
export const filhasDa = (slug: string | null, cats: readonly Categoria[]) => cats.filter((c) => c.pai === slug).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

/**
 * Lê o endereço depois de `/inventario/` (12/12/2026): desce a árvore pedaço por pedaço; um número no fim é a peça.
 * `null` quando algum pedaço não é categoria abaixo do anterior — o endereço não existe.
 */
export function lerEnderecoDoInventario(pedacos: readonly string[], cats: readonly Categoria[]): { categoria: string | null; numero: number | null } | null {
  const ps = pedacos.filter(Boolean);
  let numero: number | null = null;
  if (ps.length && /^\d+$/.test(ps[ps.length - 1])) numero = Number(ps.pop());
  let atual: string | null = null;
  // Forma curta do QR (D-24): um pedaço só, a categoria-folha («maquinas»), quando ela é única na árvore.
  if (ps.length === 1 && !cats.some((c) => c.pai === null && c.slug.split("/").at(-1) === ps[0])) {
    const folhas = cats.filter((c) => c.slug.split("/").at(-1) === ps[0] && !cats.some((f) => f.pai === c.slug));
    if (folhas.length !== 1) return null;
    return { categoria: folhas[0].slug, numero };
  }
  for (const p of ps) {
    const filha = cats.find((c) => c.pai === atual && c.slug.split("/").at(-1) === p);
    if (!filha) return null;
    atual = filha.slug;
  }
  // `/inventario/30` (vem do QR /i/): a peça sem a categoria; a página acha pelo número e leva ao endereço completo
  return { categoria: atual, numero };
}

/** A categoria está em `slug` ou abaixo dele (null = tudo). */
export function dentroDa(categoria: string | null, slug: string | null, cats: readonly Categoria[]): boolean {
  if (!slug) return true;
  if (!categoria) return false;
  return caminhoDa(categoria, cats).some((c) => c.slug === slug);
}
