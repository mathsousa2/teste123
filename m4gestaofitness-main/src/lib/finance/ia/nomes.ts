// Resolução tolerante de nomes para o assistente de IA.
// Função pura — sem acesso a banco, sem IA. O modelo NÃO calcula nem adivinha:
// se ficar ambíguo, devolvemos os candidatos para o assistente perguntar de volta.
import { SCHEMA, MONTHS_FULL, type CustomRowRef } from "../schema";

export function norm(s: string): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type AlvoTipo = "kpi" | "grupo" | "linha";

export interface Alvo {
  tipo: AlvoTipo;
  id: string;
  nome: string;
}

export type ResolveResult<T> =
  | { ok: true; valor: T }
  | { ok: false; ambiguo: boolean; candidatos: string[] };

/**
 * KPIs do resumo mensal — são os campos de `MonthSummary` (a escada por natureza).
 * Ficam de fora os campos cujo id coincide com um id de GRUPO (`deducoes`, `variaveis`, `da`,
 * `financeiro`, e `abaixoDaLinha` = grupo `caixa`): o catálogo resolve por id e o grupo já dá o
 * mesmo número, com composição — dois alvos com o mesmo id seriam um sorteio.
 */
export const KPIS: Alvo[] = [
  { tipo: "kpi", id: "receitaBruta", nome: "Faturamento" },
  { tipo: "kpi", id: "receitaLiquida", nome: "Receita líquida" },
  { tipo: "kpi", id: "margemContribuicao", nome: "Margem de contribuição" },
  { tipo: "kpi", id: "fixos", nome: "Custos fixos" },
  { tipo: "kpi", id: "ebitda", nome: "EBITDA" },
  { tipo: "kpi", id: "ebit", nome: "EBIT" },
  { tipo: "kpi", id: "resultado", nome: "Resultado líquido" },
  { tipo: "kpi", id: "despesaTotal", nome: "Despesa total" },
  { tipo: "kpi", id: "margem", nome: "Margem (%)" },
  { tipo: "kpi", id: "pontoEquilibrio", nome: "Ponto de equilíbrio" },
];

/** Sinônimos coloquiais -> id de linha, grupo ou kpi. */
const SINONIMOS: Record<string, string> = {
  folha: "pessoal",
  "folha de pagamento": "pessoal",
  pessoal: "pessoal",
  equipe: "pessoal",
  funcionarios: "pessoal",
  salario: "salarios",
  salarios: "salarios",
  aluguel: "aluguel",
  locacao: "aluguel",
  luz: "energia",
  "conta de luz": "energia",
  energia: "energia",
  agua: "agua",
  internet: "internet",
  marketing: "mkt",
  trafego: "mkt_trafego",
  "trafego pago": "mkt_trafego",
  manutencao: "manut",
  ocupacao: "ocup",
  administrativo: "oper",
  // encargos (INSS, FGTS, sindicato) entraram em `pessoal`; o grupo `encargos` morreu (15/09)
  encargos: "pessoal",
  imposto: "das",
  impostos: "das",
  simples: "das",
  "simples nacional": "das",
  deducoes: "deducoes",
  faturamento: "receitaBruta",
  receita: "receitaBruta",
  vendas: "vendas",
  "receita bruta": "receitaBruta",
  "receita liquida": "receitaLiquida",
  "margem de contribuicao": "margemContribuicao",
  variaveis: "variaveis",
  fixos: "fixos",
  "custos fixos": "fixos",
  ebitda: "ebitda",
  depreciacao: "da",
  despesa: "despesaTotal",
  despesas: "despesaTotal",
  "despesa total": "despesaTotal",
  custo: "despesaTotal",
  custos: "despesaTotal",
  lucro: "resultado",
  resultado: "resultado",
  "resultado liquido": "resultado",
  margem: "margem",
  // a parcela do financiamento aponta para `principal` (D1/D25); o motor desdobra os juros em `juros_fin`
  financiamento: "principal",
  financiamentos: "principal",
  parcela: "principal",
  emprestimo: "principal",
  emprestimos: "principal",
  juros: "juros_fin",
  "juros do financiamento": "juros_fin",
  "juros dos financiamentos": "juros_fin",
  "juros da divida": "juros_fin",
  "encargos do financiamento": "juros_fin",
  tarifa: "tarifas_bancarias",
  tarifas: "tarifas_bancarias",
  "tarifa bancaria": "tarifas_bancarias",
  "tarifas bancarias": "tarifas_bancarias",
  rendimento: "rendimentos",
  aplicacao: "rendimentos",
  financeiro: "financeiro",
  "amortizacao extraordinaria": "amortizacao_extra",
  amortizacao: "amortizacao_extra",
  investimento: "investimentos",
  investimentos: "investimentos",
  capex: "investimentos",
  aporte: "aportes",
  royalties: "royalties",
  contabilidade: "contabil",
  cartao: "taxas",
  maquininha: "taxas",
};

