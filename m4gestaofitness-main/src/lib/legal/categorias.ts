// As categorias do M4 Acordo (0198, PDF do Gustavo de 10/12): categoria › subcategoria, em DADO
// (`m4_acordo_categorias` / `m4_acordo_subcategorias`). Módulo puro — sem React, sem Supabase.
//
// A subcategoria aponta para o tipo de leitura (`perfil`) quando o leitor já sabe lê-la. A FICHA (como a cadeia
// se comporta: papéis, posição, tipo do imóvel) continua em `PERFIL_FICHA`; subcategoria sem ficha própria usa a
// FICHA_GENERICA: contrato, aditivo e anexo, sem posição nem tipo.
import { ehPerfil, PERFIL_FICHA, type FichaCategoria, type PerfilContrato } from "./upload";

export type EscopoAcordo = "m4" | "academia" | "ambos";

export interface CategoriaAcordo {
  key: string;
  nome: string;
  /** Como a categoria se chama do lado da M4 (gestão = «Clientes»). */
  nomeNaM4: string | null;
  /** Ordem do lado da M4 (seção 1 do PDF). */
  ordem: number;
  /** Ordem na academia (seção 2 do PDF); `null` = a categoria não aparece na academia. */
  ordemAcademia: number | null;
}

export interface SubcategoriaAcordo {
  key: string;
  categoria: string;
  nome: string;
  escopo: EscopoAcordo;
  /** O tipo que o leitor lê. `null` = guarda e classifica, ainda sem leitura. */
  perfil: string | null;
  ordem: number;
}

export interface CatalogoAcordo {
  categorias: CategoriaAcordo[];
  subcategorias: SubcategoriaAcordo[];
  /** Os tipos que TÊM leitor de verdade: ficha (`legal_perfis`) e gabarito (`legal_gabaritos`) ativos. */
  perfisComLeitor: string[];
}

export const FICHA_GENERICA: FichaCategoria = {
  label: "Contrato",
  usaPosicao: false,
  usaTipo: false,
  kindDoFinance: null,
  substantivo: { um: "contrato", muitos: "contratos" },
  papeis: ["contrato", "aditivo", "anexo"],
  papelPrincipal: "contrato",
  esperaUmaPorUnidade: false,
};

/** A ficha de um tipo de leitura qualquer — inclusive nulo ou desconhecido (CLT, estágio, o que vier). */
export function fichaDoPerfil(perfil: string | null | undefined): FichaCategoria {
  return ehPerfil(perfil) ? PERFIL_FICHA[perfil] : FICHA_GENERICA;
}

/** A ficha de uma subcategoria: a do tipo dela, com o NOME dela. */
export function fichaDaSubcategoria(sub: SubcategoriaAcordo): FichaCategoria {
  return { ...fichaDoPerfil(sub.perfil), label: sub.nome };
}

/** O perfil que o envio grava: o da subcategoria, se for um dos que o envio sabe gravar; senão nenhum. */
export function perfilDoEnvio(sub: SubcategoriaAcordo): PerfilContrato | null {
  return ehPerfil(sub.perfil) ? sub.perfil : null;
}

/** A subcategoria lê? Só se o tipo dela tiver ficha E gabarito ativos (a mesma regra da fila, 0200). */
export function temLeitor(sub: SubcategoriaAcordo, perfisComLeitor: readonly string[]): boolean {
  return sub.perfil !== null && perfisComLeitor.includes(sub.perfil);
}

/** O que aparece numa academia: o que é da academia e o que vale para as duas. */
export function daAcademia(subs: readonly SubcategoriaAcordo[]): SubcategoriaAcordo[] {
  return subs.filter((s) => s.escopo !== "m4");
}

/** Categorias com as subcategorias delas, na ordem do lado pedido; categoria sem nenhuma subcategoria fica de fora. */
export function arvore(
  cats: readonly CategoriaAcordo[],
  subs: readonly SubcategoriaAcordo[],
  lado: "m4" | "academia" = "academia",
): { categoria: CategoriaAcordo; subs: SubcategoriaAcordo[] }[] {
  const ordem = (c: CategoriaAcordo) => (lado === "academia" ? c.ordemAcademia ?? 1000 + c.ordem : c.ordem);
  return [...cats]
    .sort((a, b) => ordem(a) - ordem(b))
    .map((categoria) => ({
      categoria,
      subs: subs.filter((s) => s.categoria === categoria.key).sort((a, b) => a.ordem - b.ordem),
    }))
    .filter((g) => g.subs.length > 0);
}

/** Link antigo `?categoria=locacao`: a subcategoria que tem esse tipo (a primeira na ordem). */
export function subcategoriaDoPerfil(subs: readonly SubcategoriaAcordo[], perfil: string): SubcategoriaAcordo | null {
  return [...subs].filter((s) => s.perfil === perfil).sort((a, b) => a.ordem - b.ordem)[0] ?? null;
}

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * A busca da unidade: casa pelo nome da subcategoria ou da categoria (sem acento, sem caixa). Categoria que casa
 * traz todas as suas subcategorias; subcategoria que casa vem sozinha com a categoria dela. Busca vazia = tudo.
 */
export function filtrarArvore<T extends { categoria: CategoriaAcordo; subs: SubcategoriaAcordo[] }>(grupos: T[], busca: string): T[] {
  const q = semAcento(busca);
  if (!q) return grupos;
  return grupos
    .map((g) => (semAcento(g.categoria.nome).includes(q) ? g : { ...g, subs: g.subs.filter((s) => semAcento(s.nome).includes(q)) }))
    .filter((g) => g.subs.length > 0);
}
