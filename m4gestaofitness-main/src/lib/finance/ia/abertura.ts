// Abertura do chat do Orion: regras de animação e armazenamento local.
// Tudo por DISPOSITIVO (localStorage), nunca por conta.

export type PeriodoDoDia = "madrugada" | "manha" | "tarde" | "noite";

const CHAVE_ABERTURA = "orion:abertura";
const CHAVE_CARTAO = "orion:cartao-visto";
const UMA_HORA = 60 * 60 * 1000;

/**
 * Segue a hora REAL do aparelho:
 * 00–05 madrugada · 05–12 manhã · 12–18 tarde · 18–24 noite.
 */
export function periodoDoDia(d: Date = new Date()): PeriodoDoDia {
  const h = d.getHours();
  if (h < 5) return "madrugada";
  if (h < 12) return "manha";
  if (h < 18) return "tarde";
  return "noite";
}

export function saudacaoDoPeriodo(p: PeriodoDoDia): string {
  if (p === "madrugada") return "Ainda de pé";
  return p === "manha" ? "Bom dia" : p === "tarde" ? "Boa tarde" : "Boa noite";
}

/** Só o primeiro nome, sem pronome de tratamento. */
export function primeiroNome(nome?: string | null): string {
  const n = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  return n.replace(/^(sr\.?|sra\.?|dr\.?|dra\.?)$/i, "");
}

/**
 * Estado vazio: a saudação em duas linhas — a primeira em peso leve, o nome
 * embaixo em peso médio. Segue a hora real do aparelho.
 * NÃO é o texto de identidade (ORION.saudacao/tagline), que é a resposta a "olá".
 */
export function saudacaoEmDuasLinhas(
  nome?: string | null,
  d: Date = new Date(),
): { saudacao: string; nome: string } {
  return { saudacao: saudacaoDoPeriodo(periodoDoDia(d)), nome: primeiroNome(nome) };
}

export function prefereMenosMovimento(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface PlanoDeAbertura {
  /** primeiríssima vez desta pessoa neste aparelho */
  mostrarCartao: boolean;
  /** a saudação é nova → vale animar a chegada */
  animar: boolean;
}

/**
 * Decide o plano e JÁ carimba o aparelho (chamar uma vez por abertura).
 * Anima quando mudou o período do dia ou passou mais de uma hora da última
 * abertura. O cartão de apresentação só na primeiríssima vez.
 */
export function planejarAbertura(agora: Date = new Date()): PlanoDeAbertura {
  const periodo = periodoDoDia(agora);
  if (typeof window === "undefined") return { mostrarCartao: false, animar: false };

  let mostrarCartao = false;
  let animar = true;
  try {
    mostrarCartao = window.localStorage.getItem(CHAVE_CARTAO) !== "1";
    const bruto = window.localStorage.getItem(CHAVE_ABERTURA);
    if (bruto) {
      const salvo = JSON.parse(bruto) as { ts?: number; periodo?: PeriodoDoDia };
      const mesmoPeriodo = salvo.periodo === periodo;
      const recente = typeof salvo.ts === "number" && agora.getTime() - salvo.ts <= UMA_HORA;
      animar = !(mesmoPeriodo && recente);
    }
    window.localStorage.setItem(CHAVE_ABERTURA, JSON.stringify({ ts: agora.getTime(), periodo }));
    if (mostrarCartao) window.localStorage.setItem(CHAVE_CARTAO, "1");
  } catch {
    /* aparelho sem storage: entra pronto */
  }

  if (prefereMenosMovimento()) animar = false;
  return { mostrarCartao, animar };
}
