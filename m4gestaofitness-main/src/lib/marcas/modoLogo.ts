// Preferência «como as marcas saem na exportação» — por pessoa, neste navegador.
// O Exportar grava; o PDF (PatioPrintLista) e o PNG (usePngComFotos) leem.
// Fica fora das rotas para as duas telas do Pátio (projeto e unidade) herdarem
// sem fio novo. localStorage pode faltar (aba privada): cai no padrão.

import { useSyncExternalStore } from "react";
import type { ModoLogo } from "./logos";

const CHAVE = "m4.patio.modoLogo";
const PADRAO: ModoLogo = "original";
const VALIDOS: ModoLogo[] = ["original", "marinho", "texto"];

let atual: ModoLogo | null = null;
const ouvintes = new Set<() => void>();

function ler(): ModoLogo {
  if (atual) return atual;
  let v: string | null = null;
  try {
    v = typeof localStorage !== "undefined" ? localStorage.getItem(CHAVE) : null;
  } catch {
    v = null;
  }
  atual = VALIDOS.includes(v as ModoLogo) ? (v as ModoLogo) : PADRAO;
  return atual;
}

export function getModoLogo(): ModoLogo {
  return ler();
}

export function setModoLogo(v: ModoLogo) {
  atual = v;
  try {
    localStorage.setItem(CHAVE, v);
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  ouvintes.forEach((f) => f());
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

export function useModoLogo(): [ModoLogo, (v: ModoLogo) => void] {
  const v = useSyncExternalStore(assinar, ler, () => PADRAO);
  return [v, setModoLogo];
}
