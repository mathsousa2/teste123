/* ------------------------------------------------------------------ *
 * Varredura paginada de /api/v2/sales — a venda com os itens.          *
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

export const SALES_PATH = "/api/v2/sales";

export interface EvoVendaScan {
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

export interface EvoVendaScanDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<unknown>;
  intervalMs?: number;
  agora?: () => number;
}

/**
 * O envelope deste endpoint NÃO é conhecido: no endpoint de check-in a lista
 * vinha em `list`, e um leitor que só entendesse array cru teria lido zero e
 * chamado isso de "acabou". Aceitamos os quatro formatos que já vimos no EVO
 * e, quando nenhum casa, devolvemos `null` para o chamador reclamar com o
 * corpo cru em vez de gravar zero linha em silêncio.
 */
export function lerListaVendas(body: any): any[] | null {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.list)) return body.list;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  return null;
}

/**
 * Varredura serial e throttled de /api/v2/sales.
 * Uma requisição por vez, espaçadas em ~1,7s. Nunca descarta o que já veio.
 *
 * Grafia deste endpoint, conferida no swagger da fonte: `dateSaleStart` /
 * `dateSaleEnd` (as palavras invertidas em relação ao que parece natural),
 * `take` / `skip` MINÚSCULOS. Nome que não existe é ignorado em silêncio e a
 * API devolve o padrão dela — foi assim que julho virou o dia de hoje.
 * `showReceivables=true` é obrigatório: sem ele o array `receivables` não vem
 * e não existe auditoria de venda x recebível. O endpoint de check-in usa
 * `Take` maiúsculo: são endpoints diferentes, não uniformize.
 *
 * Avança pelo que realmente veio (`page.length`), nunca pelo `take` pedido,
 * e só considera a lista terminada quando a página vem vazia.
 */
export async function scanVendas(opts: {
  headers: Record<string, string>;
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD */
  end: string;
  startSkip?: number;
  budgetMs?: number;
  deps?: EvoVendaScanDeps;
}): Promise<EvoVendaScan> {
  const { headers, start, end } = opts;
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

  const parcial = (error?: string): EvoVendaScan => ({
    items, totalApi, pagesFetched, partial: true, nextSkip: skip, take, requests, paginaMaxObservada,
    ...(error ? { error } : {}),
  });

  while (true) {
    if (agora() - t0 > budget) return parcial();

    const desde = agora() - ultimoRequestEm;
    if (ultimoRequestEm > 0 && desde < intervalo) await esperarFn(intervalo - desde);

    const url = `${EVO_BASE}${SALES_PATH}?dateSaleStart=${start}&dateSaleEnd=${end}&showReceivables=true&take=${take}&skip=${skip}`;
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

    const page = lerListaVendas(r.body);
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
