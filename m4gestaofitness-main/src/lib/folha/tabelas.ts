/**
 * T2 · Tabelas da folha com vigência (D-50). Funções PURAS: escolhem a tabela que vale numa data e fazem as contas
 * oficiais. NENHUM número oficial aqui dentro: todos vêm de `m4_tabelas_oficiais` (migração 0281), cada linha com
 * o ato legal e o link. Os testes usam cópias das linhas da migração.
 *
 * 🔴 «Não sei» ≠ zero (§3): sem tabela vigente na data, a conta não sai (null), nunca vira zero.
 * Arredondamento: a conta é feita inteira e arredondada no centavo no fim (a confirmar com o contador).
 */

export type NomeTabela =
  | "inss_empregado"
  | "irrf_mensal"
  | "irrf_reducao_mensal"
  | "irrf_dependente"
  | "irrf_desconto_simplificado"
  | "salario_minimo"
  | "salario_familia"
  | "fgts"
  | "vale_transporte";

export interface LinhaTabela<D = unknown> {
  id?: string;
  tabela: NomeTabela;
  vigente_desde: string; // AAAA-MM-DD
  vigente_ate: string | null;
  dados: D;
  fonte_ato: string;
  fonte_url: string;
}

export interface DadosInss {
  faixas: { ate: number; aliquota: number }[];
  teto: number;
}
export interface DadosIrrf {
  faixas: { ate: number | null; aliquota: number; deduzir: number }[];
}
export interface DadosReducao {
  isento_ate: number;
  reducao_maxima: number;
  faixa_ate: number;
  constante: number;
  fator: number;
}
export interface DadosSalarioFamilia {
  cota: number;
  limite_remuneracao: number;
}

export const centavos = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** A linha da tabela que vale na data (`AAAA-MM-DD`). Nenhuma → null. Mais de uma → erro (o banco proíbe). */
export function vigente<D>(linhas: LinhaTabela[], tabela: NomeTabela, data: string): LinhaTabela<D> | null {
  const d = data.slice(0, 10);
  const achadas = linhas.filter((l) => l.tabela === tabela && l.vigente_desde <= d && (l.vigente_ate === null || l.vigente_ate >= d));
  if (achadas.length > 1) throw new Error(`a tabela ${tabela} tem duas vigências em ${d}`);
  return (achadas[0] as LinhaTabela<D>) ?? null;
}

/** INSS do empregado (progressivo, faixa a faixa, até o teto). */
export function inssDoEmpregadoCom(base: number, t: DadosInss): number {
  const b = Math.min(Math.max(base, 0), t.teto);
  let de = 0;
  let total = 0;
  for (const f of t.faixas) {
    if (b <= de) break;
    total += (Math.min(b, f.ate) - de) * (f.aliquota / 100);
    de = f.ate;
  }
  return centavos(total);
}

export function inssDoEmpregado(base: number, data: string, linhas: LinhaTabela[]): number | null {
  const t = vigente<DadosInss>(linhas, "inss_empregado", data);
  return t ? inssDoEmpregadoCom(base, t.dados) : null;
}

/** Imposto pela tabela progressiva (base já com as deduções). */
export function impostoPelaTabela(base: number, t: DadosIrrf): number {
  if (base <= 0) return 0;
  const f = t.faixas.find((x) => x.ate === null || base <= x.ate) ?? t.faixas[t.faixas.length - 1];
  return centavos(Math.max(0, base * (f.aliquota / 100) - f.deduzir));
}

/** Redução da Lei 15.270 (art. 3º-A da Lei 9.250), sobre os RENDIMENTOS tributáveis do mês, limitada ao imposto. */
export function reducaoMensal(rendimentos: number, imposto: number, r: DadosReducao | null): number {
  if (!r) return 0;
  let red = 0;
  if (rendimentos <= r.isento_ate) red = r.reducao_maxima;
  else if (rendimentos <= r.faixa_ate) red = Math.max(0, r.constante - r.fator * rendimentos);
  return centavos(Math.min(red, imposto));
}

