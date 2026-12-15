/**
 * Leitor v2: onde, na página, está o trecho que sustenta um campo.
 *
 * O worker grava em `legal_paginas.palavras` cada palavra com a caixa em FRAÇÃO da
 * página (`c = [x, y, largura, altura]`), tanto do OCR quanto do texto embutido no PDF.
 * Aqui se acha a sequência de palavras que forma o trecho, comparando só letras e
 * números (sem acento, espaço e pontuação) — o OCR separa e junta palavras do jeito
 * dele («Do7ºao» é uma palavra, «Do 1º ao» são três).
 */
export interface PalavraNaPagina {
  t: string;
  n?: number;
  c: [number, number, number, number];
}

export interface SuspeitaNaPagina {
  t: string;
  c: [number, number, number, number];
  motivo: string;
}

export interface TrechoLocalizado {
  /** índices em `palavras`, em ordem */
  indices: number[];
  /** `false` quando só um pedaço do trecho bateu (OCR diferente da citação) */
  inteiro: boolean;
}

export const normalizarParaBusca = (s: string): string =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Menor pedaço que ainda localiza com segurança (menos que isso casa em qualquer lugar). */
const MINIMO = 12;

export function localizarTrecho(palavras: PalavraNaPagina[] | null | undefined, trecho: string | null | undefined): TrechoLocalizado | null {
  if (!palavras?.length || !trecho) return null;
  const alvo = normalizarParaBusca(trecho);
  if (alvo.length < MINIMO) return null;

  let texto = "";
  const inicio: number[] = [];
  for (const p of palavras) {
    inicio.push(texto.length);
    texto += normalizarParaBusca(p.t);
  }
  const cobrir = (de: number, ate: number): number[] => {
    const out: number[] = [];
    palavras.forEach((p, i) => {
      const a = inicio[i]!, b = a + normalizarParaBusca(p.t).length;
      if (b > de && a < ate && b > a) out.push(i);
    });
    return out;
  };

  const exato = texto.indexOf(alvo);
  if (exato >= 0) return { indices: cobrir(exato, exato + alvo.length), inteiro: true };

  // O OCR errou algum caractere: ancora no primeiro pedaço de MINIMO caracteres que
  // bate (andando pelo trecho) e cobre o comprimento do trecho a partir daí.
  for (let o = 0; o + MINIMO <= alvo.length; o += 4) {
    const pos = texto.indexOf(alvo.slice(o, o + MINIMO));
    if (pos < 0) continue;
    const de = Math.max(0, pos - o);
    return { indices: cobrir(de, Math.min(texto.length, de + alvo.length)), inteiro: false };
  }
  return null;
}
