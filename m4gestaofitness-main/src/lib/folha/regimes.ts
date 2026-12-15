/**
 * T3 (regime tributário por CNPJ) e T4 (convenção coletiva) · regras puras, testadas, usadas pelo servidor antes de
 * gravar. O banco (0282) repete as mesmas regras; aqui elas viram mensagem clara para a tela.
 * Nenhum número de cliente mora no código: quem preenche é o Gustavo (com o contador), pela tela.
 */

export const REGIMES = ["mei", "simples", "presumido", "real"] as const;
export type Regime = (typeof REGIMES)[number];
export const NOMES_REGIME: Record<Regime, string> = {
  mei: "MEI",
  simples: "Simples Nacional",
  presumido: "Lucro Presumido",
  real: "Lucro Real",
};
export const ANEXOS = ["I", "II", "III", "IV", "V"] as const;
export type Anexo = (typeof ANEXOS)[number];

export const TIPOS_CLAUSULA = ["piso", "reajuste", "vale_refeicao", "adicional", "outro"] as const;
export type TipoClausula = (typeof TIPOS_CLAUSULA)[number];
export const NOMES_CLAUSULA: Record<TipoClausula, string> = {
  piso: "Piso salarial",
  reajuste: "Reajuste",
  vale_refeicao: "Vale-refeição",
  adicional: "Adicional",
  outro: "Outra cláusula",
};
export const UNIDADES_VALOR = ["R$/mês", "R$/dia", "R$/hora", "%"] as const;

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export interface Periodo {
  desde: string;
  ate: string | null;
}

/** Erro de datas, ou null. */
export function erroDoPeriodo(p: Periodo): string | null {
  if (!DIA.test(p.desde)) return "Informe a data de início.";
  if (p.ate !== null && !DIA.test(p.ate)) return "A data de fim está incompleta.";
  if (p.ate !== null && p.ate < p.desde) return "A data de fim é anterior à de início.";
  return null;
}

/** Dois períodos (fim nulo = em aberto) se encostam ou se cruzam, contando os dois dias das pontas. */
export function sobrepoe(a: Periodo, b: Periodo): boolean {
  const fimA = a.ate ?? "9999-12-31";
  const fimB = b.ate ?? "9999-12-31";
  return a.desde <= fimB && b.desde <= fimA;
}

/** O registro que vale numa data, ou null (nunca adivinha). */
export function vigenteEm<T extends Periodo>(lista: T[], dia: string): T | null {
  const achados = lista.filter((x) => x.desde <= dia && (x.ate === null || dia <= x.ate));
  if (achados.length > 1) throw new Error("Há dois registros valendo no mesmo dia: corrija as datas.");
  return achados[0] ?? null;
}

export interface NovoRegime extends Periodo {
  regime: Regime;
  simplesAnexo: Anexo | null;
  rat: number | null;
  fap: number | null;
  terceiros: number | null;
  fonte: string;
}

/** Erro do regime novo frente aos que o mesmo CNPJ já tem, ou null. */
export function erroDoRegime(n: NovoRegime, existentes: Periodo[]): string | null {
  const e = erroDoPeriodo(n);
  if (e) return e;
  if (n.regime === "simples" && !n.simplesAnexo) return "No Simples Nacional, diga o anexo (I a V).";
  if (n.regime !== "simples" && n.simplesAnexo) return "Anexo só existe no Simples Nacional.";
  if (n.rat !== null && (n.rat < 0 || n.rat > 100)) return "O RAT é um percentual entre 0 e 100.";
  if (n.fap !== null && (n.fap < 0 || n.fap > 10)) return "O FAP é um multiplicador (por exemplo 1,0000).";
  if (n.terceiros !== null && (n.terceiros < 0 || n.terceiros > 100)) return "Terceiros é um percentual entre 0 e 100.";
  if (!n.fonte.trim()) return "Diga quem informou (por exemplo: o contador, em tal data).";
  if (existentes.some((x) => sobrepoe(x, n))) return "Este CNPJ já tem um regime nesse período: ponha data de fim no anterior primeiro.";
  return null;
}

export interface NovaClausula {
  tipo: TipoClausula;
  descricao: string;
  valor: number | null;
  percentual: number | null;
  unidade: (typeof UNIDADES_VALOR)[number] | null;
}

export function erroDaClausula(c: NovaClausula): string | null {
  if (!c.descricao.trim()) return "Descreva a cláusula.";
  if (c.valor !== null && c.percentual !== null) return "Use valor OU percentual, não os dois.";
  if (c.valor !== null && (c.unidade === null || c.unidade === "%")) return "Diga se o valor é por mês, por dia ou por hora.";
  if (c.percentual !== null && c.unidade !== "%") return "Percentual usa a unidade %.";
  return null;
}
