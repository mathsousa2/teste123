export type RowOrderMap = Record<string, Record<string, number>>;

export function buildRowOrderMap(
  rows: { group_id: string; row_id: string; sort_order: number }[],
): RowOrderMap {
  const m: RowOrderMap = {};
  for (const r of rows) {
    (m[r.group_id] ??= {})[r.row_id] = r.sort_order;
  }
  return m;
}

export function sortRowsByOrder<T extends { id: string }>(
  rows: T[],
  groupId: string,
  orderMap?: RowOrderMap,
): T[] {
  const ord = orderMap?.[groupId];
  if (!ord) return rows;
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const va = ord[a.r.id] ?? 10000 + a.i;
      const vb = ord[b.r.id] ?? 10000 + b.i;
      return va - vb;
    })
    .map((x) => x.r);
}

/**
 * Como o grupo entra no resultado — é o que `calcMonth` soma, sem conhecer id nenhum
 * (§2 do CLAUDE.md: se muda por categoria, é campo na ficha, nunca `if (id)`).
 *
 *   receita    → Receita Bruta
 *   deducao    → (–) chega à Receita Líquida
 *   variavel   → (–) chega à Margem de Contribuição
 *   fixo       → (–) chega ao EBITDA
 *   da         → (–) depreciação e amortização: chega ao EBIT; não é dinheiro
 *   financeiro → (±) juros, tarifas, rendimentos: chega ao Resultado; fora do EBITDA (ITG 1000)
 *   caixa      → abaixo da linha: movimenta caixa, NUNCA entra no resultado
 *
 * Decidido em 14–15/09/2026 (registros 1730, 1921, 1551, 1603 em M4/log/).
 */
export type Papel = "receita" | "deducao" | "variavel" | "fixo" | "da" | "financeiro" | "caixa";

/**
 * Como a COMPETÊNCIA de cada linha nasce (registro 2026-09-15_1551). Não muda a soma —
 * diz à tela como pedir o número e ao fechamento quando ele é definitivo:
 *
 *   venda      → mês da venda (EVO por competenceDate; deduções sobre a venda)
 *   vigencia   → contrato com vigência: o cadastro preenche o mês (aluguel, salários, licenças)
 *   consumo    → fatura com período de referência (água, luz): estimado até a fatura chegar
 *   anual      → rateado 1/12 (IPTU, seguro, alvarás)
 *   receita    → % da receita do mês (DAS, royalties, taxas, FPP, comissões)
 *   calculado  → cronograma ou depreciação — não se digita
 *   fato       → data do fato (manutenção avulsa, rescisão, multa)
 *   caixa      → só caixa (principal, CAPEX, aportes)
 */
export type Reconhecimento = "venda" | "vigencia" | "consumo" | "anual" | "receita" | "calculado" | "fato" | "caixa";

export interface DreRow {
  id: string;
  name: string;
  onlyMonths?: number[];
  /** sub-rótulo dentro do grupo (Encargos · Sistemas · Serviços profissionais · Contratos de manutenção…) */
  sub?: string;
  /** dentro de um grupo de saída, esta linha ENTRA (rendimento de aplicação, aporte de sócio): soma com sinal contrário */
  entrada?: boolean;
  /** vem de cronograma ou de cálculo; a tela não digita (juros e principal de financiamento_parcelas, amortização extra) */
  calculada?: boolean;
  /** se desdobra por imóvel (Ocupação): a soma é da linha; o imóvel é campo da custom row, não parte do nome */
  porImovel?: boolean;
  /** serviço contratado de terceiro (PJ) — entra na soma atravessada «Serviços contratados de terceiros» */
  terceiro?: boolean;
  reconhecimento: Reconhecimento;
}

export interface CustomRowRef {
  id: string;
  group_id: string;
  name: string;
  source_extra_id?: string | null;
  anchor_row_id?: string | null;
  active_until_year?: number | null;
  active_until_month?: number | null;
}

