// Filtros da tela do pátio: Setor, Marca, Marca · Linha, Grupo muscular e Família (equivalentes, 02/12).
// Dentro de um grupo as escolhas somam; entre grupos elas se cruzam.

import type { PatioItem } from "./patio";
import { SETOR_LABEL, type CatalogEquip } from "./patioCatalog";

export type PatioFiltro = {
  setor: string[];
  marca: string[];
  marcaLinha: string[];
  grupo: string[];
  /** família de equivalentes (ficha técnica); opcional p/ filtros antigos */
  familia?: string[];
};

export const FILTRO_VAZIO: PatioFiltro = { setor: [], marca: [], marcaLinha: [], grupo: [], familia: [] };

export type FiltroCampo = keyof PatioFiltro;
const fam = (f: PatioFiltro) => f.familia ?? [];

export const CAMPO_LABEL: Record<FiltroCampo, string> = {
  setor: "Setor",
  marca: "Marca",
  marcaLinha: "Marca · Linha",
  grupo: "Grupo muscular",
  familia: "Família (equivalentes entre marcas)",
};

export function filtroAtivo(f: PatioFiltro): boolean {
  return f.setor.length + f.marca.length + f.marcaLinha.length + f.grupo.length + fam(f).length > 0;
}

export function chaveMarcaLinha(e: CatalogEquip): string {
  return `${e.marca} · ${e.linha}`;
}

/** Opções disponíveis, tiradas só do que existe no pátio daquela opção. */
export function opcoesDoFiltro(
  itens: PatioItem[],
  catalogo: Map<string, CatalogEquip>,
): Record<FiltroCampo, { valor: string; rotulo: string; qtd: number }[]> {
  const conta: Record<FiltroCampo, Map<string, number>> = {
    setor: new Map(),
    marca: new Map(),
    marcaLinha: new Map(),
    grupo: new Map(),
    familia: new Map(),
  };
  for (const it of itens) {
    if (!it.qtd) continue;
    const e = catalogo.get(it.equip_id);
    if (!e) continue;
    const soma = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + it.qtd);
    soma(conta.setor, e.setor);
    soma(conta.marca, e.marca);
    soma(conta.marcaLinha, chaveMarcaLinha(e));
    for (const g of e.grupos) soma(conta.grupo, g);
    if (e.familia) soma(conta.familia, e.familia);
  }
  const monta = (campo: FiltroCampo) =>
    [...conta[campo].entries()]
      .map(([valor, qtd]) => ({
        valor,
        rotulo: campo === "setor" ? (SETOR_LABEL[valor] ?? valor) : valor,
        qtd,
      }))
      .sort((a, b) => b.qtd - a.qtd || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  return {
    setor: monta("setor"),
    marca: monta("marca"),
    marcaLinha: monta("marcaLinha"),
    grupo: monta("grupo"),
    familia: monta("familia"),
  };
}

export function passaNoFiltro(e: CatalogEquip, f: PatioFiltro): boolean {
  if (f.setor.length && !f.setor.includes(e.setor)) return false;
  if (f.marca.length && !f.marca.includes(e.marca)) return false;
  if (f.marcaLinha.length && !f.marcaLinha.includes(chaveMarcaLinha(e))) return false;
  if (f.grupo.length && !e.grupos.some((g) => f.grupo.includes(g))) return false;
  if (fam(f).length && !(e.familia && fam(f).includes(e.familia))) return false;
  return true;
}

/** Aplica o filtro. Item fora do catálogo nunca é descartado — segue marcado em âmbar. */
export function aplicarFiltro(
  itens: PatioItem[],
  catalogo: Map<string, CatalogEquip>,
  f: PatioFiltro,
): PatioItem[] {
  if (!filtroAtivo(f)) return itens;
  return itens.filter((it) => {
    const e = catalogo.get(it.equip_id);
    if (!e) return true; // fora do catálogo: nunca some em silêncio
    return passaNoFiltro(e, f);
  });
}

export function textoDoFiltro(f: PatioFiltro): string {
  const partes: string[] = [];
  (Object.keys(CAMPO_LABEL) as FiltroCampo[]).forEach((campo) => {
    const vals = f[campo] ?? [];
    if (!vals.length) return;
    const rot = campo === "setor" ? vals.map((v) => SETOR_LABEL[v] ?? v) : vals;
    partes.push(`${CAMPO_LABEL[campo]}: ${rot.join(", ")}`);
  });
  return partes.join(" · ");
}

