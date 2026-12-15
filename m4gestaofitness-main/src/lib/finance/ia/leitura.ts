// Trava determinística da LEITURA (bloco 2 da resposta do Orion).
//
// O prompt já proíbe, mas o modelo escorrega: ele repete a premissa que já está
// na ressalva e recita o número que o destaque já mostrou em corpo grande.
// Aqui a limpeza é frase a frase, sem IA.

const PREFIXOS = /^(assumi|considerei|parti do princ[íi]pio)\b/i;

function normalizar(t: string): string {
  return String(t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const VAZIAS = new Set([
  "a", "o", "as", "os", "de", "da", "do", "das", "dos", "e", "que", "em", "no", "na",
  "nos", "nas", "um", "uma", "para", "por", "com", "se", "ao", "aos", "the",
]);

function palavras(t: string): Set<string> {
  return new Set(normalizar(t).split(" ").filter((p) => p.length > 2 && !VAZIAS.has(p)));
}

/** Duas frases dizem a mesma coisa quando compartilham a maior parte do vocabulário. */
export function mesmaSubstancia(a: string, b: string): boolean {
  const A = palavras(a);
  const B = palavras(b);
  if (!A.size || !B.size) return false;
  let comum = 0;
  for (const p of A) if (B.has(p)) comum++;
  const menor = Math.min(A.size, B.size);
  return comum / menor >= 0.6;
}

function frasesDe(texto: string): string[] {
  // Corta só quando a pontuação é seguida de espaço — assim "R$ 279.500,00"
  // não vira duas frases.
  return String(texto ?? "")
    .split(/(?<=[.!?])\s+/)
    .map((f) => f.trim())
    .filter(Boolean);
}

/**
 * Descarta, frase a frase:
 *  - o que começa com "Assumi", "Considerei", "Parti do princípio" (é ressalva);
 *  - o que repete, em substância, uma das ressalvas já montadas;
 *  - o que contém literalmente o valor formatado do destaque (o destaque já disse).
 * Se sobrar nada, devolve a frase descartada mais longa — melhor repetir que mudo.
 */
export function higienizarLeitura(
  texto: string,
  destaque?: { valor?: string } | null,
  ressalvas?: string[] | null,
): string {
  const frases = frasesDe(texto);
  if (!frases.length) return String(texto ?? "").trim();

  const valor = (destaque?.valor ?? "").trim();
  const lista = (ressalvas ?? []).filter(Boolean);

  const mantidas: string[] = [];
  const descartadas: string[] = [];
  for (const f of frases) {
    const fora =
      PREFIXOS.test(f.trim()) ||
      (valor.length >= 4 && f.includes(valor)) ||
      lista.some((r) => mesmaSubstancia(f, r));
    (fora ? descartadas : mantidas).push(f);
  }

  if (mantidas.length) return mantidas.join(" ").replace(/\s{2,}/g, " ").trim();
  const maior = descartadas.reduce((a, b) => (b.length > a.length ? b : a), "");
  return maior.trim();
}
