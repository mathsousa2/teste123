// Regime de pagamento de um contrato de locação: em que mês o dinheiro sai,
// em relação ao mês de uso do imóvel. Módulo puro — sem React, sem Supabase.
//
// A regra do sistema: **despesa comum entra no mês em que o dinheiro sai**.
// Logo a vigência do cadastro do Finance marca os meses do PAGAMENTO, não os
// da ocupação. O deslocamento abaixo é a distância entre um e outro.

export type RegimePagamento = "mes_anterior" | "mes_de_uso" | "mes_seguinte";

export const REGIMES: RegimePagamento[] = ["mes_anterior", "mes_de_uso", "mes_seguinte"];

/** Texto da opção, do jeito que a pessoa lê ao lado da cláusula. */
export const REGIME_OPCAO: Record<RegimePagamento, string> = {
  mes_anterior: "adiantado, antes do mês de uso",
  mes_de_uso: "dentro do próprio mês de uso",
  mes_seguinte: "no mês seguinte ao mês usado",
};

/** Como a frase aparece no meio de um texto corrido. */
export const REGIME_FRASE: Record<RegimePagamento, string> = {
  mes_anterior: "adiantado, no mês anterior ao mês usado",
  mes_de_uso: "dentro do próprio mês de uso",
  mes_seguinte: "no mês seguinte ao mês usado",
};

/** Meses de deslocamento entre o mês de uso e o mês do pagamento. */
export const DESLOCAMENTO: Record<RegimePagamento, number> = {
  mes_anterior: -1,
  mes_de_uso: 0,
  mes_seguinte: 1,
};

/** Sem resposta não se desloca nada — e quem chama tem de dizer isso na tela. */
export function deslocamentoDoRegime(regime: RegimePagamento | null | undefined): number {
  return regime ? DESLOCAMENTO[regime] : 0;
}

export function ehRegime(v: unknown): v is RegimePagamento {
  return typeof v === "string" && (REGIMES as string[]).includes(v);
}

function semAcento(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Sugestão calculada a partir da cláusula do dia de vencimento. Sugestão não é
 * resposta: quem responde é uma pessoa, com um clique.
 */
export function regimeSugerido(texto: string | null | undefined): RegimePagamento | null {
  if (!texto) return null;
  const t = semAcento(texto);
  if (t.includes("subsequente") || t.includes("vencido")) return "mes_seguinte";
  if (t.includes("antecipad") || t.includes("adiantad")) return "mes_anterior";
  return null;
}

/** O motivo da sugestão, escrito por extenso, com o pedaço que a disparou. */
export function motivoDaSugestao(texto: string | null | undefined): string {
  const r = regimeSugerido(texto);
  if (!r) return "a cláusula não deixa claro; responda pelo que acontece na prática";
  const t = semAcento(texto ?? "");
  const gatilho = r === "mes_seguinte"
    ? (t.includes("subsequente") ? "subsequente" : "vencido")
    : (t.includes("antecipad") ? "antecipado" : "adiantado");
  const alvo = r === "mes_seguinte" ? "o mês seguinte" : "o mês anterior";
  return `a cláusula diz "${gatilho}" — sugere ${alvo}`;
}

export const PERGUNTA_REGIME = "QUANDO ESTE CONTRATO PAGA?";

/** Recusa do servidor e frase da tela: as duas dizem exatamente a mesma coisa. */
export const EXIGE_REGIME =
  "responda quando este contrato paga, no campo Dia de vencimento — o cadastro marca os meses do pagamento, não os da ocupação";

export const COMPARADO_SEM_REGIME =
  "comparado sem deslocamento — responda quando este contrato paga";

export function textoRespondidoEm(quando: string | null | undefined): string | null {
  if (!quando) return null;
  const d = new Date(quando);
  if (Number.isNaN(d.getTime())) return null;
  return `respondido em ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })}`;
}
