// Cálculo puro da correção do cadastro do M4 Finance a partir do que o
// contrato diz. Sem React, sem Supabase, sem escrita. A aritmética de mês vem
// toda de `comparacao.ts` — mês é 0-indexed no Finance inteiro.
import { deYm, mesDaData, moeda, rotuloMes, ym } from "./comparacao";

export type AlvoCorrecao = "aluguel" | "vigencia" | "escalonamento";

export interface Vigencia {
  startYear: number;
  startMonth: number;
  endYear: number | null;
  endMonth: number | null;
}

export interface EstadoAluguel {
  monthlyValue: number | null;
}

/**
 * Início vindo da data do contrato, **deslocada pelo regime de pagamento**, +
 * prazo em meses → vigência do cadastro. O cadastro marca os meses em que o
 * dinheiro sai, não os da ocupação. O fim é `ym(início) + prazo − 1`: os dois
 * extremos contam, igual ao `isActiveInMonth` do DRE.
 * Nov/2024 + 60, deslocamento +1 → Dez/2024 → Nov/2029.
 */
export function novaVigencia(args: {
  valorData: string | null | undefined;
  prazoMeses: number | null | undefined;
  deslocamento?: number;
}): Vigencia | null {
  if (!args.valorData) return null;
  const prazo = args.prazoMeses;
  if (prazo == null || !Number.isFinite(prazo) || prazo <= 0) return null;
  const base = mesDaData(args.valorData);
  if (!base) return null;
  const desloca = Number.isFinite(args.deslocamento) ? Math.trunc(args.deslocamento as number) : 0;
  const inicio = deYm(ym(base.ano, base.mes) + desloca);
  const fim = deYm(ym(inicio.ano, inicio.mes) + Math.trunc(prazo) - 1);
  return { startYear: inicio.ano, startMonth: inicio.mes, endYear: fim.ano, endMonth: fim.mes };
}


/** `Out/2024 → Set/2029` */
export function rotuloVigencia(v: Vigencia): string {
  const fim = v.endYear == null || v.endMonth == null ? "sem fim" : rotuloMes(v.endYear, v.endMonth);
  return `${rotuloMes(v.startYear, v.startMonth)} → ${fim}`;
}

export function mesmaVigencia(a: Vigencia, b: Vigencia): boolean {
  if (a.endYear == null || a.endMonth == null || b.endYear == null || b.endMonth == null) return false;
  return (
    ym(a.startYear, a.startMonth) === ym(b.startYear, b.startMonth) &&
    ym(a.endYear, a.endMonth) === ym(b.endYear, b.endMonth)
  );
}

/**
 * O intervalo que o DRE vai recalcular: do menor início ao maior fim entre a
 * vigência antiga e a nova. Quando alguma das duas é **aberta** (sem fim), o
 * fim é desconhecido — `ultimoYm` vem `null`, e ninguém deve inventar número.
 */
export function mesesAfetados(args: { antes: Vigencia; depois: Vigencia }): {
  primeiroYm: number;
  ultimoYm: number | null;
} {
  const { antes, depois } = args;
  const fim = (v: Vigencia) =>
    v.endYear == null || v.endMonth == null ? null : ym(v.endYear, v.endMonth);
  const fa = fim(antes);
  const fd = fim(depois);
  return {
    primeiroYm: Math.min(ym(antes.startYear, antes.startMonth), ym(depois.startYear, depois.startMonth)),
    ultimoYm: fa == null || fd == null ? null : Math.max(fa, fd),
  };
}

/**
 * Quantidade de meses do intervalo, com os dois extremos contando. `null`
 * quando a vigência é aberta: contagem errada é pior que contagem nenhuma.
 */
export function quantosMeses(intervalo: { primeiroYm: number; ultimoYm: number | null }): number | null {
  if (intervalo.ultimoYm == null) return null;
  return Math.max(0, intervalo.ultimoYm - intervalo.primeiroYm + 1);
}

/** Rótulo do primeiro mês recalculado. */
export function rotuloPrimeiroMes(intervalo: { primeiroYm: number }): string {
  const { ano, mes } = deYm(intervalo.primeiroYm);
  return rotuloMes(ano, mes);
}