export function alternar(f: PatioFiltro, campo: FiltroCampo, valor: string): PatioFiltro {
  const atual = f[campo] ?? [];
  const novo = atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor];
  return { ...f, [campo]: novo };
}

// --- Filtro do CATÁLOGO (seletor do modo editar) -----------------------------
// Irmã de opcoesDoFiltro: agrega a partir do catálogo e conta MODELOS.

export type OpcaoFiltro = { valor: string; rotulo: string; qtd: number };

/**
 * Opções por categoria contando modelos do catálogo. Ao contar uma categoria,
 * o recorte dela mesma é ignorado (igual ao FiltrosSheet).
 */
export function opcoesDoCatalogo(
  catalogo: CatalogEquip[],
  f: PatioFiltro,
  base?: (e: CatalogEquip) => boolean,
  duasMarcas = false,
): Record<FiltroCampo, OpcaoFiltro[]> {
  const monta = (campo: FiltroCampo): OpcaoFiltro[] => {
    const semEsse: PatioFiltro = { ...f, [campo]: [] };
    const conta = new Map<string, number>();
    for (const e of catalogo) {
      if (base && !base(e)) continue;
      if (!passaNoFiltro(e, semEsse)) continue;
      const add = (k: string) => conta.set(k, (conta.get(k) ?? 0) + 1);
      if (campo === "setor") add(e.setor);
      else if (campo === "marca") add(e.marca);
      else if (campo === "marcaLinha") add(chaveMarcaLinha(e));
      else if (campo === "familia") {
        if (e.familia) add(e.familia);
      } else for (const g of e.grupos) add(g);
    }
    for (const v of f[campo] ?? []) if (!conta.has(v)) conta.set(v, 0);
    return [...conta.entries()]
      .map(([valor, qtd]) => ({
        valor,
        rotulo:
          campo === "setor"
            ? (SETOR_LABEL[valor] ?? valor)
            : campo === "marcaLinha"
              ? duasMarcas
                ? valor
                : valor.split(" · ").slice(1).join(" · ")
              : valor,
        qtd,
      }))
      .filter((o) => o.qtd > 0 || (f[campo] ?? []).includes(o.valor))
      .sort((a, b) => b.qtd - a.qtd || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  };
  return {
    setor: monta("setor"),
    marca: monta("marca"),
    marcaLinha: monta("marcaLinha"),
    grupo: monta("grupo"),
    familia: monta("familia"),
  };
}

/** Tira do filtro as linhas que pertencem a marcas não mais selecionadas. */
export function sincronizarLinhas(f: PatioFiltro): PatioFiltro {
  // Sem marca marcada no filtro não há o que podar: ou a marca vem da
  // navegação (Ver tudo da marca), ou a linha vale sozinha — a chave dela
  // já carrega a marca ("Hammer Strength · MTS").
  if (!f.marca.length) return f;
  const marcaLinha = f.marcaLinha.filter((v) => f.marca.includes(v.split(" · ")[0]));
  return marcaLinha.length === f.marcaLinha.length ? f : { ...f, marcaLinha };
}

/** Recorte em texto curto: "2 marcas · 3 linhas · Musculação". */
export function resumoDoFiltro(f: PatioFiltro): string {
  const plural: Record<FiltroCampo, [string, string]> = {
    marca: ["marca", "marcas"],
    marcaLinha: ["linha", "linhas"],
    setor: ["setor", "setores"],
    grupo: ["grupo", "grupos"],
    familia: ["família", "famílias"],
  };
  const ordem: FiltroCampo[] = ["marca", "marcaLinha", "setor", "grupo", "familia"];
  const partes: string[] = [];
  for (const campo of ordem) {
    const vals = f[campo] ?? [];
    if (!vals.length) continue;
    if (vals.length === 1) {
      const v = vals[0];
      partes.push(
        campo === "setor" ? (SETOR_LABEL[v] ?? v) : campo === "marcaLinha" ? v : v,
      );
    } else {
      partes.push(`${vals.length} ${plural[campo][1]}`);
    }
  }
  return partes.join(" · ");
}
