/* ------------------------------------------------------------------ *
 * Catálogo de caminhos do EVO que a sonda de diagnóstico visita.       *
 * TODOS são GET. Nenhuma escrita no EVO, em nenhuma hipótese.          *
 * ------------------------------------------------------------------ */

export type EvoGrupoCatalogo =
  | "Agregadores"
  | "Planos, contratos e alunos"
  | "Vendas e equipe"
  | "Financeiro"
  | "Acesso"
  | "Comercial e configuração"
  | "Indicadores";

export interface EvoCaminhoCatalogo {
  grupo: EvoGrupoCatalogo;
  path: string;
  rotulo: string;
  /** true quando o endpoint aceita paginação e a sonda pode mandar ?take=1 */
  take: boolean;
  /** Query extra para a amostra, com {de} e {ate} substituídos por datas ISO. */
  amostraQuery?: string;
}

export const EVO_CATALOGO: EvoCaminhoCatalogo[] = [
  { grupo: "Agregadores", path: "/api/v1/management/aggregators/checkins/search", rotulo: "Check-ins por agregador (traz idMember, plano e agregador)", take: false, amostraQuery: "DtStart={de}&DtEnd={ate}&Take=3" },

  { grupo: "Planos, contratos e alunos", path: "/api/v3/membermembership", rotulo: "Plano de cada aluno", take: true },
  { grupo: "Planos, contratos e alunos", path: "/api/v3/membership", rotulo: "Tabela de planos", take: true },
  { grupo: "Planos, contratos e alunos", path: "/api/v1/membership/category", rotulo: "Categorias de plano", take: false },
  { grupo: "Planos, contratos e alunos", path: "/api/v2/members", rotulo: "Base de alunos", take: true },
  { grupo: "Planos, contratos e alunos", path: "/api/v1/members/basic", rotulo: "Alunos com os contratos embutidos (preço praticado, cancelamento, congelamento)", take: true },
  { grupo: "Planos, contratos e alunos", path: "/api/v2/members/active-members", rotulo: "Alunos ativos (devolve XML)", take: false },
  { grupo: "Planos, contratos e alunos", path: "/api/v1/members/services", rotulo: "Serviços e extras por aluno", take: false },
  { grupo: "Planos, contratos e alunos", path: "/api/v1/members/latest-transfer", rotulo: "Transferência entre unidades", take: false },

  { grupo: "Vendas e equipe", path: "/api/v2/sales", rotulo: "Vendas", take: true, amostraQuery: "dateSaleStart={de}&dateSaleEnd={ate}&showReceivables=true&take=3" },
  { grupo: "Vendas e equipe", path: "/api/v1/sales/sales-items", rotulo: "Itens da venda", take: false },
  { grupo: "Vendas e equipe", path: "/api/v1/sales/by-session-id", rotulo: "Venda por sessão de pagamento", take: false },
  { grupo: "Vendas e equipe", path: "/api/v2/employees", rotulo: "Equipe", take: true },
  { grupo: "Vendas e equipe", path: "/api/v1/employees/permissions", rotulo: "Catálogo de perfis", take: false },

  { grupo: "Financeiro", path: "/api/v1/receivables", rotulo: "Recebíveis (é o que já importamos)", take: true, amostraQuery: "receivingDateStart={de}&receivingDateEnd={ate}&take=3" },
  { grupo: "Financeiro", path: "/api/v1/receivables/debtors", rotulo: "Inadimplência", take: true },
  { grupo: "Financeiro", path: "/api/v1/receivables/receivables-conciliation", rotulo: "Conciliação de recebíveis (exige tipo e janela de cobrança)", take: false, amostraQuery: "conciliationType=1&chargeDateStart={de}&chargeDateEnd={ate}" },
  { grupo: "Financeiro", path: "/api/v1/receivables/pjbank-boletos", rotulo: "Boletos PJBank", take: false },
  { grupo: "Financeiro", path: "/api/v1/payables", rotulo: "Contas a pagar (a despesa)", take: true },
  { grupo: "Financeiro", path: "/api/v1/costcenter", rotulo: "Centro de custo", take: true },
  { grupo: "Financeiro", path: "/api/v1/revenuecenter", rotulo: "Centro de receita", take: true },
  { grupo: "Financeiro", path: "/api/v1/bank-accounts", rotulo: "Contas bancárias", take: false },
  { grupo: "Financeiro", path: "/api/v2/invoices/get-invoices", rotulo: "Notas fiscais", take: true },

  { grupo: "Acesso", path: "/api/v1/entries", rotulo: "Log de entradas da catraca", take: true, amostraQuery: "registerDateStart={de}&registerDateEnd={ate}&take=3" },
  { grupo: "Acesso", path: "/api/v2/accessControl/turnstiles", rotulo: "Catracas cadastradas", take: false },

  { grupo: "Comercial e configuração", path: "/api/v1/voucher", rotulo: "Campanhas e vouchers", take: true },
  { grupo: "Comercial e configuração", path: "/api/v1/product", rotulo: "Catálogo de produtos", take: true },
  { grupo: "Comercial e configuração", path: "/api/v1/service", rotulo: "Catálogo de serviços", take: true },
  { grupo: "Comercial e configuração", path: "/api/v1/partnership", rotulo: "Convênios", take: false },
  { grupo: "Comercial e configuração", path: "/api/v1/configuration", rotulo: "Configuração da filial", take: false },
  { grupo: "Comercial e configuração", path: "/api/v1/configuration/group-branches", rotulo: "Filiais do grupo", take: false },
  { grupo: "Comercial e configuração", path: "/api/v1/configuration/occupation", rotulo: "Ocupação da unidade", take: false },
  { grupo: "Comercial e configuração", path: "/api/v2/configuration/gateway", rotulo: "Meios de pagamento aceitos", take: false },
  { grupo: "Comercial e configuração", path: "/api/v1/configuration/card-flags", rotulo: "Bandeiras de cartão", take: false },
  { grupo: "Comercial e configuração", path: "/api/v1/configuration/card-translation", rotulo: "Tradução dos códigos do gateway", take: false },
  { grupo: "Comercial e configuração", path: "/api/v2/webhook", rotulo: "Webhooks cadastrados (se responde, dá para parar de varrer)", take: false },

  { grupo: "Indicadores", path: "/api/v2/management/activeclients", rotulo: "Alunos ativos (XML)", take: false },
  { grupo: "Indicadores", path: "/api/v2/management/not-renewed", rotulo: "Não renovados (XML)", take: false },

];

