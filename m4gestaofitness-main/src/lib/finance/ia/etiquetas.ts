// Carimbos da Mensa (identificadores ainda «Orion») — módulo puro (sem React, sem banco), testável.
//
// Toda resposta abre com etiquetas curtas em caixa alta: o ESCOPO (rede ou
// unidade) e o ESTADO DO PERÍODO, com cor semântica. Premissas assumidas
// pela ferramenta também viram etiqueta — nada disso é escrito pelo modelo.

export type CorEtiqueta = "neutro" | "ambar" | "roxo" | "verde" | "azul";

// Os nomes das cores ficaram (são a chave do dado); os valores são tokens do
// tema M4, para valer no claro e no escuro (rebranding interno, 08/12/2026):
// âmbar = atenção (warning), verde = conciliado (a cor do Contas), roxo = em
// conciliação (névoa da paleta), azul = contratado (a cor do texto).
export const COR_ETIQUETA: Record<CorEtiqueta, string> = {
  neutro: "var(--muted-foreground)",
  ambar: "var(--warning)",
  roxo: "var(--nevoa)",
  verde: "var(--primary)",
  azul: "var(--foreground)",
};

export interface Etiqueta {
  texto: string;
  cor: CorEtiqueta;
}

export function diasNoMes(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** "REDE" ou o nome da unidade, sempre em caixa alta. */
export function etiquetaDeEscopo(unitNome: string | null): Etiqueta {
  const t = (unitNome ?? "").trim();
  return { texto: (t ? t : "Rede").toUpperCase(), cor: "neutro" };
}

export interface EstadoPeriodo {
  year: number;
  month: number;
  /** mês já conciliado/fechado */
  fechado: boolean;
  /** quantas pendências abertas quando o mês está em conciliação */
  pendencias?: number | null;
  /** nome do mês por extenso, já pronto */
  mesPorExtenso: string;
  agora?: Date;
}

/**
 * Estado do período:
 * - mês corrente → EM FORMAÇÃO · DIA d DE n (âmbar)
 * - mês fechado  → {MÊS} CONCILIADO (verde)
 * - mês passado ainda aberto → EM CONCILIAÇÃO [· N PENDÊNCIAS] (roxo)
 */
export function etiquetaDePeriodo(e: EstadoPeriodo): Etiqueta {
  const agora = e.agora ?? new Date();
  const corrente = agora.getFullYear() === e.year && agora.getMonth() === e.month;
  if (corrente) {
    return {
      texto: `EM FORMAÇÃO · DIA ${agora.getDate()} DE ${diasNoMes(e.year, e.month)}`,
      cor: "ambar",
    };
  }
  if (e.fechado) return { texto: `${e.mesPorExtenso.toUpperCase()} CONCILIADO`, cor: "verde" };
  const n = e.pendencias ?? 0;
  return {
    texto: n > 0 ? `EM CONCILIAÇÃO · ${n} ${n === 1 ? "PENDÊNCIA" : "PENDÊNCIAS"}` : "EM CONCILIAÇÃO",
    cor: "roxo",
  };
}

/** Ferramentas que respondem sobre contrato — o período do DRE não se aplica. */
const FERRAMENTAS_CONTRATADAS = new Set([
  "posicaoDivida",
  "simularAmortizacao",
  "explicarCriterios",
  "parcelasDoMes",
  "quitacaoContrato",
  "cronogramaContrato",
]);

export function ehRespostaContratada(ferramenta: string | null): boolean {
  return !!ferramenta && FERRAMENTAS_CONTRATADAS.has(ferramenta);
}

/**
 * Premissas assumidas viram etiqueta a partir dos ARGUMENTOS reais da
 * ferramenta — nunca de texto livre.
 */
export function etiquetasDePremissa(argumentosJson: string | null): Etiqueta[] {
  if (!argumentosJson) return [];
  let a: Record<string, unknown>;
  try {
    a = JSON.parse(argumentosJson) as Record<string, unknown>;
  } catch {
    return [];
  }
  const out: Etiqueta[] = [];
  const dias = a["dias"] ?? a["janelaDias"] ?? a["corteDias"];
  if (typeof dias === "number" && dias > 0) out.push({ texto: `CORTE DE ${dias} DIAS`, cor: "neutro" });
  const base = a["base"] ?? a["baseReceita"];
  if (base === "liquida" || a["receitaLiquida"] === true) out.push({ texto: "RECEITA LÍQUIDA", cor: "neutro" });
  return out;
}

export interface EntradaCarimbos {
  unitNome: string | null;
  ferramenta: string | null;
  argumentos: string | null;
  periodo: EstadoPeriodo;
}

/** A fita completa de carimbos de uma resposta, na ordem em que aparece. */
export function carimbosDaResposta(e: EntradaCarimbos): Etiqueta[] {
  const fita: Etiqueta[] = [etiquetaDeEscopo(e.unitNome)];
  fita.push(
    ehRespostaContratada(e.ferramenta)
      ? { texto: "CONTRATADO", cor: "azul" }
      : etiquetaDePeriodo(e.periodo),
  );
  return [...fita, ...etiquetasDePremissa(e.argumentos)];
}