/** Uma custom row deixa de existir depois do mês `active_until`. */
export function customActive(cr: CustomRowRef, year: number, month: number): boolean {
  if (cr.active_until_year == null || cr.active_until_month == null) return true;
  if (year < cr.active_until_year) return true;
  if (year > cr.active_until_year) return false;
  return month <= cr.active_until_month;
}

/** Lista de custom rows vigentes no mês — é ela que deve chegar em calcMonth/sumGroup. */
export function activeCustomRows<T extends CustomRowRef>(
  rows: T[] | undefined | null,
  year: number,
  month: number,
): T[] {
  return (rows ?? []).filter((cr) => customActive(cr, year, month));
}

export interface DreGroup {
  id: string;
  label: string;
  papel: Papel;
  rows: DreRow[];
}

export const MONTHS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export const MONTHS_FULL = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/**
 * A DRE por natureza económica — 11 grupos (10 de resultado + `caixa`), 58 linhas.
 * Desenho e mapa de ids: M4/referencia/DRE_por_Natureza_SCHEMA_Proposto_2026-09-14.md.
 *
 * Regra dos ids: grupo que sobrevive mantém o id de hoje (`extras.row_id` de despesa/entrada grava o
 * id do GRUPO; `custom_rows.group_id` e `row_order.group_id` também) — rec, pessoal, ocup, manut, mkt,
 * oper. Morreram `encargos` (entrou em pessoal) e `naoop` (virou financeiro + caixa). Trocaram de id:
 * imposto → das, juros → tarifas_bancarias, emprestimos → juros_fin + principal (migration 0057).
 *
 * ⚠️ A linha `darf` saiu em 09/09/2026 (o DARF de jun/2026 era o INSS lançado duas vezes); o dado
 * continua em `monthly_entries` com `row_id = 'darf'` (§4: não se apaga) e não soma em lugar nenhum.
 * ⚠️ `ecad` não existe: a academia não paga (15/09).
 */
