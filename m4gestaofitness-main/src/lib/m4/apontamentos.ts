/**
 * Apontamentos (0203): tipos e formatação, sem servidor — dá para testar.
 * Regra do Gustavo (10/12/2026): basta UMA fonte não bater; fonte sem dado é «sem dado para conferir».
 */

export type ModuloApont = "contas" | "acordo";

export type FonteApont = { nome: string; origem: string; valor: string | null };

export type Apontamento = {
  id: string;
  unidade: string;
  assunto: string;
  par: string;
  modulos: string[];
  fontes: FonteApont[];
  /** Há uma correção pronta para aplicar (o apontamento diz o que muda). */
  podeCorrigir: boolean;
  /** Foi «não corrigido» com «vale até», e a data passou. */
  reaberto: boolean;
  motivoAnterior: string | null;
  criadoEm: string;
};

export type ItemHistorico = {
  id: string;
  quando: string;
  unidade: string;
  assunto: string;
  saida: string;
  detalhe: string;
  origem: "apontamento" | "correcao";
};

export type DadosApontamentos = {
  podeVer: boolean;
  abertos: Apontamento[];
  historico: ItemHistorico[];
};

export const ROTULO_ALVO: Record<string, string> = {
  aluguel: "Aluguel",
  vigencia: "Vigência",
  escalonamento: "Escalonamento do aluguel",
};

const MOTIVO_MIN_APONT = 12;
export { MOTIVO_MIN_APONT };

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const mesAno = (m: unknown, a: unknown) =>
  typeof m === "number" && typeof a === "number" ? `${String(m).padStart(2, "0")}/${a}` : "?";

type Obj = Record<string, unknown> | null | undefined;

/** Uma linha legível para uma correção antiga de `legal_correcoes` (antes → depois). */
export function detalheCorrecao(alvo: string, antes: Obj, depois: Obj): string {
  const a = antes ?? {};
  const d = depois ?? {};
  if (alvo === "aluguel" && typeof a.monthlyValue === "number" && typeof d.monthlyValue === "number") {
    return `${brl(a.monthlyValue)} → ${brl(d.monthlyValue)} por mês`;
  }
  if (alvo === "vigencia") {
    const p = (o: Record<string, unknown>) =>
      `${mesAno(o.startMonth, o.startYear)}–${mesAno(o.endMonth, o.endYear)}`;
    return `${p(a)} → ${p(d)}`;
  }
  if (alvo === "escalonamento") {
    const n = (o: Record<string, unknown>) => (Array.isArray(o.steps) ? o.steps.length : 0);
    const na = n(a);
    const nd = n(d);
    return na === nd ? `${nd} degraus, valores ajustados ao contrato` : `${na} → ${nd} degraus`;
  }
  return "cadastro ajustado ao contrato";
}

/** Quantas fontes ainda não têm dado para conferir. */
export const fontesSemDado = (a: Pick<Apontamento, "fontes">) => a.fontes.filter((f) => !f.valor).length;
