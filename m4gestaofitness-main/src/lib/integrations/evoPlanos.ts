/* ------------------------------------------------------------------ *
 * Varredura paginada de /api/v3/membership — a tabela de planos.       *
 *                                                                      *
 * Fica fora de evo.functions.ts para poder ser testada com fetch mock, *
 * e fora de evoScan.ts porque `evoScan.ts` alimenta a importação de    *
 * recebíveis que está em produção — este arquivo só IMPORTA de lá.     *
 * ------------------------------------------------------------------ */

import {
  EVO_BASE,
  RATE_INTERVAL_MS,
  BUDGET_MS,
  MAX_ITEMS,
  sleep,
  evoGet,
  type EvoFetchResult,
} from "./evoScan";

export const MEMBERSHIP_PATH = "/api/v3/membership";

export interface EvoPlanoScan {
  items: any[];
  /** `total` que a própria API declara (primeira página). null quando não veio. */
  totalApi: number | null;
  pagesFetched: number;
  partial: boolean;
  nextSkip: number | null;
  take: number;
  requests: number;
  paginaMaxObservada: number;
  error?: string;
}

export interface EvoPlanoScanDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<unknown>;
  intervalMs?: number;
  agora?: () => number;
}

/**
 * O envelope deste endpoint não é conhecido com certeza: no check-in a lista
 * vinha em `list`. Aceitamos os quatro formatos já vistos no EVO e, quando
 * nenhum casa, devolvemos `null` para o chamador reclamar com o corpo cru em
 * vez de gravar zero linha em silêncio.
 */
export function lerListaPlanos(body: any): any[] | null {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.list)) return body.list;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  return null;
}

/**
 * Texto do `hash_versao`: só os campos que mudam o preço.
 * Nulo vira string vazia, separados por um caractere que não aparece nos
 * valores. O md5 é feito com o `crypto` do runtime, no chamador.
 */
export function textoVersaoPlano(p: {
  id_membership: number;
  valor: number | null;
  valor_periodo_promocional: number | null;
  meses_periodo_promocional: number | null;
  dias_periodo_promocional: number | null;
  parcelas_periodo_promocional: number | null;
  duracao: number | null;
  duracao_tipo: string | null;
  inativo: boolean | null;
}): string {
  const v = (x: any) => (x === null || x === undefined ? "" : String(x));
  return [
    v(p.id_membership),
    v(p.valor),
    v(p.valor_periodo_promocional),
    v(p.meses_periodo_promocional),
    v(p.dias_periodo_promocional),
    v(p.parcelas_periodo_promocional),
    v(p.duracao),
    v(p.duracao_tipo),
    v(p.inativo),
  ].join("\u0001");
}

/**
 * Varredura serial e throttled de /api/v3/membership.
 * Uma requisição por vez, espaçadas em ~1,7s. Nunca descarta o que já veio.
 *
 * NÃO existe janela de data: é catálogo. E NÃO mandamos `active`/`inactive`:
 * plano aposentado tem de vir junto, porque uma venda antiga pode apontar
 * para ele. O estado fica na coluna `inativo`; o filtro é de quem consulta.
 *
 * Avança pelo que realmente veio (`page.length`), nunca pelo `take` pedido,
 * e só considera a lista terminada quando a página vem vazia.
 */
export async function scanPlanos(opts: {
  headers: Record<string, string>;
  startSkip?: number;
  budgetMs?: number;
  deps?: EvoPlanoScanDeps;
}): Promise<EvoPlanoScan> {
  const { headers } = opts;
  const deps = opts.deps ?? {};
  const esperarFn = deps.sleepImpl ?? sleep;
  const intervalo = deps.intervalMs ?? RATE_INTERVAL_MS;
  const agora = deps.agora ?? Date.now;
  const budget = opts.budgetMs ?? BUDGET_MS;
  const t0 = agora();
  const items: any[] = [];
  let take = 200; // cai para 50 se a API recusar
  let skip = opts.startSkip ?? 0;
  let pagesFetched = 0;
  let requests = 0;
  let paginaMaxObservada = 0;
  let totalApi: number | null = null;
  let ultimoRequestEm = 0;

  const parcial = (error?: string): EvoPlanoScan => ({
    items, totalApi, pagesFetched, partial: true, nextSkip: skip, take, requests, paginaMaxObservada,
    ...(error ? { error } : {}),
  });

  while (true) {
    if (agora() - t0 > budget) return parcial();

    const desde = agora() - ultimoRequestEm;
    if (ultimoRequestEm > 0 && desde < intervalo) await esperarFn(intervalo - desde);

    const url = `${EVO_BASE}${MEMBERSHIP_PATH}?take=${take}&skip=${skip}`;
    ultimoRequestEm = agora();
    requests += 1;
    let r: EvoFetchResult;
    try {
      r = await evoGet(url, headers, { fetchImpl: deps.fetchImpl, sleepImpl: deps.sleepImpl });
    } catch (e: any) {
      return parcial(`Falha de rede: ${e?.message ?? String(e)}`);
    }

    if (!(r.status >= 200 && r.status < 300)) {
      if (take > 50 && (r.status === 400 || r.status === 422)) {
        take = 50;
        continue;
      }
      return parcial(`HTTP ${r.status}: ${String(r.body).slice(0, 400)}`);
    }

    const page = lerListaPlanos(r.body);
    if (page === null) {
      return parcial(
        `Resposta em formato desconhecido — corpo cru: ${JSON.stringify(r.body).slice(0, 600)}`,
      );
    }

    if (totalApi === null && typeof r.body?.total === "number") totalApi = r.body.total;

    items.push(...page);
    pagesFetched += 1;
    if (page.length > paginaMaxObservada) paginaMaxObservada = page.length;

    if (page.length === 0) {
      return { items, totalApi, pagesFetched, partial: false, nextSkip: null, take, requests, paginaMaxObservada };
    }
    skip += page.length;
    if (items.length >= MAX_ITEMS) return parcial();
  }
}