export const EVO_GRUPOS: EvoGrupoCatalogo[] = [
  "Agregadores",
  "Planos, contratos e alunos",
  "Vendas e equipe",
  "Financeiro",
  "Acesso",
  "Comercial e configuração",
  "Indicadores",
];

/** Caminhos que exigem um id real — não sondáveis. */
export const EVO_NAO_SONDAVEIS: string[] = [
  "/api/v1/membermembership/{id}",
  "/api/v2/members/{idMember}",
  "/api/v1/members/{idMember}/creditcard",
  "/api/v2/sales/{idSale}",
  "/api/v1/receivables/charge-batches/{id}",
  "/api/v1/voucher/get-codes-by-voucher-id/{id}",
];

export const EVO_GROUP_BRANCHES = "/api/v1/configuration/group-branches";

/** Data ISO (YYYY-MM-DD) a partir de um Date. */
function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * URL da amostra de um caminho: usa `amostraQuery` (com janela dos últimos 30
 * dias) quando existe, senão `?take=3` quando o catálogo aceita paginação.
 */
export function urlDaAmostra(c: EvoCaminhoCatalogo, agora: Date = new Date()): string {
  if (c.amostraQuery) {
    const ate = iso(agora);
    const de = iso(new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000));
    return `${c.path}?${c.amostraQuery.replace(/\{de\}/g, de).replace(/\{ate\}/g, ate)}`;
  }
  return c.take ? `${c.path}?take=3` : c.path;
}

/** URL usada tanto pela sonda quanto pelo botão "ver amostra": uma só verdade. */
export function urlDoCaminho(c: EvoCaminhoCatalogo, agora: Date = new Date()): string {
  return urlDaAmostra(c, agora);
}

const CHAVES_ID = ["idbranch", "idfilial", "branchid", "id", "idbranchmember", "codigo", "code"];
const CHAVES_NOME = [
  "name", "branchname", "internalname", "nomefilial", "nome",
  "description", "descricao", "fantasyname", "tradename",
];

function pegar(obj: Record<string, unknown>, chaves: string[]): unknown {
  const mapa = new Map<string, unknown>();
  for (const k of Object.keys(obj)) mapa.set(k.toLowerCase(), obj[k]);
  for (const c of chaves) {
    const v = mapa.get(c);
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return undefined;
}

export interface LeituraFiliais {
  /** Filiais reconhecidas, com id e/ou nome. `grupo` é o groupName, quando veio. */
  filiais: { id: number | null; nome: string; grupo: string | null }[];
  /** Objetos recebidos em que nada foi reconhecido. */
  naoLidos: number;
  /** Total de filiais encontradas (não de grupos). */
  recebidos: number;
}

function lerFilial(b: unknown, grupo: string | null, acc: LeituraFiliais): void {
  if (!b || typeof b !== "object") { acc.naoLidos++; return; }
  const obj = b as Record<string, unknown>;
  const idBruto = pegar(obj, CHAVES_ID);
  const nomeBruto = pegar(obj, CHAVES_NOME);
  const id = idBruto === undefined ? null : (Number(idBruto) || null);
  const nome = nomeBruto === undefined ? null : String(nomeBruto);
  if (id === null && nome === null) { acc.naoLidos++; return; }
  acc.filiais.push({ id, nome: nome ?? "sem nome", grupo });
}

function chaveDe(obj: Record<string, unknown>, chave: string): unknown {
  for (const k of Object.keys(obj)) if (k.toLowerCase() === chave) return obj[k];
  return undefined;
}

/** Lista de filiais a partir do corpo de group-branches, tolerante ao formato. */
export function filiaisDoCorpo(body: unknown): LeituraFiliais {
  const arr: unknown[] = Array.isArray(body)
    ? body
    : ((body as any)?.data ?? (body as any)?.branches ?? (body as any)?.items ?? []);
  const acc: LeituraFiliais = { filiais: [], naoLidos: 0, recebidos: 0 };
  if (!Array.isArray(arr)) return acc;
  for (const item of arr) {
    if (!item || typeof item !== "object") { acc.naoLidos++; continue; }
    const obj = item as Record<string, unknown>;
    const branches = chaveDe(obj, "branches");
    if (Array.isArray(branches)) {
      // Formato de grupos: { groupId, groupName, branches: [...] } — desce um nível.
      const nomeGrupo = pegar(obj, ["groupname", "name", "nome", "description"]);
      const grupo = nomeGrupo === undefined ? null : String(nomeGrupo);
      for (const b of branches) lerFilial(b, grupo, acc);
    } else {
      // Formato raso: o próprio objeto é a filial.
      lerFilial(item, null, acc);
    }
  }
  acc.recebidos = acc.filiais.length + acc.naoLidos;
  return acc;
}
