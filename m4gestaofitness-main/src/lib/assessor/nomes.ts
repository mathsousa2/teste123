// Achar pessoas pelo nome — a mesma régua para o cadastro do M4, para a lista
// do Matheus IV e para os contatos de fora. Puro.

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

/** O nome em partes, sem acento, sem maiúscula e sem «de/da/do». */
export const partes = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[\s.]+/)
    .filter((p) => p && !PARTICULAS.has(p));

/**
 * O nome dito bate com o cadastro quando o primeiro nome é o mesmo e cada
 * parte a mais aparece, na ordem, no resto do nome: «Leila» e «Leila Silva»
 * acham «Leila Prado da Silva»; «Leila Souza», não.
 */
export function bateNome(dito: string[], nome: string[]): boolean {
  if (dito.length === 0 || dito[0] !== nome[0]) return false;
  let i = 1;
  for (const p of dito.slice(1)) {
    while (i < nome.length && nome[i] !== p) i++;
    if (i >= nome.length) return false;
    i++;
  }
  return true;
}

/** Quem do cadastro bate com o nome dito: o nome inteiro igual resolve sozinho; senão, todos os que batem. */
export function casarNome<T extends { nome: string }>(dito: string[], lista: T[]): T[] {
  const batem = lista.filter((c) => bateNome(dito, partes(c.nome)));
  const exatos = dito.length > 1 ? batem.filter((c) => partes(c.nome).join(" ") === dito.join(" ")) : [];
  return exatos.length === 1 ? exatos : batem;
}

/** O mesmo primeiro nome — o mínimo para dizer que dois cadastros PODEM ser a mesma pessoa. */
export function mesmoPrimeiroNome(a: string, b: string): boolean {
  const pa = partes(a)[0];
  return !!pa && pa === partes(b)[0];
}
