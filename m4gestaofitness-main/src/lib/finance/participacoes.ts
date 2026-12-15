// Cota espelhada: duas pessoas (marido e mulher, por exemplo) representam a
// MESMA cota da unidade. Cada uma continua vendo o próprio percentual e o
// próprio resultado no portal — o espelho existe só para que a cota não seja
// contada duas vezes em SOMAS (e-mail de fechamento, Orion, conferências).
//
// Regra única: soma ignora linhas com `cotaEspelhaDe` preenchido. Listas NÃO
// ignoram — as duas pessoas continuam aparecendo.

export interface ParticipacaoLinha {
  userId: string;
  participationPct: number;
  /** id de quem detém a cota original; null = cota própria */
  cotaEspelhaDe?: string | null;
}

/** Soma das participações da unidade, contando cada cota uma vez só. */
export function somarParticipacoes(linhas: ParticipacaoLinha[]): number {
  return linhas
    .filter((l) => !l.cotaEspelhaDe)
    .reduce((s, l) => s + (Number(l.participationPct) || 0), 0);
}

/** Só as linhas que contam na soma. */
export function linhasQueSomam<T extends ParticipacaoLinha>(linhas: T[]): T[] {
  return linhas.filter((l) => !l.cotaEspelhaDe);
}

const TOL_PCT = 0.01;

export function fechaCem(soma: number): boolean {
  return Math.abs(soma - 100) <= TOL_PCT;
}

/** Participação de alguém que a lista da tela NÃO mostra (conta arquivada). */
export interface ParticipacaoArquivada {
  nome: string;
  pct: number;
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));

/**
 * Aviso da tela de Usuários. null quando fecha 100% (ou quando não há cotas).
 *
 * O número é o total REAL da unidade (inclui arquivados). Quando parte dele vem
 * de alguém que a lista não mostra, o aviso NOMEIA a pessoa — um aviso calculado
 * sobre uma população diferente da que a tela mostra é um beco sem saída.
 */
export function avisoParticipacao(
  unitName: string,
  soma: number,
  arquivados: ParticipacaoArquivada[] = [],
): string | null {
  if (soma <= TOL_PCT) return null;
  if (fechaCem(soma)) return null;
  const base = `${unitName} soma ${num(soma)}% — as participações não fecham. Revise ou marque as cotas espelhadas.`;
  const ocultos = arquivados.filter((a) => (Number(a.pct) || 0) > TOL_PCT);
  if (ocultos.length === 0) return base;
  const trechos = ocultos.map((a) => `${num(Number(a.pct) || 0)}% de ${a.nome}`);
  const lista =
    trechos.length === 1
      ? trechos[0]
      : `${trechos.slice(0, -1).join(", ")} e ${trechos[trechos.length - 1]}`;
  const verbo = ocultos.length === 1 ? "que está arquivado" : "que estão arquivados";
  return `${base} Inclui ${lista}, ${verbo} e não ${ocultos.length === 1 ? "aparece" : "aparecem"} nesta lista.`;
}

