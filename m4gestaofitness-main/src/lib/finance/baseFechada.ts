/**
 * BASE DA PROJEÇÃO — decisão do dono: só entram na média os meses FECHADOS.
 *
 * Mês aberto não é dado, é mês sendo preenchido: um mês com faturamento zero e
 * despesa lançada derrubava a média de receita (era o caso do filtro antigo,
 * `receita > 0 || despesaTotal > 0`). Quem sabe se o mês acabou é
 * `resultado_congelado.fechado` — a projeção passa a consultar essa trava.
 *
 * Nada aqui toca em banco: são funções puras, testáveis e compartilhadas entre
 * a tela de Projeção e as ferramentas do Orion.
 */

/** Chave estável de mês. `month` é 0-indexed, como em todo o Finance. */
export function chaveMes(year: number, month: number): string {
  return `${year}-${month}`;
}

/** Abaixo disso a média é frágil demais para ser apresentada sem ressalva. */
export const MINIMO_MESES_FECHADOS = 3;

export interface PontoBase {
  year: number;
  /** 0-indexed */
  month: number;
}

export interface BaseDaProjecao<T extends PontoBase> {
  /** Os meses fechados dentro da janela — a base real do cálculo. */
  usados: T[];
  /** Quantidade de meses fechados usados. */
  quantidade: number;
  /** true quando não há nenhum mês fechado: não existe projeção. */
  semBase: boolean;
  /** true quando há base, mas com menos de 3 meses fechados. */
  fragil: boolean;
}

/** Fica só com os meses fechados da janela. Nenhum outro filtro. */
export function baseDaProjecao<T extends PontoBase>(
  janela: T[],
  fechados: Iterable<string>,
): BaseDaProjecao<T> {
  const set = fechados instanceof Set ? fechados : new Set(fechados);
  const usados = janela.filter((p) => set.has(chaveMes(p.year, p.month)));
  return {
    usados,
    quantidade: usados.length,
    semBase: usados.length === 0,
    fragil: usados.length > 0 && usados.length < MINIMO_MESES_FECHADOS,
  };
}

/** Mensagem única de base insuficiente — tela e Orion nunca divergem. */
export function avisoBaseFragil(n: number): string {
  return `Base de ${n} ${n === 1 ? "mês fechado" : "meses fechados"} — projeção pouco confiável com menos de ${MINIMO_MESES_FECHADOS}.`;
}

/** Mensagem única de "não há o que projetar" — nunca devolver zeros no lugar. */
export const SEM_BASE_FECHADA =
  "Não há nenhum mês fechado nessa janela, então não há base para projetar. Feche um mês em Resumo e a projeção passa a existir.";