/** Quantos meses já fechados caem dentro do intervalo. Só avisa; não bloqueia. */
export function fechadosNoIntervalo(
  fechados: readonly { ano: number; mes: number }[],
  intervalo: { primeiroYm: number; ultimoYm: number | null },
): number {
  const vistos = new Set<number>();
  for (const f of fechados) {
    const n = ym(f.ano, f.mes);
    if (n >= intervalo.primeiroYm && (intervalo.ultimoYm == null || n <= intervalo.ultimoYm)) vistos.add(n);
  }
  return vistos.size;
}


export interface EstadoEscalonamento {
  steps?: unknown;
}

export function resumoDaCorrecao(
  alvo: AlvoCorrecao,
  antes: Vigencia | EstadoAluguel | EstadoEscalonamento,
  depois: Vigencia | EstadoAluguel | EstadoEscalonamento,
): string {
  if (alvo === "escalonamento") {
    const conta = (v: unknown) => (Array.isArray((v as EstadoEscalonamento)?.steps) ? ((v as { steps: unknown[] }).steps).length : 0);
    const a = conta(antes);
    const d = conta(depois);
    const rotulo = (n: number) => (n === 0 ? "sem degraus" : `${n} ${n === 1 ? "degrau" : "degraus"}`);
    return `de ${rotulo(a)} para ${rotulo(d)}`;
  }
  if (alvo === "vigencia") {
    return `de ${rotuloVigencia(antes as Vigencia)} para ${rotuloVigencia(depois as Vigencia)}`;
  }
  const a = (antes as EstadoAluguel).monthlyValue;
  const d = (depois as EstadoAluguel).monthlyValue;
  return `de ${a == null ? "—" : moeda(a)} para ${d == null ? "—" : moeda(d)}`;
}

/**
 * O que mudou numa correção do cadastro, para a linha começar por ISSO (DS-28, 14/12): «de X para **Y**».
 * No escalonamento diz QUAL degrau mudou — o resumo antigo dizia «de 3 degraus para 3 degraus».
 */
export function mudancaDaCorrecao(
  alvo: AlvoCorrecao,
  antes: Vigencia | EstadoAluguel | EstadoEscalonamento,
  depois: Vigencia | EstadoAluguel | EstadoEscalonamento,
): { detalhe: string | null; de: string; para: string } {
  if (alvo === "vigencia") {
    const r = (v: Vigencia) =>
      `${rotuloMes(v.startYear, v.startMonth)} a ${v.endYear == null || v.endMonth == null ? "sem fim" : rotuloMes(v.endYear, v.endMonth)}`;
    return { detalhe: null, de: r(antes as Vigencia), para: r(depois as Vigencia) };
  }
  if (alvo === "aluguel") {
    const a = (antes as EstadoAluguel).monthlyValue;
    const d = (depois as EstadoAluguel).monthlyValue;
    return { detalhe: null, de: a == null ? "sem valor" : moeda(a), para: d == null ? "sem valor" : moeda(d) };
  }
  type Degrau = { year: number; month: number; value: number };
  const lista = (v: unknown): Degrau[] =>
    Array.isArray((v as EstadoEscalonamento)?.steps) ? ((v as { steps: Degrau[] }).steps) : [];
  const a = lista(antes);
  const d = lista(depois);
  const rot = (x: Degrau) => `${moeda(x.value)} a partir de ${rotuloMes(x.year, x.month)}`;
  if (a.length === d.length && a.length > 0) {
    const mudou = a.map((x, i) => i).filter((i) => a[i]!.year !== d[i]!.year || a[i]!.month !== d[i]!.month || a[i]!.value !== d[i]!.value);
    if (mudou.length === 1) {
      const i = mudou[0]!;
      const x = a[i]!;
      const y = d[i]!;
      const soData = x.value === y.value;
      const soValor = x.year === y.year && x.month === y.month;
      if (soData) return { detalhe: `${i + 1}º degrau (${moeda(x.value)}) começava em`, de: rotuloMes(x.year, x.month), para: rotuloMes(y.year, y.month) };
      if (soValor) return { detalhe: `${i + 1}º degrau (${rotuloMes(x.year, x.month)})`, de: moeda(x.value), para: moeda(y.value) };
      return { detalhe: `${i + 1}º degrau`, de: rot(x), para: rot(y) };
    }
  }
  const rotLista = (l: Degrau[]) => (l.length === 0 ? "sem degraus" : l.map(rot).join("; "));
  return { detalhe: null, de: rotLista(a), para: rotLista(d) };
}
