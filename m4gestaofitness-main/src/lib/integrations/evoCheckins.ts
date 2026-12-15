/* ------------------------------------------------------------------ *
 * Varredura paginada de /api/v1/management/aggregators/checkins/search *
 * (check-ins de agregador: Wellhub e TotalPass no mesmo endpoint).     *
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

export const CHECKIN_PATH = "/api/v1/management/aggregators/checkins/search";

export interface EvoCheckinScan {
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

export interface EvoCheckinScanDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<unknown>;
  intervalMs?: number;
  agora?: () => number;
}

/**
 * Chave de deduplicação do check-in.
 * id_member · id_prospect · checkin_branch_id · checkin_date · checkin_time · aggregator
 * com nulo virando string vazia, separados por um caractere que não aparece
 * nos valores. O md5 é feito com o `crypto` do runtime.
 */
export function textoDedupe(it: any): string {
  const v = (x: any) => (x === null || x === undefined ? "" : String(x));
  return [
    v(it?.idMember),
    v(it?.idProspect),
    v(it?.checkinBranchId),
    v(it?.checkinDate),
    v(it?.checkinTime),
    v(it?.aggregator),
  ].join("\u0001");
}

/**
 * A lista deste endpoint vem em `body.list` — NÃO em `data` nem em `items`.
 * Se `list` não existir, devolvemos `null` para o chamador poder reclamar com
 * o corpo cru em vez de gravar zero linha em silêncio.
 */
export function lerLista(body: any): any[] | null {
  if (Array.isArray(body?.list)) return body.list;
  return null;
}

/**
 * Varredura serial e throttled dos check-ins de agregador.
 * Uma requisição por vez, espaçadas em ~1,7s. Nunca descarta o que já veio.
 *
 * Grafia do Swagger: `DtStart` / `DtEnd` para a janela, `Take` / `Skip` para
 * a paginação. Avança pelo que realmente veio (`page.length`), nunca pelo
 * `Take` pedido, e só considera a lista terminada quando a página vem vazia.
 *
 * Não mandamos nenhum filtro de filial: ainda não sabemos se a chave de uma
 * unidade enxerga só ela. Medir primeiro, filtrar depois.
 */
export async function scanCheckins(opts: {
  headers: Record<string, string>;
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD */
  end: string;
  startSkip?: number;
  budgetMs?: number;
  deps?: EvoCheckinScanDeps;
}): Promise<EvoCheckinScan> {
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

  const parcial = (error?: string): EvoCheckinScan => ({
    items, totalApi, pagesFetched, partial: true, nextSkip: skip, take, requests, paginaMaxObservada,
    ...(error ? { error } : {}),
  });

  while (true) {
    if (agora() - t0 > budget) return parcial();

    const desde = agora() - ultimoRequestEm;
    if (ultimoRequestEm > 0 && desde < intervalo) await esperarFn(intervalo - desde);

    const url = `${EVO_BASE}${CHECKIN_PATH}?DtStart=${start}&DtEnd=${end}&Take=${take}&Skip=${skip}`;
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

    const page = lerLista(r.body);
    if (page === null) {
      // Não inventar fallback e não devolver zero: mostrar o corpo cru.
      return parcial(
        `Resposta sem o campo "list" — corpo cru: ${JSON.stringify(r.body).slice(0, 600)}`,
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
