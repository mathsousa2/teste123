// Quando o Orion precisa de PREMISSA antes de responder — módulo puro.
//
// "Quando eu quito tudo?" não tem resposta única: depende de haver ou não
// aporte além da parcela. Em vez de assumir, o Orion pergunta em dois passos.

function norm(t: string): string {
  return String(t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Pergunta de prazo de quitação SEM a premissa de amortização já dita. */
export function precisaPremissaDeAmortizacao(texto: string): boolean {
  const q = norm(texto);
  const ehQuitacao = /\b(quit|quitar|quitacao|livre da divida|fico livre)/.test(q) && /\b(quando|em quanto tempo|que mes|prazo)\b/.test(q);
  if (!ehQuitacao) return false;
  const jaTemPremissa = /amortiz|aporte|aportar|extra por mes|sem amortizacao|so as parcelas/.test(q);
  return !jaTemPremissa;
}

export const PERGUNTA_AMORTIZACAO = "Considerar amortização extra?";
export const PERGUNTA_APORTE = "Quanto por mês, além da parcela?";

export const OPCOES_AMORTIZACAO = [
  { id: "sem", titulo: "Sem amortização", descricao: "Só as parcelas já contratadas" },
  { id: "com", titulo: "Com amortização", descricao: "Aporte mensal além da parcela" },
] as const;

/** A pergunta final, montada deterministicamente a partir da escolha. */
export function perguntaComPremissa(base: string, escolha: "sem" | "com", aporteMensal?: number): string {
  const b = base.trim().replace(/\s+/g, " ");
  if (escolha === "sem") return `${b} (sem amortização extra, só as parcelas já contratadas)`;
  const v = Math.round(aporteMensal ?? 0);
  return `${b} (com amortização extra de R$ ${v.toLocaleString("pt-BR")} por mês, além da parcela)`;
}
