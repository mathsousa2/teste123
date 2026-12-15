// Preferência de tela por pessoa, guardada NESTE navegador (localStorage).
// Para escolhas de visualização (lista/grade, o que mostrar, como exportar) —
// nunca para dado. Sem armazenamento (aba privada), vale o padrão e a escolha
// dura a visita. Todas as abas e componentes que leem a mesma chave mudam juntos.

import { useSyncExternalStore } from "react";

export type Preferencia<T> = {
  get: () => T;
  set: (v: T) => void;
  use: () => [T, (v: T) => void];
};

export function criarPreferencia<T extends string | boolean>(
  chave: string,
  padrao: T,
  validos?: readonly T[],
): Preferencia<T> {
  let atual: T | null = null;
  const ouvintes = new Set<() => void>();

  const ler = (): T => {
    if (atual !== null) return atual;
    let bruto: string | null = null;
    try {
      bruto = typeof localStorage !== "undefined" ? localStorage.getItem(chave) : null;
    } catch {
      bruto = null;
    }
    let v: unknown = bruto;
    if (typeof padrao === "boolean") v = bruto === "1" ? true : bruto === "0" ? false : null;
    atual =
      v !== null && (validos ? validos.includes(v as T) : typeof v === typeof padrao)
        ? (v as T)
        : padrao;
    return atual;
  };

  const set = (v: T) => {
    atual = v;
    try {
      localStorage.setItem(chave, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
    ouvintes.forEach((f) => f());
  };

  const assinar = (f: () => void) => {
    ouvintes.add(f);
    return () => {
      ouvintes.delete(f);
    };
  };

  return {
    get: ler,
    set,
    use: () => [useSyncExternalStore(assinar, ler, () => padrao), set],
  };
}

/* --- Pátio --------------------------------------------------------------- */

/** Catálogo do modo Editar: marcas e linhas em lista ou grade (23/11). */
export const prefCatalogoVista = criarPreferencia<"lista" | "grade">(
  "m4.patio.catalogo.vista",
  "lista",
  ["lista", "grade"],
);
/** Etiqueta verde «N no pátio» nos cartões (padrão: ligada). */
export const prefCatalogoNoPatio = criarPreferencia<boolean>("m4.patio.catalogo.noPatio", true);
/** Total de modelos do catálogo nos cartões (padrão: desligado). */
export const prefCatalogoTotal = criarPreferencia<boolean>("m4.patio.catalogo.total", false);
/** Exportar: código em destaque (para o fabricante) ou discreto, embaixo do nome. */
export const prefExportCodigo = criarPreferencia<"destaque" | "discreto">(
  "m4.patio.export.codigo",
  "destaque",
  ["destaque", "discreto"],
);
