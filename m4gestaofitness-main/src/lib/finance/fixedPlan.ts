// Planejamento puro das vigências de "despesa fixa".
// A regra é: num dado mês existe NO MÁXIMO uma vigência valendo. Se o banco
// tiver mais de uma sobreposta (histórico), encerramos todas ao criar a nova.
export interface VigenciaFixa {
  id: string;
  start_year: number;
  start_month: number;
  end_year: number | null;
  end_month: number | null;
}

const ym = (y: number, m: number) => y * 12 + m;

function prevMonth(year: number, month: number) {
  return month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 };
}

export function vigenciasAtivas<T extends VigenciaFixa>(rows: T[], year: number, month: number): T[] {
  const now = ym(year, month);
  return rows.filter((r) => {
    const s = ym(r.start_year, r.start_month);
    const e = r.end_year != null && r.end_month != null ? ym(r.end_year, r.end_month) : Infinity;
    return s <= now && now <= e;
  });
}

export interface PlanoFixa {
  /** vigência que começa exatamente neste mês e deve receber o novo valor */
  updateId: string | null;
  /** duplicatas que também começam neste mês — não há como encerrar, então somem */
  deleteIds: string[];
  /** vigências antigas a encerrar no mês anterior */
  closeIds: string[];
  /** encerrar em (só faz sentido com closeIds) */
  closeAt: { year: number; month: number };
  /** criar nova vigência começando neste mês */
  insert: boolean;
}

/** O que fazer ao definir/alterar o valor fixo de uma linha no mês informado. */
export function planSetFixed(rows: VigenciaFixa[], year: number, month: number): PlanoFixa {
  const ativas = vigenciasAtivas(rows, year, month);
  const now = ym(year, month);
  const exatas = ativas.filter((r) => ym(r.start_year, r.start_month) === now);
  const manter = exatas.length ? exatas[exatas.length - 1] : null;
  const pm = prevMonth(year, month);
  return {
    updateId: manter?.id ?? null,
    deleteIds: exatas.filter((r) => r.id !== manter?.id).map((r) => r.id),
    closeIds: ativas
      .filter((r) => ym(r.start_year, r.start_month) < now)
      .map((r) => r.id),
    closeAt: { year: pm.y, month: pm.m },
    insert: !manter,
  };
}

export interface PlanoUnfix {
  deleteIds: string[];
  closeIds: string[];
  closeAt: { year: number; month: number };
}

/** O que fazer ao remover o valor fixo de uma linha a partir do mês informado. */
export function planUnfix(rows: VigenciaFixa[], year: number, month: number): PlanoUnfix {
  const ativas = vigenciasAtivas(rows, year, month);
  const now = ym(year, month);
  const pm = prevMonth(year, month);
  return {
    deleteIds: ativas.filter((r) => ym(r.start_year, r.start_month) === now).map((r) => r.id),
    closeIds: ativas.filter((r) => ym(r.start_year, r.start_month) < now).map((r) => r.id),
    closeAt: { year: pm.y, month: pm.m },
  };
}