export interface ContaIrrf {
  rendimentos: number;
  deducoesLegais: number;
  descontoSimplificado: number;
  usouSimplificado: boolean;
  base: number;
  impostoTabela: number;
  reducao: number;
  imposto: number;
}

/**
 * IRRF do mês. Deduções legais = INSS + dependentes × valor (+ pensão alimentícia, se houver); o desconto
 * simplificado (25% do teto da faixa isenta) entra no lugar delas se for maior (Lei 9.250, art. 4º, § 2º).
 * Sem a tabela do mês → null.
 */
export function irrfMensal(
  e: { rendimentos: number; inss: number; dependentes: number; pensao?: number },
  data: string,
  linhas: LinhaTabela[],
): ContaIrrf | null {
  const tab = vigente<DadosIrrf>(linhas, "irrf_mensal", data);
  const dep = vigente<{ valor: number }>(linhas, "irrf_dependente", data);
  const simp = vigente<{ percentual_da_faixa_isenta: number }>(linhas, "irrf_desconto_simplificado", data);
  if (!tab || !dep) return null;
  const reducao = vigente<DadosReducao>(linhas, "irrf_reducao_mensal", data);
  const deducoesLegais = centavos(e.inss + e.dependentes * dep.dados.valor + (e.pensao ?? 0));
  const faixaIsenta = tab.dados.faixas.find((f) => f.aliquota === 0)?.ate ?? 0;
  const descontoSimplificado = simp ? centavos((faixaIsenta * simp.dados.percentual_da_faixa_isenta) / 100) : 0;
  const usouSimplificado = descontoSimplificado > deducoesLegais;
  const base = centavos(Math.max(0, e.rendimentos - (usouSimplificado ? descontoSimplificado : deducoesLegais)));
  const impostoTabela = impostoPelaTabela(base, tab.dados);
  const red = reducaoMensal(e.rendimentos, impostoTabela, reducao?.dados ?? null);
  return {
    rendimentos: e.rendimentos,
    deducoesLegais,
    descontoSimplificado,
    usouSimplificado,
    base,
    impostoTabela,
    reducao: red,
    imposto: centavos(impostoTabela - red),
  };
}

/** Salário-família: cota × filhos, só para quem ganha até o limite. Sem tabela → null. */
export function salarioFamilia(remuneracao: number, filhos: number, data: string, linhas: LinhaTabela[]): number | null {
  const t = vigente<DadosSalarioFamilia>(linhas, "salario_familia", data);
  if (!t) return null;
  return remuneracao <= t.dados.limite_remuneracao ? centavos(t.dados.cota * Math.max(0, filhos)) : 0;
}

export function fgtsDoMes(remuneracao: number, data: string, linhas: LinhaTabela[]): number | null {
  const t = vigente<{ percentual: number }>(linhas, "fgts", data);
  return t ? centavos((remuneracao * t.dados.percentual) / 100) : null;
}

/** O máximo que se desconta de vale-transporte: 6% do salário básico (ou o custo, se for menor). */
export function descontoValeTransporte(salarioBasico: number, custoDoVale: number, data: string, linhas: LinhaTabela[]): number | null {
  const t = vigente<{ percentual_maximo_desconto: number }>(linhas, "vale_transporte", data);
  return t ? centavos(Math.min(custoDoVale, (salarioBasico * t.dados.percentual_maximo_desconto) / 100)) : null;
}

export function salarioMinimo(data: string, linhas: LinhaTabela[]): number | null {
  return vigente<{ mensal: number }>(linhas, "salario_minimo", data)?.dados.mensal ?? null;
}

/** Nomes para a tela. */
export const NOMES_TABELA: Record<NomeTabela, string> = {
  inss_empregado: "INSS do empregado",
  irrf_mensal: "IRRF · tabela progressiva mensal",
  irrf_reducao_mensal: "IRRF · redução mensal (Lei 15.270)",
  irrf_dependente: "IRRF · dedução por dependente",
  irrf_desconto_simplificado: "IRRF · desconto simplificado mensal",
  salario_minimo: "Salário mínimo",
  salario_familia: "Salário-família",
  fgts: "FGTS",
  vale_transporte: "Vale-transporte (desconto máximo)",
};