export const SCHEMA: DreGroup[] = [
  { id: "rec", label: "Receita Bruta", papel: "receita", rows: [
    { id: "vendas", name: "Vendas", reconhecimento: "venda" },
    { id: "gympass", name: "Wellhub (GymPass)", reconhecimento: "venda" },
    { id: "totalpass", name: "TotalPass", reconhecimento: "venda" },
  ]},
  { id: "deducoes", label: "(–) Deduções da receita", papel: "deducao", rows: [
    { id: "das", name: "Impostos sobre receita (Simples / DAS)", reconhecimento: "receita" },
    { id: "inadimplencia", name: "Inadimplência do mês", reconhecimento: "venda" },
    { id: "cancelamentos", name: "Cancelamentos e estornos", reconhecimento: "venda" },
  ]},
  { id: "variaveis", label: "(–) Custos e despesas variáveis", papel: "variavel", rows: [
    { id: "royalties", name: "Royalties", reconhecimento: "receita" },
    { id: "taxas", name: "Taxas de cartão / maquininha", reconhecimento: "receita" },
    { id: "fpp", name: "Fundo de propaganda (FPP)", reconhecimento: "receita" },
    { id: "evo_rec", name: "EVO Recorrência", reconhecimento: "receita" },
    { id: "comissoes", name: "Comissões e bonificações", reconhecimento: "receita" },
  ]},
  { id: "pessoal", label: "(–) Folha e encargos", papel: "fixo", rows: [
    { id: "salarios", name: "Salários", reconhecimento: "vigencia" },
    { id: "vales", name: "Vales (dia 20)", reconhecimento: "vigencia" },
    { id: "prolabore", name: "Pró-labore", reconhecimento: "vigencia" },
    { id: "professores", name: "Modalidades", reconhecimento: "vigencia" },
    { id: "folguistas", name: "Folguistas", reconhecimento: "fato" },
    { id: "vt", name: "Vale-transporte (VT)", reconhecimento: "vigencia" },
    { id: "vr", name: "Vale-refeição (VR)", reconhecimento: "vigencia" },
    { id: "decimo", name: "Décimo Terceiro (13º)", onlyMonths: [10, 11], reconhecimento: "caixa" },
    { id: "ferias", name: "Férias", reconhecimento: "fato" },
    { id: "rescisoes", name: "Rescisões", reconhecimento: "fato" },
    { id: "inss", name: "INSS", sub: "Encargos", reconhecimento: "vigencia" },
    { id: "fgts", name: "FGTS", sub: "Encargos", reconhecimento: "vigencia" },
    { id: "sindicato", name: "Sindicato", sub: "Encargos", reconhecimento: "vigencia" },
  ]},
  { id: "ocup", label: "(–) Ocupação e estrutura", papel: "fixo", rows: [
    { id: "aluguel", name: "Aluguel", porImovel: true, reconhecimento: "vigencia" },
    { id: "iptu", name: "IPTU", porImovel: true, reconhecimento: "anual" },
    { id: "condominio", name: "Condomínio", porImovel: true, reconhecimento: "vigencia" },
    { id: "energia", name: "Energia elétrica", porImovel: true, reconhecimento: "consumo" },
    { id: "agua", name: "Água", porImovel: true, reconhecimento: "consumo" },
    { id: "internet", name: "Internet", reconhecimento: "consumo" },
    { id: "telefone", name: "Telefone", reconhecimento: "consumo" },
    { id: "limpeza_prod", name: "Produtos de limpeza", reconhecimento: "fato" },
    { id: "seguranca", name: "Segurança e monitoramento", reconhecimento: "vigencia" },
    { id: "seguros", name: "Seguro do imóvel", porImovel: true, reconhecimento: "anual" },
    { id: "alvaras", name: "Alvarás e licenças", reconhecimento: "anual" },
  ]},
  { id: "manut", label: "(–) Manutenção", papel: "fixo", rows: [
    { id: "manut_maq", name: "Maquinário / preventiva", sub: "Contratos de manutenção", terceiro: true, reconhecimento: "vigencia" },
    { id: "manut_ar", name: "Ar-condicionado", sub: "Contratos de manutenção", terceiro: true, reconhecimento: "vigencia" },
    { id: "manut_estofado", name: "Estofados", sub: "Por desgaste", reconhecimento: "fato" },
    { id: "manut_estrutura", name: "Estrutura", sub: "Avulsa", reconhecimento: "fato" },
  ]},
  { id: "mkt", label: "(–) Marketing", papel: "fixo", rows: [
    { id: "mkt_social", name: "Social media", sub: "Agência e contratos", terceiro: true, reconhecimento: "vigencia" },
    { id: "mkt_gestor", name: "Gestor de tráfego", sub: "Agência e contratos", terceiro: true, reconhecimento: "vigencia" },
    { id: "mkt_trafego", name: "Tráfego pago", sub: "Mídia", reconhecimento: "fato" },
  ]},
  { id: "oper", label: "(–) Administrativo", papel: "fixo", rows: [
    { id: "evo", name: "EVO (licença)", sub: "Sistemas", terceiro: true, reconhecimento: "vigencia" },
    { id: "evo_nf", name: "EVO Nota Fiscal", sub: "Sistemas", terceiro: true, reconhecimento: "vigencia" },
    { id: "software", name: "Conciliação bancária", sub: "Sistemas", terceiro: true, reconhecimento: "vigencia" },
    { id: "ponto", name: "Controle de ponto", sub: "Sistemas", terceiro: true, reconhecimento: "vigencia" },
    { id: "contabil", name: "Contabilidade", sub: "Serviços profissionais", terceiro: true, reconhecimento: "vigencia" },
    { id: "juridico", name: "Jurídico", sub: "Serviços profissionais", terceiro: true, reconhecimento: "vigencia" },
  ]},
  { id: "da", label: "(–) Depreciação e amortização", papel: "da", rows: [
    // digitáveis até o Care ter parâmetro de depreciação por máquina (D2)
    { id: "deprec_equip", name: "Depreciação de equipamentos", reconhecimento: "calculado" },
    { id: "amort_benfeitorias", name: "Amortização de benfeitorias", reconhecimento: "calculado" },
  ]},
  { id: "financeiro", label: "(±) Resultado financeiro", papel: "financeiro", rows: [
    { id: "juros_fin", name: "Juros de financiamentos", calculada: true, reconhecimento: "calculado" },   // financiamento_parcelas.encargos_remuneratorios
    { id: "tarifas_bancarias", name: "Tarifas bancárias", reconhecimento: "fato" },                     // era `juros` em naoop — fora do EBITDA (decisão 4)
    { id: "rendimentos", name: "Rendimentos de aplicação (ContaMax)", entrada: true, reconhecimento: "fato" },
    { id: "iof_mora", name: "IOF, multas e juros de mora", reconhecimento: "fato" },
  ]},
  { id: "caixa", label: "Abaixo da linha", papel: "caixa", rows: [
    { id: "principal", name: "Amortização de principal", calculada: true, reconhecimento: "caixa" },   // financiamento_parcelas.amortizacao — o cadastro de financiamento aponta para cá (D1/D25)
    { id: "amortizacao_extra", name: "Amortização extraordinária", calculada: true, reconhecimento: "caixa" },
    { id: "investimentos", name: "Investimentos (CAPEX)", reconhecimento: "caixa" },
    { id: "aportes", name: "Aportes de sócio / distribuição de lucros", entrada: true, reconhecimento: "caixa" },
  ]},
];

