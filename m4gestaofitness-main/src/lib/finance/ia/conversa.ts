// Conversa trivial do Orion — módulo puro (sem IA, sem banco), para poder testar.
//
// O Orion pode responder cortesia, agradecimento e brincadeira leve com
// naturalidade. O que ele NÃO pode é deixar escapar número no meio do papo:
// número só existe quando veio de ferramenta. `higienizarConversa` é a trava.
import { ORION } from "./identidade";

/** Instruções de redação da conversa trivial. */
export function instrucoesConversa(nomeDoUsuario?: string | null, memoria?: string | null): string {
  return [
    `Você é a ${ORION.nome}, a assistente de perguntas do M4 Contas. Responda em português do Brasil.`,
    ...ORION.personalidade.slice(0, 3),
    "",
    ...ORION.conversa,
    nomeDoUsuario ? `O nome da pessoa é ${nomeDoUsuario}; use só se soar natural.` : "",
    memoria && memoria.trim() ? `\nTurnos anteriores de conversa (só para entender a cortesia):\n${memoria.trim()}` : "",
  ].filter(Boolean).join("\n");
}

/** true quando o texto contém qualquer coisa que pareça DADO (dinheiro, número, percentual). */
export function temNumero(texto: string): boolean {
  const t = String(texto ?? "");
  if (/R\$|\$|%/.test(t)) return true;
  if (/\d/.test(t)) return true;
  return false;
}

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;

/** Corta em no máximo `max` frases. */
function limitarFrases(texto: string, max: number): string {
  const frases = texto.match(/[^.!?]+[.!?]*/g) ?? [texto];
  return frases.slice(0, max).join("").trim();
}

/**
 * Deixa a resposta de conversa dentro das regras: sem markdown, sem emoji,
 * no máximo duas frases e SEM NENHUM NÚMERO. Se sobrar número, devolve o
 * texto padrão — melhor uma frase morna que um dado inventado.
 */
export function higienizarConversa(bruto: string): string {
  let t = String(bruto ?? "")
    .replace(EMOJI, "")
    .replace(/[*_`#>]/g, "")
    .replace(/^\s*[-•]\s*/gm, "")
    .replace(/\s*\n+\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!t) return ORION.conversaPadrao;
  t = limitarFrases(t, 2);
  if (!t || temNumero(t)) return ORION.conversaPadrao;
  return t;
}
