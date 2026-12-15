// O «sim» que executa. Só uma resposta CURTA e inequívoca confirma ou descarta
// uma proposta; qualquer outra coisa («sim, mas às 16h») vai para o modelo,
// que pode refazer a proposta — mas nunca executá-la.
//
// «cancela» fica de fora de propósito: diante de «Cancelo a reunião?» ele quer
// dizer SIM, e diante de «Marco a reunião?» quer dizer NÃO. Ambíguo não executa.

const SIM = new Set([
  "sim", "s", "ss", "sim sim", "isso", "isso mesmo", "isso ai", "exato",
  "confirmo", "confirma", "confirmado", "confirmar", "pode", "pode sim",
  "pode marcar", "pode ser", "pode fazer", "sim pode", "sim por favor",
  "ok", "okay", "oks", "blz", "beleza", "fechado", "fechou", "certo",
  "perfeito", "positivo", "manda", "manda ver", "bora", "yes", "sim obrigado",
  // como o «sim» chega de um áudio transcrito
  "sim pode marcar", "sim confirmo", "sim confirma", "sim pode confirmar",
  "pode confirmar", "sim isso mesmo", "isso pode marcar", "sim esta certo",
  "esta certo", "ta certo", "ta bom", "sim ta bom", "sim pode fazer",
]);

const NAO = new Set([
  "nao", "n", "nn", "nao nao", "deixa", "deixa pra la", "deixa quieto",
  "esquece", "negativo", "nao precisa", "nao quero", "nao obrigado", "nope", "no",
  "melhor nao", "nao pode deixar", "nao nao precisa",
]);

export function normalizarResposta(texto: string): string {
  return String(texto ?? "")
    .replace(/👍|✅|👌/gu, " sim ")
    .replace(/👎|❌/gu, " nao ")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function lerResposta(texto: string): "sim" | "nao" | null {
  const t = normalizarResposta(texto);
  if (!t) return null;
  if (SIM.has(t)) return "sim";
  if (NAO.has(t)) return "nao";
  return null;
}

// ── Os botões da proposta (o «cartão» do Muse, no WhatsApp) ─────────────────
//
// O botão leva o id da pendência: tocar no «Sim» de um cartão ANTIGO não
// confirma a proposta que está esperando agora (o título do botão chega como
// texto «Sim», e sem o id cairia no `lerResposta`).

export type BotaoProposta = "sim" | "nao" | "sempre";

const RE_BOTAO = /^prop:([0-9a-f-]{36}):(sim|nao|sempre)$/;

export function idDoBotaoProposta(pendenciaId: string, b: BotaoProposta): string {
  return `prop:${pendenciaId}:${b}`;
}

export function lerBotaoProposta(id: string | null | undefined): { pendenciaId: string; botao: BotaoProposta } | null {
  const m = RE_BOTAO.exec(id ?? "");
  return m ? { pendenciaId: m[1], botao: m[2] as BotaoProposta } : null;
}

/** A Meta limita o corpo da mensagem com botões a 1024 caracteres e o título a 20. */
export const LIMITE_CORPO_BOTOES = 1024;

/** «Sim, sempre» só aparece onde a permissão aceita «permitir» E a proposta sairia direto com ela. */
export function botoesDaProposta(pendenciaId: string, comSempre: boolean): { id: string; titulo: string }[] {
  return [
    { id: idDoBotaoProposta(pendenciaId, "sim"), titulo: "Sim" },
    ...(comSempre ? [{ id: idDoBotaoProposta(pendenciaId, "sempre"), titulo: "Sim, sempre" }] : []),
    { id: idDoBotaoProposta(pendenciaId, "nao"), titulo: "Não" },
  ];
}