/** ids de grupo e de linha, derivados do SCHEMA — para quem precisa validar um `row_id` gravado */
export const GROUP_IDS: ReadonlySet<string> = new Set(SCHEMA.map((g) => g.id));
export const ROW_IDS: ReadonlySet<string> = new Set(SCHEMA.flatMap((g) => g.rows.map((r) => r.id)));

/** linhas que vêm de cronograma/cálculo e não aceitam digitação nem upsert manual */
export const LINHAS_CALCULADAS: ReadonlySet<string> = new Set(
  SCHEMA.flatMap((g) => g.rows.filter((r) => r.calculada).map((r) => r.id)),
);

export function groupOf(rowId: string): DreGroup | undefined {
  return SCHEMA.find((g) => g.rows.some((r) => r.id === rowId));
}

export function rowOf(rowId: string): DreRow | undefined {
  for (const g of SCHEMA) {
    const r = g.rows.find((x) => x.id === rowId);
    if (r) return r;
  }
  return undefined;
}

/** os grupos de RESULTADO (tudo menos `caixa`) — o que a DRE mostra como escada */
export const GRUPOS_RESULTADO: readonly DreGroup[] = SCHEMA.filter((g) => g.papel !== "caixa");
/** os grupos de SAÍDA que a tela chama de «despesa» (deduções, variáveis, fixos, D&A, financeiro) */
export const GRUPOS_DESPESA: readonly DreGroup[] = SCHEMA.filter((g) => g.papel !== "receita" && g.papel !== "caixa");
/**
 * D7 — as portas por papel: despesa extra e nova linha cabem em deduções, variáveis, fixos e financeiro;
 * nada em D&A (é cálculo) nem em caixa (não é despesa); receita só aceita entrada extra.
 */
export function aceitaDespesaExtra(g: DreGroup): boolean {
  return g.papel !== "receita" && g.papel !== "da" && g.papel !== "caixa";
}
export const GRUPOS_DESPESA_EXTRA: readonly DreGroup[] = SCHEMA.filter(aceitaDespesaExtra);

export type EntriesMap = Record<string, number>;