export function catalogo(customRows: CustomRowRef[] = []): Alvo[] {
  const out: Alvo[] = [...KPIS];
  for (const g of SCHEMA) {
    out.push({ tipo: "grupo", id: g.id, nome: g.label });
    for (const r of g.rows) out.push({ tipo: "linha", id: r.id, nome: r.name });
  }
  for (const cr of customRows) out.push({ tipo: "linha", id: cr.id, nome: cr.name });
  return out;
}

/** Lista de alvos válidos, em texto, para injetar no prompt do roteador. */
export function alvosParaPrompt(): string {
  const linhas = SCHEMA.map((g) => `  • ${g.label}: ${g.rows.map((r) => r.name).join(", ")}`);
  return [
    `Grupos do DRE: ${SCHEMA.map((g) => g.label).join(", ")}`,
    "Linhas de cada grupo:",
    ...linhas,
    `Indicadores (KPIs): ${KPIS.map((k) => k.nome).join(", ")}`,
  ].join("\n");
}

function distancia(a: string, b: string): number {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[n]!;
}

/** Os nomes do catálogo mais parecidos com o texto — para sugerir "você quis dizer". */
export function parecidos(texto: string, customRows: CustomRowRef[] = [], quantos = 3): string[] {
  const q = norm(texto);
  if (!q) return [];
  const toks = q.split(" ").filter(Boolean);
  const pontuados = catalogo(customRows).map((a) => {
    const n = norm(a.nome);
    const nt = n.split(" ").filter(Boolean);
    const comuns = toks.filter((t) => nt.some((x) => x === t || x.startsWith(t) || t.startsWith(x))).length;
    const d = distancia(q, n);
    return { nome: a.nome, score: comuns * 10 - d / Math.max(q.length, n.length) };
  });
  return pontuados
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, quantos)
    .map((p) => p.nome);
}

/**
 * Resolve "folha", "aluguel", "Folha & Pessoal" -> alvo do DRE.
 * `extras` é o vocabulário aprendido (tabela `finance_ia_sinonimos`): termo
 * normalizado -> id de alvo. Ele tem precedência sobre a constante do código,
 * porque foi mapeado à mão por um admin a partir do uso real.
 */
/**
 * M3 (histórico): "juros" deixou de ser linha livre do DRE em 09/2026 e ia para a dívida.
 * Desde 15/09 os juros do mês SÃO uma linha calculada (`juros_fin`, do cronograma) — "juros"
 * resolve por sinônimo. Só o CUSTO da dívida (taxa, juros futuros) continua sem linha de mês:
 * quem perguntar por ele vai para as ferramentas de dívida (`custoDaDivida`).
 */
export const TERMOS_DE_DIVIDA = new Set([
  "custo da divida",
  "custo do financiamento",
]);

export function ehTermoDeDivida(texto: string): boolean {
  return TERMOS_DE_DIVIDA.has(norm(texto));
}

