// Motivos de falha do Orion — módulo puro (sem IA, sem banco, sem servidor).
//
// Existe para que a tela NUNCA mostre erro cru (JSON do validador, stack,
// mensagem do provedor) e para que o registro em `finance_ia_perguntas.erro`
// guarde o motivo REAL, e não um "provedor: ..." cego.

export type MotivoFalhaIA = "incompleto" | "provedor" | "resposta_invalida" | "rede";

/** Rótulo curto e estável, gravado no banco. Não é texto de tela. */
export const ROTULO_FALHA: Record<MotivoFalhaIA, string> = {
  incompleto: "stream incompleto",
  provedor: "falha do provedor",
  resposta_invalida: "resposta nao-JSON",
  rede: "erro de rede",
};

/**
 * Texto de tela por motivo. Nenhum termina em dois pontos: não há lista
 * depois deles.
 */
export const TEXTO_FALHA: Record<MotivoFalhaIA, string> = {
  incompleto:
    "A resposta foi interrompida antes de terminar. Pergunte de novo — os números continuam nas telas.",
  provedor: "O serviço de IA está fora do ar agora. Os números continuam nas telas.",
  resposta_invalida:
    "Não entendi sua pergunta. Reformule em uma frase, dizendo o que você quer ver e de qual mês.",
  rede: "Não consegui falar com o serviço de IA agora. Os números continuam nas telas.",
};

export function textoDeFalha(motivo: MotivoFalhaIA): string {
  return TEXTO_FALHA[motivo];
}

const GENERICA = "Não consegui responder agora. Tente de novo em instantes.";

/**
 * Regra do componente: qualquer erro que chegue à tela vira frase em
 * português. Erro estruturado (array/objeto JSON do Zod, por exemplo) nunca
 * é impresso.
 */
export function mensagemAmigavel(bruto: unknown): string {
  const texto =
    typeof bruto === "string"
      ? bruto
      : bruto instanceof Error
        ? bruto.message
        : bruto == null
          ? ""
          : JSON.stringify(bruto);
  const t = texto.trim();
  if (!t) return GENERICA;
  if (/too_small|String must contain at least 2/i.test(t)) {
    return "Escreva a pergunta com pelo menos duas letras.";
  }
  if (/^[[{]/.test(t)) return GENERICA;
  if (/"code"\s*:|"path"\s*:|\bZodError\b|invalid_type/i.test(t)) return GENERICA;
  return t;
}

/** Mínimo aceito pelo validador do servidor. A tela trava antes de enviar. */
export const MIN_PERGUNTA = 2;

export function podeEnviar(texto: string): boolean {
  return String(texto ?? "").trim().length >= MIN_PERGUNTA;
}
