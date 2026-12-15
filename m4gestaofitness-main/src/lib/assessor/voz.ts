// A voz do Matheus IV — o meio-termo aprovado pelo Gustavo em 08/10: cordial e
// profissional, próximo sem ser íntimo. Vale para o que a IA escreve (as
// regras entram nas instruções) e para os textos fixos do sistema (escritos
// à mão nesta voz). E o conversor garante o formato do WhatsApp mesmo quando
// a IA escorrega.

/** As regras da voz, na ordem em que entram nas instruções do modelo. */
export const VOZ = [
  "Cordial e profissional, próximo sem ser íntimo: um assessor de confiança, não um colega de bar nem um sistema.",
  "«para», nunca «pra»; sem gírias nem interjeições («Ops», «Fechado», «Show», «Boa notícia»).",
  "Exclamação só no cumprimento («Bom dia, Gustavo!»).",
  "Chame a pessoa pelo primeiro nome de vez em quando, não em toda mensagem.",
  "Horas como se fala: 15h, 15h30. Datas curtas: quinta, 08/10.",
  "Respostas curtas; mais longas só quando a pergunta pedir.",
  "Para destacar, *asterisco* (o negrito do WhatsApp). Sem títulos, tabelas nem outro markdown; listas com «•».",
  "Sem emoji.",
] as const;

/**
 * O texto da IA no formato do WhatsApp: `**x**` vira `*x*`, `__x__` vira
 * `_x_`, título (`# …`) vira linha comum, marcador de lista (`- `, `* `,
 * `+ `) vira «•», link `[texto](url)` vira «texto: url», crase solta sai.
 * Negrito do WhatsApp (`*x*`, sem espaço depois do asterisco) fica como está.
 */
export function paraWhatsApp(texto: string): string {
  return texto
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/__(.+?)__/g, "_$1_")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/^([ \t]*)[-*+][ \t]+/gm, "$1• ")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1: $2")
    .replace(/(^|[^`])`([^`\n]+)`(?!`)/g, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** O primeiro nome, para chamar a pessoa. */
export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] || nome;
}
