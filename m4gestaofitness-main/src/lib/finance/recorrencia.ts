/**
 * RECORRENTE × AVULSO nas entradas extras.
 *
 * A média da projeção estima o que se repete. Uma venda de equipamento que
 * aconteceu uma vez (vigência de um mês só) não se repete — esticá-la para os
 * seis meses seguintes é a mesma família do bug do mês aberto.
 *
 * A distinção NÃO é "extra × operacional": entrada extra cadastrada com
 * vigência é recorrente e continua sendo projetada. A distinção vem da própria
 * vigência gravada em `extras` — nunca do texto do rótulo.
 *
 * COMO A MÉDIA FICA: a média usa só a receita OPERACIONAL dos meses fechados,
 * e as entradas extras recorrentes voltam mês a mês pela vigência (o termo
 * `extraReceita` do loop de projeção). Se elas ficassem também dentro da média,
 * seriam contadas duas vezes no futuro. O avulso não tem vigência futura, então
 * simplesmente não reaparece — que é exatamente o que se quer.
 *
 * O avulso continua inteiro no resultado do mês em que aconteceu: nada aqui
 * mexe no DRE realizado.
 */

export interface VigenciaEntrada {
  start_year: number;
  start_month: number;
  end_year: number | null;
  end_month: number | null;
  installments_total: number | null;
}

/** Uma entrada extra ativa num mês, já com o valor daquele mês. */
export interface EntradaExtraDoMes extends VigenciaEntrada {
  id: string;
  label: string;
  valor: number;
}

/**
 * Avulso = vigência que cobre um único mês, ou uma parcela só.
 * Sem vigência de fim (`end_*` nulo) é recorrente por prazo indeterminado.
 */
export function ehEntradaAvulsa(e: VigenciaEntrada): boolean {
  if (e.installments_total === 1) return true;
  if (e.end_year === null || e.end_month === null) return false;
  return e.end_year === e.start_year && e.end_month === e.start_month;
}

/** Item que ficou de fora da média, para a ressalva. */
export interface ForaDaMedia {
  label: string;
  valor: number;
}

export interface MesDaBase {
  /** Receita total do mês (operacional + entradas extras), como o DRE mostra. */
  receita: number;
  /** Entradas extras ativas nesse mês. */
  entradas: EntradaExtraDoMes[];
}

/**
 * Receita do mês que entra na média: total menos TODAS as entradas extras.
 * As recorrentes voltam pela vigência no futuro; a avulsa não volta nunca.
 */
export function receitaRecorrenteDoMes(mes: MesDaBase): number {
  const extras = mes.entradas.reduce((s, e) => s + e.valor, 0);
  return mes.receita - extras;
}

/** Média da base já limpa de entradas extras. Base vazia = 0. */
export function mediaRecorrente(meses: MesDaBase[]): number {
  if (!meses.length) return 0;
  return meses.reduce((s, m) => s + receitaRecorrenteDoMes(m), 0) / meses.length;
}

/**
 * O que ficou de fora da média por ser avulso — só isso vira ressalva.
 * As recorrentes não entram nessa lista: elas não foram descartadas, foram
 * movidas para o termo de vigência.
 */
export function avulsosForaDaMedia(meses: MesDaBase[]): ForaDaMedia[] {
  const fora: ForaDaMedia[] = [];
  for (const m of meses) {
    for (const e of m.entradas) {
      if (ehEntradaAvulsa(e)) fora.push({ label: e.label, valor: e.valor });
    }
  }
  return fora;
}

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

/** Frase da ressalva. Nada excluído → `null` (nunca ressalva vazia). */
export function ressalvaForaDaMedia(itens: ForaDaMedia[]): string | null {
  if (!itens.length) return null;
  const lista = itens.map((i) => `${i.label} (${brl(i.valor)})`).join(", ");
  return `Fora da média: ${lista} — ${itens.length === 1 ? "lançamento avulso, não se repete" : "lançamentos avulsos, não se repetem"}.`;
}