/**
 * O que `calcMonth` devolve. Subtotais da escada por natureza:
 *   receitaLiquida = receitaBruta − deducoes
 *   margemContribuicao = receitaLiquida − variaveis
 *   ebitda = margemContribuicao − fixos
 *   ebit = ebitda − da
 *   resultado = ebit − financeiro          (financeiro > 0 é custo; rendimentos entram com sinal contrário)
 *   despesaTotal = receitaBruta − resultado (D3: UMA fórmula — sem principal, sem CAPEX)
 *   margem = resultado / receitaLiquida, em %  (D4: sobre a receita líquida)
 *   pontoEquilibrio = (fixos + da + financeiro) / (margemContribuicao / receitaLiquida), em R$ de receita líquida
 *   abaixoDaLinha = saídas − entradas do grupo `caixa` — fora do resultado
 */
export interface MonthSummary {
  receitaBruta: number;
  deducoes: number;
  receitaLiquida: number;
  variaveis: number;
  margemContribuicao: number;
  fixos: number;
  ebitda: number;
  da: number;
  ebit: number;
  financeiro: number;
  resultado: number;
  despesaTotal: number;
  margem: number;
  pontoEquilibrio: number;
  abaixoDaLinha: number;
  byGroup: Record<string, number>;
}

/**
 * Soma de um grupo no mês: a chave sintética `__g_<grupo>` (despesas/entradas extras), as custom rows do
 * grupo e as linhas do esquema (respeitando `onlyMonths`). Linha com `entrada: true` soma com sinal
 * contrário — num grupo de saída, ela reduz a saída.
 */
export function sumGroup(group: DreGroup, entries: EntriesMap, month: number, customRows?: CustomRowRef[]): number {
  let s = entries[`__g_${group.id}`] || 0;
  if (customRows) {
    for (const cr of customRows) {
      if (cr.group_id === group.id) s += entries[cr.id] || 0;
    }
  }
  for (const r of group.rows) {
    if (r.onlyMonths !== undefined && !r.onlyMonths.includes(month)) continue;
    const v = entries[r.id] || 0;
    s += r.entrada ? -v : v;
  }
  return s;
}

export function calcMonth(entries: EntriesMap, month: number, customRows?: CustomRowRef[]): MonthSummary {
  const byGroup: Record<string, number> = {};
  const porPapel: Record<Papel, number> = { receita: 0, deducao: 0, variavel: 0, fixo: 0, da: 0, financeiro: 0, caixa: 0 };
  for (const g of SCHEMA) {
    const s = sumGroup(g, entries, month, customRows);
    byGroup[g.id] = s;
    porPapel[g.papel] += s;
  }
  const receitaBruta = porPapel.receita;
  const deducoes = porPapel.deducao;
  const receitaLiquida = receitaBruta - deducoes;
  const variaveis = porPapel.variavel;
  const margemContribuicao = receitaLiquida - variaveis;
  const fixos = porPapel.fixo;
  const ebitda = margemContribuicao - fixos;
  const da = porPapel.da;
  const ebit = ebitda - da;
  const financeiro = porPapel.financeiro;
  const resultado = ebit - financeiro;
  const despesaTotal = receitaBruta - resultado;
  const margem = receitaLiquida > 0 ? (resultado / receitaLiquida) * 100 : 0;
  const mcRatio = receitaLiquida > 0 ? margemContribuicao / receitaLiquida : 0;
  const pontoEquilibrio = mcRatio > 0 ? (fixos + da + financeiro) / mcRatio : 0;
  const abaixoDaLinha = porPapel.caixa;
  return { receitaBruta, deducoes, receitaLiquida, variaveis, margemContribuicao, fixos, ebitda, da, ebit, financeiro, resultado, despesaTotal, margem, pontoEquilibrio, abaixoDaLinha, byGroup };
}

export function aggregateEntries(maps: EntriesMap[]): EntriesMap {
  const out: EntriesMap = {};
  for (const m of maps) for (const k in m) out[k] = (out[k] || 0) + m[k];
  return out;
}

export function fmtBRL(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return (n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "M";
  if (abs >= 1_000) return (n / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "k";
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}
