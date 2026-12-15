/* ------------------------------------------------------------------ *
 * Varredura paginada de /api/v1/receivables do EVO.                    *
 * Fica fora de evo.functions.ts para poder ser testada com fetch mock. *
 * ------------------------------------------------------------------ */

export const EVO_BASE = "https://evo-integracao-api.w12app.com.br";

/** Rate limit do EVO: 40 req/min por credencial — trabalhamos a 35. */
const RATE_TARGET_RPM = 35;
export const RATE_INTERVAL_MS = Math.ceil(60_000 / RATE_TARGET_RPM); // ~1715ms
/** Orçamento por chamada — acima disso devolvemos `partial` com o ponto de parada. */
export const BUDGET_MS = 100_000;
export const MAX_ITEMS = 20_000;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface EvoFetchResult {
  status: number;
  body: any;
  /** quantas vezes esperamos por 429 nesta requisição */
  retries: number;
}

/** GET com espaçamento já aplicado pelo chamador + retry/backoff em 429. */
export async function evoGet(
  url: string,
  headers: Record<string, string>,
  deps?: { fetchImpl?: typeof fetch; sleepImpl?: (ms: number) => Promise<unknown> },
): Promise<EvoFetchResult> {
  const doFetch = deps?.fetchImpl ?? fetch;
  const esperarFn = deps?.sleepImpl ?? sleep;
  let retries = 0;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const res = await doFetch(url, { method: "GET", headers });
    if (res.status !== 429) {
      const ok = res.status >= 200 && res.status < 300;
      return { status: res.status, body: ok ? await res.json() : await res.text(), retries };
    }
    if (tentativa === 3) return { status: 429, body: await res.text(), retries };
    const ra = Number(res.headers.get("retry-after"));
    const esperar = isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 120_000) : 60_000;
    retries += 1;
    await esperarFn(esperar);
  }
  return { status: 429, body: "rate limit", retries };
}

export interface EvoScan {
  items: any[];
  pagesFetched: number;
  /** true quando parou por orçamento/limite e ainda há páginas */
  partial: boolean;
  /** skip onde retomar quando `partial` — null quando terminou */
  nextSkip: number | null;
  take: number;
  requests: number;
  /** maior página observada — teto real que o servidor aplica */
  paginaMaxObservada: number;
  error?: string;
}

export interface EvoScanDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<unknown>;
  intervalMs?: number;
  agora?: () => number;
}

/**
 * Varredura serial e throttled de /api/v1/receivables.
 * Uma requisição por vez, espaçadas em ~1,7s. Nunca descarta o que já veio.
 *
 * Paginação: avança por `page.length` (o que realmente veio) e só considera
 * a lista terminada quando a página volta VAZIA. O servidor pode limitar a
 * página abaixo do `take` pedido — isso não é fim de lista.
 */
export async function scanReceivables(opts: {
  headers: Record<string, string>;
  /** `competenceDate` desde 15/09/2026 (regime A): é a competência de verdade; `receivingDate` é previsão de liquidação */
  campo: "receivingDate" | "registrationDate" | "competenceDate";
  start: string;
  end: string;
  startSkip?: number;
  budgetMs?: number;
  deps?: EvoScanDeps;
}): Promise<EvoScan> {
  const { headers, campo, start, end } = opts;
  const deps = opts.deps ?? {};
  const esperarFn = deps.sleepImpl ?? sleep;
  const intervalo = deps.intervalMs ?? RATE_INTERVAL_MS;
  const agora = deps.agora ?? Date.now;
  const budget = opts.budgetMs ?? BUDGET_MS;
  const t0 = agora();
  const items: any[] = [];
  let take = 200; // menos requisições; cai para 50 se a API recusar
  let skip = opts.startSkip ?? 0;
  let pagesFetched = 0;
  let requests = 0;
  let paginaMaxObservada = 0;
  let ultimoRequestEm = 0;

  const parcial = (error?: string): EvoScan => ({
    items, pagesFetched, partial: true, nextSkip: skip, take, requests, paginaMaxObservada,
    ...(error ? { error } : {}),
  });

  while (true) {
    if (agora() - t0 > budget) return parcial();

    // espaçamento fixo entre requisições
    const desde = agora() - ultimoRequestEm;
    if (ultimoRequestEm > 0 && desde < intervalo) await esperarFn(intervalo - desde);

    const url = `${EVO_BASE}/api/v1/receivables?${campo}Start=${start}&${campo}End=${end}&take=${take}&skip=${skip}`;
    ultimoRequestEm = agora();
    requests += 1;
    let r: EvoFetchResult;
    try {
      r = await evoGet(url, headers, { fetchImpl: deps.fetchImpl, sleepImpl: deps.sleepImpl });
    } catch (e: any) {
      return parcial(`Falha de rede: ${e?.message ?? String(e)}`);
    }

    if (!(r.status >= 200 && r.status < 300)) {
      // take alto recusado -> tenta de novo com 50, sem perder a posição
      if (take > 50 && (r.status === 400 || r.status === 422)) {
        take = 50;
        continue;
      }
      return parcial(`HTTP ${r.status}: ${String(r.body).slice(0, 400)}`);
    }

    const page: any[] = Array.isArray(r.body) ? r.body : (r.body?.data ?? r.body?.items ?? []);
    items.push(...page);
    pagesFetched += 1;
    if (page.length > paginaMaxObservada) paginaMaxObservada = page.length;

    // fim real da lista: só quando não veio mais nada
    if (page.length === 0) {
      return { items, pagesFetched, partial: false, nextSkip: null, take, requests, paginaMaxObservada };
    }
    // avança pelo que realmente veio — o servidor pode limitar a página
    skip += page.length;
    if (items.length >= MAX_ITEMS) return parcial();
  }
}
