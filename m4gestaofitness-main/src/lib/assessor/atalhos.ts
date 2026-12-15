// Os atalhos do WhatsApp do Matheus IV (componentes de conversa da Meta):
// quebra-gelos — até 4 frases na PRIMEIRA conversa — e comandos — o que
// aparece ao digitar «/». Ambos chegam como texto comum; o comando vira a
// frase equivalente antes de ir ao modelo (`fraseDoComando`). Aprovados pelo
// Gustavo em 05/12/2026. Puro.

/** Até 4, até 80 caracteres, sem emoji (regra da Meta). */
export const QUEBRA_GELOS = [
  "Qual minha agenda de hoje?",
  "Marca uma reunião para amanhã às 10h",
  "O que tenho pendente?",
  "O que você consegue fazer?",
] as const;

export type Comando = { nome: string; descricao: string; frase: string };

/** Até 30; nome até 32 caracteres, descrição até 256, sem emoji. */
export const COMANDOS: Comando[] = [
  { nome: "agenda", descricao: "Seus compromissos de hoje", frase: "Qual minha agenda de hoje?" },
  { nome: "semana", descricao: "Sua agenda da semana", frase: "Qual minha agenda desta semana?" },
  { nome: "pendencias", descricao: "O que está em aberto", frase: "Quais são minhas pendências?" },
  { nome: "marcar", descricao: "Marcar um compromisso", frase: "Quero marcar um compromisso." },
  { nome: "lembrar", descricao: "Anotar uma pendência ou lembrete", frase: "Quero anotar uma pendência." },
  { nome: "resumo", descricao: "Configurar o resumo diário", frase: "Quero configurar meu resumo diário." },
  { nome: "ajuda", descricao: "O que o Matheus IV faz", frase: "O que você consegue fazer?" },
];

/**
 * «/agenda» → a frase do comando. Com texto depois («/marcar dentista amanhã
 * 15h»), vai a frase + o resto. Comando que não existe, ou texto sem barra, segue igual.
 */
export function fraseDoComando(texto: string): string {
  const m = /^\s*\/([a-zà-ú]+)\b\s*([\s\S]*)$/i.exec(texto);
  if (!m) return texto;
  const nome = m[1].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const c = COMANDOS.find((x) => x.nome === nome);
  if (!c) return texto;
  const resto = m[2].trim();
  return resto ? `${c.frase} ${resto}` : c.frase;
}

/**
 * 08/12 — DESLIGADOS na Meta, a pedido do Gustavo: quebra-gelos e comandos valem
 * para o número inteiro e apareciam para quem não está liberado (convidados de
 * fora). Os comandos DIGITADOS continuam valendo para a equipe (`fraseDoComando`).
 */
export const ATALHOS_NA_META = false;

/** O corpo de `POST /{phone-number-id}/conversational_automation` (vazio = tira da Meta). */
export function corpoDosAtalhos(): { prompts: string[]; commands: { command_name: string; command_description: string }[] } {
  if (!ATALHOS_NA_META) return { prompts: [], commands: [] };
  return {
    prompts: [...QUEBRA_GELOS],
    commands: COMANDOS.map((c) => ({ command_name: c.nome, command_description: c.descricao })),
  };
}
