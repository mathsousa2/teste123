/**
 * Convenções coletivas da PLATAFORMA (D-57, 0284): lista única, por ESTADO e por CARGO.
 * Qual convenção vale para uma pessoa = a do CARGO dela, no ESTADO da academia, que começou por último até a data.
 * (Convenção tem ultratividade: vale até a próxima ser assinada — por isso «a mais recente que já começou», e não
 * «a que tem o dia dentro do período».)
 */
export interface ConvencaoParaEscolha {
  id: string;
  uf: string | null;
  desde: string; // AAAA-MM-DD
  /** Cargos ligados e ainda não desligados. */
  cargos: string[];
}

export function convencaoQueVale<T extends ConvencaoParaEscolha>(convencoes: T[], cargo: string, uf: string, dia: string): T | null {
  const candidatas = convencoes.filter((c) => c.uf === uf && c.desde <= dia && c.cargos.includes(cargo));
  if (!candidatas.length) return null;
  return candidatas.reduce((a, b) => (b.desde > a.desde ? b : a));
}

/** Para a tela: em cada estado com academia, quais cargos ficam sem convenção hoje. */
export function cargosSemConvencao<T extends ConvencaoParaEscolha>(convencoes: T[], cargos: string[], uf: string, dia: string): string[] {
  return cargos.filter((k) => !convencaoQueVale(convencoes, k, uf, dia));
}

export const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"] as const;