export function resolveAlvo(
  texto: string,
  customRows: CustomRowRef[] = [],
  extras: Record<string, string> = {},
): ResolveResult<Alvo> {
  const q = norm(texto);
  if (!q) return { ok: false, ambiguo: false, candidatos: [] };
  // Custo da dívida não é linha do DRE: quem pedir vai para a dívida (o mais próximo no mês é `juros_fin`).
  if (ehTermoDeDivida(q) && !extras[q]) {
    return { ok: false, ambiguo: false, candidatos: ["Juros de financiamentos"] };
  }
  const cat = catalogo(customRows);

  const byId = (id: string) => cat.find((a) => a.id === id);
  const sinonimo = (t: string) => extras[t] ?? SINONIMOS[t];

  // 1) id exato
  const direto = byId(texto) ?? byId(q.replace(/ /g, "_"));
  if (direto) return { ok: true, valor: direto };

  // 2) sinônimo (aprendido primeiro, depois o do código)
  const sin = sinonimo(q);
  if (sin) {
    const a = byId(sin);
    if (a) return { ok: true, valor: a };
  }


  // 3) nome exato
  const exato = cat.filter((a) => norm(a.nome) === q);
  if (exato.length === 1) return { ok: true, valor: exato[0]! };

  // 4) contém
  const parciais = cat.filter((a) => norm(a.nome).includes(q) || q.includes(norm(a.nome)));
  if (parciais.length === 1) return { ok: true, valor: parciais[0]! };
  if (parciais.length > 1) {
    // preferência: grupo antes de linha quando o texto bate com o rótulo do grupo
    const grupos = parciais.filter((a) => a.tipo === "grupo" && norm(a.nome).startsWith(q));
    if (grupos.length === 1) return { ok: true, valor: grupos[0]! };
    return { ok: false, ambiguo: true, candidatos: parciais.slice(0, 8).map((a) => a.nome) };
  }

  // 5) fallback por TOKEN: "despesas extras" -> tenta "despesas" e "extras"
  const toks = q.split(" ").filter((t) => t.length > 2);
  if (toks.length > 1) {
    const achados = new Map<string, Alvo>();
    for (const t of toks) {
      const s = sinonimo(t);
      const porSin = s ? byId(s) : undefined;

      if (porSin) achados.set(`${porSin.tipo}:${porSin.id}`, porSin);
      for (const a of cat) {
        const n = norm(a.nome);
        if (n === t || n.split(" ").includes(t)) achados.set(`${a.tipo}:${a.id}`, a);
      }
    }
    const lista = [...achados.values()];
    if (lista.length === 1) return { ok: true, valor: lista[0]! };
    if (lista.length > 1) {
      return { ok: false, ambiguo: true, candidatos: lista.slice(0, 8).map((a) => a.nome) };
    }
  }

  return { ok: false, ambiguo: false, candidatos: parecidos(texto, customRows) };
}


export interface UnitRef { id: string; name: string }

/** Resolve "aricanduva", "rio das pedras", "rede" -> unidade. */
export function resolveUnidade(
  texto: string | null | undefined,
  units: UnitRef[],
): ResolveResult<{ id: string | null; nome: string }> {
  const q = norm(texto ?? "");
  if (!q) return { ok: false, ambiguo: false, candidatos: units.map((u) => u.name) };
  if (["rede", "todas", "todas as unidades", "all", "consolidado", "geral"].includes(q)) {
    return { ok: true, valor: { id: null, nome: "Rede (todas as unidades)" } };
  }
  const porId = units.find((u) => u.id === texto);
  if (porId) return { ok: true, valor: { id: porId.id, nome: porId.name } };

  const exato = units.filter((u) => norm(u.name) === q);
  if (exato.length === 1) return { ok: true, valor: { id: exato[0]!.id, nome: exato[0]!.name } };

  const parciais = units.filter((u) => norm(u.name).includes(q) || q.includes(norm(u.name)));
  if (parciais.length === 1) return { ok: true, valor: { id: parciais[0]!.id, nome: parciais[0]!.name } };
  if (parciais.length > 1) {
    return { ok: false, ambiguo: true, candidatos: parciais.map((u) => u.name) };
  }
  return { ok: false, ambiguo: false, candidatos: units.map((u) => u.name) };
}

/**
 * ATENÇÃO AO MÊS: o app inteiro usa mês 0-indexed (janeiro = 0). O modelo e o
 * usuário falam em mês de calendário (janeiro = 1). Estas duas funções são a
 * ÚNICA fronteira de conversão do assistente.
 */
export function mesHumanoParaIndex(mes: number): number {
  return Math.min(11, Math.max(0, Math.round(mes) - 1));
}
export function mesIndexParaHumano(m0: number): number {
  return m0 + 1;
}

export function labelMes(year: number, m0: number): string {
  return `${MONTHS_FULL[m0] ?? "?"}/${year}`;
}

/** Aplica um deslocamento de meses sobre (ano, mês 0-indexed). */
export function deslocarMes(year: number, m0: number, delta: number): { year: number; month: number } {
  const t = year * 12 + m0 + delta;
  return { year: Math.floor(t / 12), month: ((t % 12) + 12) % 12 };
}
