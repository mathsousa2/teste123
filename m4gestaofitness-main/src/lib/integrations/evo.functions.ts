// A Secret Key do EVO vive no Vault (lida via RPC `evo_secret_key`, gravada via
// `evo_save_credential`). A coluna `evo_credentials.secret_key` foi REMOVIDA do
// banco em 21/08/2026 — toda leitura passa pela RPC e toda escrita por
// `evo_save_credential`. Não referencie essa coluna em select/insert/upsert.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { destinoDaForma, rotuloDestino, rotuloForma } from "./evoFormas";
import { agregarDump, janelaCompetencia, paraTimestampSp } from "./evoCompetencia";
import {
  EVO_BASE,
  RATE_INTERVAL_MS,
  sleep,
  evoGet,
  scanReceivables,
  type EvoFetchResult,
  type EvoScan,
} from "./evoScan";

export type { EvoScan, EvoFetchResult };


function janelaMes(year: number, month0: number) {
  const start = `${year}-${String(month0 + 1).padStart(2, "0")}-01`;
  const end = lastDayOfMonth(year, month0);
  const iniIso = new Date(Date.UTC(year, month0, 1)).toISOString();
  const fimIso = new Date(Date.UTC(year, month0 + 1, 1)).toISOString();
  return { start, end, iniIso, fimIso };
}


/**
 * Lê uma consulta do PostgREST em blocos de 1.000 linhas via `.range()`,
 * repetindo enquanto o bloco vier cheio, até acabar.
 *
 * O PostgREST corta QUALQUER resposta em 1.000 linhas sem erro nem aviso:
 * uma leitura sem paginação devolve só as primeiras mil e a soma sai menor
 * em silêncio (julho/2026 da RDP: 1.732 linhas no dump, 1.000 lidas,
 * R$ 96.795,86 a menos indo para o DRE). Toda leitura deste arquivo que
 * alimenta soma, contagem ou lista de unidades passa por aqui — não
 * reintroduza `.select()` solto em consulta sem teto.
 *
 * `construir` é chamada uma vez por bloco e precisa devolver a consulta já
 * com ordenação estável (ex.: `.order("id")`), filtros e colunas.
 */
export async function lerTudoEvo<T>(construir: () => any): Promise<T[]> {
  const out: T[] = [];
  const PAGINA = 1000;
  let de = 0;
  for (;;) {
    const { data, error } = await construir().range(de, de + PAGINA - 1);
    if (error) throw new Error(error.message);
    const linhas = (data ?? []) as T[];
    out.push(...linhas);
    if (linhas.length < PAGINA) break;
    de += PAGINA;
  }
  return out;
}


/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

/**
 * Quem administra o cliente DONO da unidade (código legado do Contas = `m4_unidades.legal_unit_id`).
 * Credencial, dump e DRE do EVO são da unidade; erro da consulta de permissão nunca vale como permissão.
 */
async function assertAdminDaUnidade(supabase: any, userId: string, unitId: string) {
  await (await acesso()).exigirAdminDoCodigoUnidade(supabase, userId, unitId);
}

export interface EvoStatusRow {
  unit_id: string;
  unit_name: string;
  dns: string | null;
  has_key: boolean;
  evo_branch_id: number | null;
}

export const getEvoStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EvoStatusRow[]> => {
    const a = await acesso();
    // Só as unidades dos clientes que a pessoa administra.
    const { codigos } = await a.unidadesDosClientes(await a.exigirAlgumCliente(context.supabase));
    const permitidas = codigos.length ? codigos : [a.NENHUM_CODIGO];
    const { data: units, error: uErr } = await context.supabase
      .from("units")
      .select("id, name, sort_order")
      .in("id", permitidas)
      .order("sort_order");
    if (uErr) throw new Error(uErr.message);
    const { data: creds, error: cErr } = await context.supabase
      .from("evo_credentials")
      .select("unit_id, dns, secret_id, evo_branch_id")
      .in("unit_id", permitidas);
    if (cErr) throw new Error(cErr.message);
    const byId = new Map<string, any>();
    (creds ?? []).forEach((c: any) => byId.set(c.unit_id, c));
    return (units ?? []).map((u: any) => {
      const c = byId.get(u.id);
      return {
        unit_id: u.id,
        unit_name: u.name,
        dns: c?.dns ?? null,
        has_key: !!c?.secret_id,
        evo_branch_id: c?.evo_branch_id ?? null,
      };
    });
  });

export const saveEvoCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      dns: z.string().min(1),
      secretKey: z.string().optional(),
      evoBranchId: z.number().int().optional().nullable(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    // A função no banco guarda a chave no Vault (cria/atualiza quando vem
    // preenchida, mantém a atual quando vem vazia) e faz o upsert do resto.
    const { error } = await context.supabase.rpc("evo_save_credential", {
      _unit_id: data.unitId,
      _dns: data.dns.trim(),
      _secret: data.secretKey?.trim() || undefined,
      _branch_id: data.evoBranchId ?? undefined,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface EvoTestResult {
  path: string;
  status: number;
  ok: boolean;
}
export interface EvoReceivablesProbe {
  label: string;
  url: string;
  status: number;
  body: string;
}
export interface EvoTestResponse {
  results: EvoTestResult[];
  firstErrorBody: string | null;
  receivablesProbes: EvoReceivablesProbe[];
}

export const evoTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().min(1), full: z.boolean().optional() }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoTestResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      throw new Error("Credenciais não configuradas para esta unidade.");
    }
    const basic = Buffer.from(`${cred.dns}:${secretKey}`).toString("base64");
    const headers = {
      Authorization: `Basic ${basic}`,
      Accept: "application/json",
    };

    // Teste rápido: 2 requisições (valida credencial + endpoint da importação).
    // O diagnóstico completo (13 requisições) só roda quando pedido explicitamente.
    const paths = data.full
      ? [
          "/api/v1/configuration",
          "/api/v1/members?take=1",
          "/api/v1/receivables?take=1",
          "/api/v1/sales?take=1",
          "/api/v1/prospects?take=1",
          "/api/v1/entries?take=1",
          "/api/v1/employees?take=1",
          "/api/v1/activities?take=1",
          "/api/v1/invoices?take=1",
          "/api/v1/bank-accounts",
          "/api/v1/payables?take=1",
          "/api/v1/membership?take=1",
          "/api/v2/accessControl/turnstiles",
        ]
      : ["/api/v1/configuration", "/api/v1/receivables?take=1"];

    const results: EvoTestResult[] = [];
    let firstErrorBody: string | null = null;

    let primeira = true;
    for (const p of paths) {
      if (!primeira) await sleep(RATE_INTERVAL_MS);
      primeira = false;
      let status = 0;
      let bodyText = "";
      try {
        const res = await fetch(`${EVO_BASE}${p}`, { method: "GET", headers });
        status = res.status;
        if (firstErrorBody === null && !(status >= 200 && status < 300)) {
          bodyText = await res.text();
        }
      } catch (e: any) {
        status = 0;
        if (firstErrorBody === null) {
          bodyText = `Falha de rede: ${e?.message ?? String(e)}`;
        }
      }
      const ok = status >= 200 && status < 300;
      results.push({ path: p, status, ok });
      if (firstErrorBody === null && !ok) {
        firstErrorBody = (bodyText || "(corpo vazio)").slice(0, 800);
      }
    }

    const probeDefs: { label: string; url: string }[] = !data.full ? [] : [
      { label: "registrationDate", url: "/api/v1/receivables?registrationDateStart=2026-06-01&registrationDateEnd=2026-06-30&take=5&skip=0" },
      { label: "receivingDate", url: "/api/v1/receivables?receivingDateStart=2026-06-01&receivingDateEnd=2026-06-30&take=5&skip=0" },
      { label: "dueDate", url: "/api/v1/receivables?dueDateStart=2026-06-01&dueDateEnd=2026-06-30&take=5&skip=0" },
    ];
    const receivablesProbes: EvoReceivablesProbe[] = [];
    for (const pd of probeDefs) {
      await sleep(RATE_INTERVAL_MS);
      let status = 0;
      let body = "";
      try {
        const res = await fetch(`${EVO_BASE}${pd.url}`, { method: "GET", headers });
        status = res.status;
        body = await res.text();
      } catch (e: any) {
        status = 0;
        body = `Falha de rede: ${e?.message ?? String(e)}`;
      }
      receivablesProbes.push({ label: pd.label, url: pd.url, status, body: body.slice(0, 1500) });
    }

    return { results, firstErrorBody, receivablesProbes };
  });

// ============ Sonda do catálogo completo (só leitura, todos GET) ============

export interface EvoSondaItem {
  grupo: string;
  path: string;
  url: string;
  rotulo: string;
  status: number;
  ok: boolean;
}
export interface EvoSondaResponse {
  unitId: string;
  items: EvoSondaItem[];
  total: number;
  /** índice para retomar quando parcial; null quando terminou */
  nextIndex: number | null;
  partial: boolean;
  filiais: { id: number | null; nome: string; grupo: string | null }[] | null;
  /** Quantos objetos vieram em group-branches sem id nem nome reconhecidos. */
  filiaisNaoLidos: number | null;
  /** Quantos objetos group-branches devolveu. */
  filiaisRecebidos: number | null;
  /** Amostra crua do corpo de group-branches — só quando group-branches responde 2xx. */
  filiaisBruto: string | null;
  medidoEm: string;
}

/** Quantos caminhos por chamada — mantém a resposta rápida e dá progresso. */
const SONDA_LOTE = 6;

export const evoSondarCatalogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().min(1), startIndex: z.number().int().min(0).optional() }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoSondaResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const { EVO_CATALOGO, EVO_GROUP_BRANCHES, urlDoCaminho, filiaisDoCorpo } = await import("./evoCatalogo");

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      throw new Error("Credenciais não configuradas para esta unidade.");
    }
    const basic = Buffer.from(`${cred.dns}:${secretKey}`).toString("base64");
    const headers = { Authorization: `Basic ${basic}`, Accept: "application/json" };

    const t0 = Date.now();
    const inicio = data.startIndex ?? 0;
    const items: EvoSondaItem[] = [];
    let filiais: { id: number | null; nome: string; grupo: string | null }[] | null = null;
    let filiaisNaoLidos: number | null = null;
    let filiaisRecebidos: number | null = null;
    let filiaisBruto: string | null = null;
    let i = inicio;

    for (; i < EVO_CATALOGO.length && items.length < SONDA_LOTE; i++) {
      if (Date.now() - t0 > 100_000) break;
      // espaçamento fixo: no máximo ~35 requisições por minuto
      if (!(i === 0 && items.length === 0)) await sleep(RATE_INTERVAL_MS);
      const c = EVO_CATALOGO[i];
      const url = urlDoCaminho(c);
      let status = 0;
      let corpo: unknown = null;
      try {
        const res = await fetch(`${EVO_BASE}${url}`, { method: "GET", headers });
        status = res.status;
        if (c.path === EVO_GROUP_BRANCHES && res.status >= 200 && res.status < 300) {
          const txt = await res.text();
          filiaisBruto = txt.length > 8000 ? `${txt.slice(0, 8000)}\n… (cortado)` : txt;
          try { corpo = JSON.parse(txt); } catch { corpo = null; }
        }
      } catch {
        status = 0;
      }
      if (corpo !== null) {
        const leitura = filiaisDoCorpo(corpo);
        filiais = leitura.filiais;
        filiaisNaoLidos = leitura.naoLidos;
        filiaisRecebidos = leitura.recebidos;
      }
      items.push({
        grupo: c.grupo,
        path: c.path,
        url,
        rotulo: c.rotulo,
        status,
        ok: status >= 200 && status < 300,
      });
    }

    const terminou = i >= EVO_CATALOGO.length;
    return {
      unitId: data.unitId,
      items,
      total: EVO_CATALOGO.length,
      nextIndex: terminou ? null : i,
      partial: !terminou,
      filiais,
      filiaisNaoLidos,
      filiaisRecebidos,
      filiaisBruto,
      medidoEm: new Date().toISOString(),
    };
  });



// ============ Amostra de um caminho do catálogo (só leitura, só GET) ============

export interface EvoAmostraResponse {
  status: number;
  url: string;
  corpo: string;
}

/**
 * Lê UMA vez um caminho do EVO e devolve o corpo cru (até 8.000 caracteres).
 * Só GET. O `path` precisa estar em EVO_CATALOGO — nunca é um proxy aberto.
 */
export const evoAmostraCaminho = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().min(1), path: z.string().min(1) }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoAmostraResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const { EVO_CATALOGO, urlDaAmostra } = await import("./evoCatalogo");

    const caminho = EVO_CATALOGO.find((c) => c.path === data.path);
    if (!caminho) throw new Error("Caminho fora do catálogo do EVO — recusado.");

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      throw new Error("Credenciais não configuradas para esta unidade.");
    }
    const basic = Buffer.from(`${cred.dns}:${secretKey}`).toString("base64");
    const url = urlDaAmostra(caminho);

    let status = 0;
    let texto = "";
    try {
      const res = await fetch(`${EVO_BASE}${url}`, {
        method: "GET",
        headers: { Authorization: `Basic ${basic}`, Accept: "application/json" },
      });
      status = res.status;
      texto = await res.text();
    } catch (e: any) {
      status = 0;
      texto = `Falha de rede: ${e?.message ?? "desconhecida"}`;
    }
    const corpo = texto.length > 8000 ? `${texto.slice(0, 8000)}\n… (cortado)` : texto;
    return { status, url, corpo };
  });


// ============ Prévia de faturamento (Etapa 2A) ============

const DEFAULT_BRANCH_MAP: Record<string, number> = {
  rdp: 54,
  ari: 14,
  tai: 13,
  "rio-das-pedras": 54,
  aricanduva: 14,
  taipas: 13,
};

export interface EvoPreviewGroup {
  paymentType: string;
  count: number;
  gross: number;
  /** O nome da forma em PT-BR — «Deposit» vira «PIX». Sem tradução, o nome cru. */
  rotuloForma: string;
  /** Rótulo em PT-BR do destino — inclui «fora do faturamento» e a desconhecida. */
  suggestedLine: string;
  /** Discriminante para a tela decidir cor e aviso sem reinterpretar o rótulo. */
  destino: "linha" | "fora" | "desconhecida";
  /** Só quando `destino === "fora"`: o motivo, para a tela poder dizê-lo. */
  motivoFora?: string;
}
export interface EvoPreviewResponse {
  unitId: string;
  year: number;
  month: number;
  branchId: number | null;
  /** linhas do mês que entraram nos totais (cancelados fora) */
  count: number;
  groups: EvoPreviewGroup[];
  /** receita BRUTA por linha, por competência: recebidos e em aberto, cancelados fora */
  lineTotals: { vendas: number; gympass: number; totalpass: number };
  /** venda do mês que ainda não caiu — a dedução «Inadimplência do mês» */
  inadimplencia: number;
  /** cancelados do mês (fora de tudo; a tela mostra) */
  cancelados: { count: number; gross: number; pago: number };
  /** a corrida de importação deste mês chegou ao fim? `null` = mês sem dump por competência (dump antigo ou nenhum) */
  completo: boolean | null;
  /**
   * O que NÃO entrou no faturamento, e por quê. Nunca é silêncio: se algo saiu
   * da conta, a tela tem de poder dizer o que foi e por que saiu.
   */
  foraDoFaturamento: { paymentType: string; count: number; gross: number; porque: string }[];
  /**
   * 🔴 Formas que o EVO mandou e ninguém ensinou. NÃO foram lançadas em lugar
   * nenhum. Enquanto esta lista não estiver vazia, o mês está incompleto —
   * antes de 09/09/2026 elas viravam «vendas» em silêncio.
   */
  desconhecidas: { paymentType: string; count: number; gross: number }[];
  totalFees: number;
  pagesFetched: number;
  partial: boolean;
  /** true quando a prévia veio do dump já salvo, sem bater na API. */
  fromCache: boolean;
  error?: string;
}


// A triagem mora em `evoFormas.ts`, como LISTA declarada e não como `if` com
// `return "vendas"` de fim. O porquê está lá, com a medição que o obrigou.

const MESES_PT = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
] as const;

function lastDayOfMonth(year: number, month0: number): string {
  const d = new Date(Date.UTC(year, month0 + 1, 0));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Contagem de itens por filial (idBranchMember), maior primeiro, no máximo 10. */
export interface EvoFilialContagem {
  id: number | null;
  n: number;
}
function contarFiliais(items: any[]): EvoFilialContagem[] {
  const m = new Map<number | null, number>();
  for (const it of items) {
    const id = (it?.idBranchMember ?? null) as number | null;
    m.set(id, (m.get(id) ?? 0) + 1);
  }
  return Array.from(m.entries())
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}

/**
 * Varre os recebíveis do mês pela COMPETÊNCIA (`competenceDate` — regime A,
 * decidido em 15/09/2026) e grava o dump completo — todas as formas e TODOS os
 * status, cancelados inclusive — em `evo_deposit_dump`, substituindo APENAS o
 * mês de competência importado. É a varredura única compartilhada por prévia e
 * importação.
 *
 * ⚠️ Até 15/09 varria por `receivingDate` e guardava só `received`. Medido:
 * `receivingDate` é previsão de liquidação (há «received» com data futura), e
 * o que a venda do mês rendeu só se sabe pela competência — o não recebido é
 * inadimplência (dedução), não «fora do faturamento». Os dumps antigos
 * continuam na tabela (chave `unit_id, id_receivable`); cada mês re-importado
 * corrige a si mesmo, e `evo_dump_runs` diz quais meses valem.
 *
 * ⚠️ Completude: a varredura pode parar por orçamento (`partial` + `nextSkip`);
 * a linha em `evo_dump_runs` fica `complete = false` até a continuação chegar
 * ao fim — a prévia e o DRE recusam mês parcial (§3: em branco não é zero).
 *
 * ⚠️ `dumped_at` vai NAS ROWS (`agora`, um ISO por CHAMADA — uma corrida que
 * continua por `nextSkip` grava dois ou três carimbos; a corrida inteira se lê
 * em `evo_dump_runs`, não aqui). O `default now()`
 * só vale no INSERT: no conflito (`unit_id,id_receivable`) o upsert reescreve
 * as colunas que a row traz e deixa as outras — e a linha antiga ficava com o
 * carimbo velho. Medido em 16/09/2026 (registro 2026-09-16_0246): Taipas
 * julho, 4 recebíveis (R$ 426,00, competência 01/07 00:00 SP) do dump de
 * 27/08 continuavam com `dumped_at` de 27/08 depois da corrida de 16/09 —
 * gravados sem o carimbo −03:00, a competência deles ficara fora da janela do
 * `delete`, e o upsert corrigiu a competência mas não a data. 1.804 de 1.808
 * diziam 16/09; `dumped_at` deixara de ser régua de «veio nesta corrida».
 */
async function importarRecebimentos(
  context: any,
  unitId: string,
  year: number,
  month: number,
  startSkip: number,
): Promise<{
  ok: boolean; count: number; deposits: number; partial: boolean; pagesFetched: number;
  requests: number; nextSkip: number | null; paginaMaxObservada?: number; error?: string;
  daApi?: number; descStatus?: number; descCancelado?: number; descFilial?: number;
  filiais?: EvoFilialContagem[]; branchIdUsado?: number | null; branchIdCadastrado?: number | null;
}> {

  const { data: cred, error } = await context.supabase
    .from("evo_credentials")
    .select("dns, evo_branch_id")
    .eq("unit_id", unitId)
    .maybeSingle();
  const vazio = { ok: false, count: 0, deposits: 0, partial: false, pagesFetched: 0, requests: 0, nextSkip: null };
  if (error) return { ...vazio, error: error.message };
  const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
    _unit_id: unitId,
  });
  if (!cred?.dns || !secretKey) {
    return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
  }
  const branchId = cred.evo_branch_id ?? DEFAULT_BRANCH_MAP[unitId] ?? null;
  const headers = {
    Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
    Accept: "application/json",
  };
  const { start, end, iniIso, fimIso } = janelaCompetencia(year, month);
  const CAMPO = "competenceDate" as const;

  // Começo de varredura (não continuação): a corrida do mês nasce incompleta.
  if (startSkip === 0) {
    const { error: runErr } = await context.supabase.from("evo_dump_runs").upsert(
      { unit_id: unitId, year, month, campo: CAMPO, complete: false, next_skip: 0, items: 0, requests: 0,
        started_at: new Date().toISOString(), finished_at: null, updated_by: context.userId ?? null },
      { onConflict: "unit_id,year,month,campo" },
    );
    if (runErr) return { ...vazio, error: `evo_dump_runs: ${runErr.message}` };
  }

  const scan = await scanReceivables({ headers, campo: CAMPO, start, end, startSkip });

  // Guarda-se TUDO da filial: recebido, em aberto e cancelado. Quem decide o que
  // é receita, dedução ou nada é `agregarDump`, na leitura — não o filtro aqui.
  const kept = scan.items.filter((it) => (branchId == null ? true : it?.idBranchMember === branchId));

  // Diagnóstico: cada condição avaliada de forma INDEPENDENTE (não em cascata).
  // Desde 15/09 status e cancelamento NÃO filtram mais (tudo vai para o dump);
  // ficam como medida — a prévia diz quanto é recebido, em aberto e cancelado.
  const diag = {
    daApi: scan.items.length,
    descStatus: scan.items.filter((it) => !(it?.status?.name === "received" || it?.status?.id === 2)).length,
    descCancelado: scan.items.filter((it) => it?.cancellationDate != null).length,
    descFilial: scan.items.filter((it) => branchId != null && it?.idBranchMember !== branchId).length,
    filiais: contarFiliais(scan.items),
    branchIdUsado: branchId as number | null,
    branchIdCadastrado: (cred.evo_branch_id ?? null) as number | null,
  };


  // Substitui SÓ o mês de competência importado — nunca o histórico inteiro da
  // unidade. Em continuação (startSkip > 0) não apaga: o upsert abaixo
  // acrescenta e sobrescreve o que já existe, sem duplicar (índice único por
  // recebível).
  if (startSkip === 0) {
    const { error: delErr } = await context.supabase
      .from("evo_deposit_dump")
      .delete()
      .eq("unit_id", unitId)
      .gte("competence_date", iniIso)
      .lt("competence_date", fimIso);
    if (delErr) {
      return { ...vazio, ...diag, partial: scan.partial, pagesFetched: scan.pagesFetched, requests: scan.requests, error: `delete: ${delErr.message}` };
    }
  }

  // Um carimbo por chamada: as rows desta chamada levam o mesmo instante. A corrida (que pode
  // ser mais de uma chamada, por `nextSkip`) tem a sua régua em `evo_dump_runs.finished_at`.
  const agora = new Date().toISOString();
  const rows = kept.map((it) => ({
    unit_id: unitId,
    id_receivable: it?.idReceivable ?? null,
    id_branch_member: it?.idBranchMember ?? null,
    payer_name: it?.payerName ?? null,
    amount: it?.ammount ?? null,
    amount_paid: it?.ammountPaid ?? null,
    dumped_at: agora,
    // O EVO manda hora local sem fuso; sem o carimbo −03:00 o Postgres leria UTC
    // e as 00:00 cairiam no dia anterior em São Paulo (medido em 15/09).
    registration_date: paraTimestampSp(it?.registrationDate),
    due_date: paraTimestampSp(it?.dueDate),
    receiving_date: paraTimestampSp(it?.receivingDate),
    competence_date: paraTimestampSp(it?.competenceDate),
    description: it?.description ?? null,
    source: it?.source ?? null,
    bank_account: it?.bankAccount?.name ?? null,
    payment_type: it?.paymentType?.name ?? null,
    status: it?.status?.name ?? null,
    // Campos que a importação descartava — agora guardados para conferência.
    bank_account_id: it?.bankAccount?.id ?? null,
    sale_date: paraTimestampSp(it?.saleDate),
    pix_origin: it?.pixOrigin ?? null,
    fees: it?.fees ?? null,
    card_acquirer: it?.cardAcquirer ?? null,
    card_flag: it?.cardFlag ?? null,
    id_sale: it?.idSale ?? null,
    installment_current: it?.currentInstallment ?? null,
    installment_total: it?.totalInstallments ?? null,
    raw: it ?? null,
  }));


  // Upsert em blocos: repetir uma continuação é inofensivo — a linha que já
  // existe é sobrescrita com ela mesma (onConflict = unit_id,id_receivable).
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error: insErr } = await context.supabase
      .from("evo_deposit_dump")
      .upsert(rows.slice(i, i + CHUNK), { onConflict: "unit_id,id_receivable" });
    if (insErr) {
      return { ok: false, count: i, deposits: 0, ...diag, partial: scan.partial, pagesFetched: scan.pagesFetched, requests: scan.requests, nextSkip: scan.nextSkip, error: `insert: ${insErr.message}` };
    }
  }

  // A corrida do mês: completa só quando a varredura chegou ao fim.
  {
    const { data: run } = await context.supabase
      .from("evo_dump_runs")
      .select("items, requests")
      .eq("unit_id", unitId).eq("year", year).eq("month", month).eq("campo", CAMPO)
      .maybeSingle();
    const { error: runErr } = await context.supabase.from("evo_dump_runs").upsert(
      {
        unit_id: unitId, year, month, campo: CAMPO,
        complete: !scan.partial && !scan.error,
        next_skip: scan.partial ? scan.nextSkip : null,
        items: (run?.items ?? 0) + rows.length,
        requests: (run?.requests ?? 0) + scan.requests,
        finished_at: scan.partial ? null : new Date().toISOString(),
        updated_by: context.userId ?? null,
      },
      { onConflict: "unit_id,year,month,campo" },
    );
    if (runErr) return { ...vazio, ...diag, count: rows.length, partial: scan.partial, error: `evo_dump_runs: ${runErr.message}` };
  }

  return {
    ok: !scan.error,
    count: rows.length,
    deposits: rows.filter((r) => r.payment_type === "Deposit").length,
    ...diag,
    partial: scan.partial,
    pagesFetched: scan.pagesFetched,
    requests: scan.requests,
    nextSkip: scan.nextSkip,
    paginaMaxObservada: scan.paginaMaxObservada,
    error: scan.error,
  };

}

export const evoImportPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      somenteDump: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoPreviewResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const empty: EvoPreviewResponse = {
      unitId: data.unitId,
      year: data.year,
      month: data.month,
      branchId: null,
      count: 0,
      groups: [],
      lineTotals: { vendas: 0, gympass: 0, totalpass: 0 },
      inadimplencia: 0,
      cancelados: { count: 0, gross: 0, pago: 0 },
      completo: null,
      foraDoFaturamento: [],
      desconhecidas: [],
      totalFees: 0,
      pagesFetched: 0,
      partial: false,
      fromCache: false,
    };
    const { iniIso, fimIso } = janelaCompetencia(data.year, data.month);

    // Por COMPETÊNCIA (regime A). `cancellation_date` sai do `raw`: o EVO não
    // estorna — cancelar marca a linha e gera um «Balance due» irmão.
    const lerDump = () =>
      lerTudoEvo<{
        payment_type: string | null;
        amount: number | null;
        amount_paid: number | null;
        status: string | null;
        cancellation_date: string | null;
      }>(() =>
        context.supabase
          .from("evo_deposit_dump")
          .select("payment_type, amount, amount_paid, status, cancellation_date:raw->>cancellationDate")
          .eq("unit_id", data.unitId)
          .gte("competence_date", iniIso)
          .lt("competence_date", fimIso)
          .order("id", { ascending: true }),
      );
    const lerCorrida = async (): Promise<boolean | null> => {
      const { data: run } = await context.supabase
        .from("evo_dump_runs")
        .select("complete")
        .eq("unit_id", data.unitId).eq("year", data.year).eq("month", data.month).eq("campo", "competenceDate")
        .maybeSingle();
      return run ? Boolean(run.complete) : null;
    };

    let pagesFetched = 0;
    let partial = false;
    let fromCache = true;
    let aviso: string | undefined;

    let rows = await lerDump();
    if (rows.length === 0 && data.somenteDump) {
      // A tela de integração trava a prévia no dump já salvo: sem dump, não importa.
      return { ...empty, error: "Sem dump deste mês — importe os recebimentos primeiro (passo 3)." };
    }
    if (rows.length === 0) {
      // Sem dump do mês: faz a varredura única (que já grava o dump) e lê dela.
      const imp = await importarRecebimentos(context, data.unitId, data.year, data.month, 0);
      pagesFetched = imp.pagesFetched;
      partial = imp.partial;
      fromCache = false;
      aviso = imp.error;
      if (imp.error && imp.count === 0) return { ...empty, error: imp.error };
      rows = await lerDump();
    }

    // 🔴 Só o que tem destino de LINHA entra no faturamento; o que está fora e
    // o que é desconhecido saem em listas próprias, para a tela mostrar.
    // Cancelado fica fora de tudo; não recebido é inadimplência; a taxa é
    // `bruto − pago` só do recebido que vira faturamento (agregarDump).
    const ag = agregarDump(rows);
    const { byType, lineTotals, totalFees, inadimplencia, cancelados } = ag;
    const completo = await lerCorrida();

    const groups: EvoPreviewGroup[] = Array.from(byType.entries())
      .map(([paymentType, v]) => {
        const d = destinoDaForma(paymentType);
        return {
          paymentType,
          rotuloForma: rotuloForma(paymentType),
          count: v.count,
          gross: v.gross,
          suggestedLine: rotuloDestino(d),
          destino: d.tipo,
          ...(d.tipo === "fora" ? { motivoFora: d.porque } : {}),
        };
      })
      .sort((a, b) => b.gross - a.gross);

    const foraDoFaturamento = groups
      .filter((g) => g.destino === "fora")
      .map((g) => ({
        paymentType: g.rotuloForma,
        count: g.count,
        gross: g.gross,
        porque: g.motivoFora ?? "",
      }));
    const desconhecidas = groups
      .filter((g) => g.destino === "desconhecida")
      .map((g) => ({ paymentType: g.paymentType, count: g.count, gross: g.gross }));

    return {
      unitId: data.unitId,
      year: data.year,
      month: data.month,
      branchId: null,
      count: ag.count,
      groups,
      lineTotals,
      inadimplencia,
      cancelados,
      completo,
      foraDoFaturamento,
      desconhecidas,
      totalFees,
      pagesFetched,
      partial,
      fromCache,
      error: aviso ?? (completo === false ? "Importação deste mês ficou pela metade — continue de onde parou antes de lançar." : undefined),
    };
  });

// ============ Dump de recebíveis "Deposit" ============

export interface EvoDumpDepositsResponse {
  ok: boolean;
  count: number;
  /** quantos dos recebíveis salvos são do tipo "Deposit" */
  deposits: number;
  partial: boolean;
  pagesFetched: number;
  requests: number;
  /** quando `partial`, o skip para continuar de onde parou */
  nextSkip: number | null;
  /** maior página que o servidor devolveu (teto real de paginação) */
  paginaMaxObservada?: number;
  /** Diagnóstico da varredura — medição, não muda o filtro. */
  daApi?: number;
  descStatus?: number;
  descCancelado?: number;
  descFilial?: number;
  filiais?: EvoFilialContagem[];
  branchIdUsado?: number | null;
  branchIdCadastrado?: number | null;
  error?: string;

}

export const evoDumpDeposits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      startSkip: z.number().int().min(0).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoDumpDepositsResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    return importarRecebimentos(context, data.unitId, data.year, data.month, data.startSkip ?? 0);
  });

// ============ Dump de vendas por competência (registrationDate) ============

export interface EvoDumpSalesResponse {
  ok: boolean;
  count: number;
  partial: boolean;
  pagesFetched: number;
  requests: number;
  nextSkip: number | null;
  /** maior página que o servidor devolveu (teto real de paginação) */
  paginaMaxObservada?: number;
  /** Contraprova: filiais encontradas na varredura de vendas (sem filtro de filial). */
  filiais?: EvoFilialContagem[];
  sample?: string;
  error?: string;
}

export const evoDumpSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      startSkip: z.number().int().min(0).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoDumpSalesResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const vazio = { ok: false, count: 0, partial: false, pagesFetched: 0, requests: 0, nextSkip: null };

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) return { ...vazio, error: error.message };
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
    }

    const headers = {
      Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
      Accept: "application/json",
    };
    const { start, end, iniIso, fimIso } = janelaMes(data.year, data.month);
    const startSkip = data.startSkip ?? 0;

    const scan = await scanReceivables({ headers, campo: "registrationDate", start, end, startSkip });
    const items = scan.items;

    const first = items[0];
    const sample = first
      ? JSON.stringify({
          payerType: first?.payerType,
          tpPayer: first?.tpPayer,
          saleDate: first?.saleDate,
          competenceDate: first?.competenceDate,
          registrationDate: first?.registrationDate,
        })
      : undefined;

    const filiais = contarFiliais(items);
    // `dumped_at` nas rows, como em `importarRecebimentos`: no conflito o default não renova.
    const agora = new Date().toISOString();

    // Substitui SÓ o período importado — nunca o histórico inteiro da unidade.
    if (startSkip === 0) {
      const { error: delErr } = await context.supabase
        .from("evo_sales_dump")
        .delete()
        .eq("unit_id", data.unitId)
        .gte("registration_date", iniIso)
        .lt("registration_date", fimIso);
      if (delErr) {
        return { ...vazio, filiais, partial: scan.partial, pagesFetched: scan.pagesFetched, requests: scan.requests, error: `delete: ${delErr.message}` };
      }
    }

    const rows = items.map((it) => ({
      unit_id: data.unitId,
      id_receivable: it?.idReceivable ?? null,
      // O endpoint /api/v1/receivables DEVOLVE idBranchMember (é o mesmo da
      // importação de recebíveis, que grava o campo preenchido). As linhas
      // nulas no evo_sales_dump foram importadas antes de este campo entrar
      // no mapeamento (20/08/2026) — "Importar de novo" o mês as preenche.
      // Não copiar valor do outro dump nem inventar: só reimportar.
      id_branch_member: it?.idBranchMember ?? null,
      payer_name: it?.payerName ?? null,
      payer_type: it?.payerType?.name ?? it?.tpPayer ?? null,
      amount: it?.ammount ?? null,
      amount_paid: it?.ammountPaid ?? null,
      sale_date: it?.saleDate ?? null,
      competence_date: it?.competenceDate ?? null,
      registration_date: it?.registrationDate ?? null,
      due_date: it?.dueDate ?? null,
      receiving_date: it?.receivingDate ?? null,
      payment_type: it?.paymentType?.name ?? null,
      status: it?.status?.name ?? null,
      dumped_at: agora,
    }));

    // Upsert em blocos: mesma idempotência do dump de recebíveis
    // (onConflict = unit_id,id_receivable) — continuação repetida não duplica.
    const CHUNK = 500;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { error: insErr } = await context.supabase
        .from("evo_sales_dump")
        .upsert(rows.slice(i, i + CHUNK), { onConflict: "unit_id,id_receivable" });
      if (insErr) {
        return { ok: false, count: i, filiais, partial: scan.partial, pagesFetched: scan.pagesFetched, requests: scan.requests, nextSkip: scan.nextSkip, sample, error: `insert: ${insErr.message}` };
      }
    }

    return {
      ok: !scan.error,
      count: rows.length,
      filiais,
      partial: scan.partial,
      pagesFetched: scan.pagesFetched,

      requests: scan.requests,
      nextSkip: scan.nextSkip,
      paginaMaxObservada: scan.paginaMaxObservada,
      sample,
      error: scan.error,
    };
  });

/* ------------------------------------------------------------------ *
 * Sondagem de filial (botão "Descobrir" da tela de integração).        *
 * UMA requisição, janela dos últimos 30 dias, uma página só. Só lê:    *
 * não grava em evo_deposit_dump nem em evo_sales_dump.                 *
 * ------------------------------------------------------------------ */

export interface EvoDescobertaFilial {
  ok: boolean;
  unitId: string;
  /** janela sondada, YYYY-MM-DD (America/Sao_Paulo) */
  inicio: string;
  fim: string;
  total: number;
  filiais: EvoFilialContagem[];
  error?: string;
}

/**
 * Sugestão de filial a partir da contagem da sondagem: só sugere quando
 * existe EXATAMENTE uma filial com volume. Chave que enxerga mais de uma
 * filial não pode ser resolvida no chute — a tela mostra todas e pede
 * confirmação humana.
 */
export function filialSugerida(filiais: EvoFilialContagem[]): number | null {
  const comVolume = filiais.filter((f) => f.id != null && f.n > 0);
  return comVolume.length === 1 ? comVolume[0]!.id : null;
}

/** Dia em America/Sao_Paulo no formato de data que o EVO aceita (YYYY-MM-DD). */
function diaSP(deslocarDias = 0): string {
  return new Date(Date.now() + deslocarDias * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

export const evoDescobrirFilial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }): Promise<EvoDescobertaFilial> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const inicio = diaSP(-29);
    const fim = diaSP(0);
    const base = { unitId: data.unitId, inicio, fim };
    const vazio = { ok: false as const, ...base, total: 0, filiais: [] as EvoFilialContagem[] };

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) return { ...vazio, error: error.message };
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
    }

    const headers = {
      Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
      Accept: "application/json",
    };
    const url = `${EVO_BASE}/api/v1/receivables?receivingDateStart=${inicio}&receivingDateEnd=${fim}&take=200&skip=0`;

    let r: EvoFetchResult;
    try {
      r = await evoGet(url, headers);
    } catch (e: any) {
      return { ...vazio, error: `Falha de rede: ${e?.message ?? String(e)}` };
    }
    if (!(r.status >= 200 && r.status < 300)) {
      return { ...vazio, error: `HTTP ${r.status}: ${String(r.body).slice(0, 300)}` };
    }
    const items: any[] = Array.isArray(r.body) ? r.body : (r.body?.data ?? r.body?.items ?? []);
    return { ok: true, ...base, total: items.length, filiais: contarFiliais(items) };
  });

/* ------------------------------------------------------------------ *
 * Feedback do que já foi baixado (por unidade e período selecionado). *
 * Somente leitura — não toca na lógica de importação.                 *
 * ------------------------------------------------------------------ */

/** Um dos quatro conjuntos que o EVO entrega, no mês pedido. */
export interface EvoDumpConjunto {
  /** Linhas que EXISTEM na janela do mês. Zero é afirmação: «não veio nada». */
  n: number;
  /** Quando este conjunto foi importado pela última vez. `null` = nunca. */
  ultimoEm: string | null;
}

/**
 * Os quatro conjuntos de UMA unidade, num mês.
 *
 * ⚠️ Cada um tem a SUA coluna de data, e não são intercambiáveis:
 *   depósitos  → `receiving_date`    (quando o dinheiro entrou)
 *   recebíveis → `registration_date` (quando a venda foi registrada)
 *   vendas     → `sale_date`
 *   check-ins  → `checkin_date`
 * Usar a coluna errada devolve um número que parece certo e não é.
 */
export interface EvoDumpConjuntos {
  depositos: EvoDumpConjunto;
  recebiveis: EvoDumpConjunto;
  vendas: EvoDumpConjunto;
  checkins: EvoDumpConjunto;
}

export interface EvoDumpStatusRow {
  unitId: string;
  /** @deprecated use `conjuntos.depositos.n` — mantido enquanto a tela velha vive. */
  deposits: number;
  /** @deprecated use `conjuntos.recebiveis.n`. */
  sales: number;
  lastDumpedAt: string | null;
  conjuntos: EvoDumpConjuntos;
}

export const evoDumpStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { year: number; month: number }) =>
    z.object({ year: z.number().int(), month: z.number().int().min(0).max(11) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<EvoDumpStatusRow[]> => {
    const ini = new Date(Date.UTC(data.year, data.month, 1)).toISOString();
    const fim = new Date(Date.UTC(data.year, data.month + 1, 1)).toISOString();

    const { data: units } = await context.supabase.from("units").select("id");
    const unitIds = (units ?? []).map((u: { id: string }) => u.id);

    /**
     * Contagem de verdade: head + count exato, sem trazer linha nenhuma — o
     * PostgREST corta em 1000 linhas e travava o contador.
     */
    const conjunto = async (
      unitId: string,
      tabela: "evo_deposit_dump" | "evo_sales_dump" | "evo_venda_dump" | "evo_checkin_dump",
      coluna: string,
    ): Promise<EvoDumpConjunto> => {
      const [c, ult] = await Promise.all([
        context.supabase
          .from(tabela)
          .select("*", { count: "exact", head: true })
          .eq("unit_id", unitId)
          .gte(coluna, ini)
          .lt(coluna, fim),
        context.supabase
          .from(tabela)
          .select("dumped_at")
          .eq("unit_id", unitId)
          .gte(coluna, ini)
          .lt(coluna, fim)
          .order("dumped_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      return { n: c.count ?? 0, ultimoEm: (ult.data as { dumped_at?: string } | null)?.dumped_at ?? null };
    };

    const linhas = await Promise.all(
      unitIds.map(async (unitId) => {
        const [depositos, recebiveis, vendas, checkins] = await Promise.all([
          conjunto(unitId, "evo_deposit_dump", "receiving_date"),
          conjunto(unitId, "evo_sales_dump", "registration_date"),
          conjunto(unitId, "evo_venda_dump", "sale_date"),
          conjunto(unitId, "evo_checkin_dump", "checkin_date"),
        ]);
        const datas = [depositos.ultimoEm, recebiveis.ultimoEm, vendas.ultimoEm, checkins.ultimoEm]
          .filter((d): d is string => Boolean(d))
          .sort();
        return {
          unitId,
          deposits: depositos.n,
          sales: recebiveis.n,
          lastDumpedAt: datas.length ? datas[datas.length - 1]! : null,
          conjuntos: { depositos, recebiveis, vendas, checkins },
        } satisfies EvoDumpStatusRow;
      }),
    );

    // 🔴 Devolve TODAS as unidades, inclusive as sem nada no mês. A versão
    // anterior filtrava as vazias, e a tela nova precisa distinguir «esta
    // unidade não trouxe nada em setembro» de «esta unidade não existe» — que
    // é a diferença entre «não tem» e «não sei» do §3 do CLAUDE.md.
    return linhas;
  });


/* ------------------------------------------------------------------ *
 * Lançar a prévia do EVO nas linhas do DRE                            *
 * ------------------------------------------------------------------ */

/** Linhas do DRE que a prévia do EVO sabe alimentar. */
/** desde 15/09: `inadimplencia` (dedução) entra com a competência — o que o mês vendeu e ainda não caiu */
export const EVO_DRE_ROWS = ["vendas", "gympass", "totalpass", "taxas", "inadimplencia"] as const;
export type EvoDreRow = (typeof EVO_DRE_ROWS)[number];

export interface EvoDreAtual {
  atual: Record<EvoDreRow, number>;
  fechado: boolean;
}

export const evoDreAtual = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<EvoDreAtual> => {
    const [entries, close] = await Promise.all([
      context.supabase
        .from("monthly_entries")
        .select("row_id, value")
        .eq("unit_id", data.unitId)
        .eq("year", data.year)
        .eq("month", data.month)
        .in("row_id", EVO_DRE_ROWS as unknown as string[]),
      context.supabase
        .from("resultado_congelado")
        .select("fechado")
        .eq("unit_id", data.unitId)
        .eq("ano", data.year)
        .eq("mes", data.month)
        .is("user_id", null)
        .maybeSingle(),
    ]);
    if (entries.error) throw new Error(entries.error.message);
    const atual: Record<EvoDreRow, number> = { vendas: 0, gympass: 0, totalpass: 0, taxas: 0, inadimplencia: 0 };
    for (const r of entries.data ?? []) atual[r.row_id as EvoDreRow] = Number(r.value);
    return { atual, fechado: Boolean(close.data?.fechado) };
  });

/**
 * ATENÇÃO — SEGUNDA PORTA DE ESCRITA EM `monthly_entries`.
 *
 * Esta função NÃO passa por `upsertEntry` (src/lib/finance/entries.functions.ts):
 * ela escreve direto na tabela. Portanto as guardas do `upsertEntry` NÃO valem
 * aqui automaticamente — cada uma precisa ser repetida abaixo, à mão.
 *
 * Guardas do `upsertEntry` replicadas aqui:
 *  - mês fechado  → `assertMonthOpen` (chamada explícita no handler);
 *  - linhas calculadas (`LINHAS_CALCULADAS` do schema: juros_fin / principal /
 *    amortizacao_extra — era `LINHAS_SO_CRONOGRAMA`: emprestimos / amortizacao_extra)
 *    → duplamente barradas: o `z.enum(EVO_DRE_ROWS)` só aceita as linhas do EVO
 *      e a checagem explícita abaixo protege caso `EVO_DRE_ROWS` cresça;
 *  - autoria/carimbo → `updated_by` + `updated_at`.
 *
 * QUALQUER guarda nova adicionada ao `upsertEntry` precisa ser replicada aqui.
 */
export const evoAplicarNoDre = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      linhas: z
        .array(
          z.object({
            rowId: z.enum(EVO_DRE_ROWS),
            value: z.number().finite(),
            /** valor que o EVO trouxe — só quando a pessoa ajustou à mão */
            valorOrigem: z.number().finite().nullable().optional(),
            ajusteMotivo: z.string().max(500).nullable().optional(),
          }),
        )
        .min(1),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // Trava dura de mês fechado — a UI esconde o botão, o servidor recusa.
    const { assertMonthOpen } = await import("@/lib/finance/monthLock.server");
    await assertMonthOpen(context.supabase, data.unitId, data.year, data.month);

    // Guarda de linha calculada, espelhando o `upsertEntry` — a lista é a do
    // SCHEMA, não uma cópia local (§2.1: cópia diverge).
    const { LINHAS_CALCULADAS } = await import("@/lib/finance/schema");
    const { LINHA_CRONOGRAMA_MSG } = await import("@/lib/finance/entries.functions");
    for (const l of data.linhas) {
      if (LINHAS_CALCULADAS.has(l.rowId)) {
        throw new Error(LINHA_CRONOGRAMA_MSG);
      }
    }

    const agora = new Date().toISOString();
    const origemRef = `${data.year}-${String(data.month + 1).padStart(2, "0")}`;

    for (const l of data.linhas) {
      const ajustado =
        l.valorOrigem != null && Math.abs(l.valorOrigem - l.value) > 0.005;
      // Substitui o valor da linha — nunca soma ao que já estava lá.
      const { error } = await context.supabase.from("monthly_entries").upsert(
        {
          unit_id: data.unitId,
          year: data.year,
          month: data.month,
          row_id: l.rowId,
          value: l.value,
          origem: ajustado ? "evo_ajustado" : "evo",
          origem_ref: origemRef,
          valor_origem: ajustado ? l.valorOrigem : null,
          ajuste_motivo: ajustado ? (l.ajusteMotivo ?? null) : null,
          updated_by: context.userId,
          updated_at: agora,
        },
        { onConflict: "unit_id,year,month,row_id" },
      );
      if (error) throw new Error(error.message);
    }

    return { ok: true as const, gravadas: data.linhas.length, at: agora };
  });

/* ------------------------------------------------------------------ *
 * Contexto da tela de conferência do lançamento do EVO                *
 * Somente leitura — junta o que a tela precisa em uma ida ao banco.   *
 * ------------------------------------------------------------------ */

export interface EvoConferenciaResponse {
  /**
   * O que está hoje no DRE, por linha. `null` = a linha NÃO existe em
   * `monthly_entries` (o diálogo diz «novo»); `0` = existe e vale 0 — para a
   * inadimplência isso é medição gravada («nada ficou em aberto», §3), e tem de
   * conferir com um 0 novo do EVO, não virar «novo» de novo.
   */
  atual: Record<EvoDreRow, number | null>;
  anterior: Record<EvoDreRow, number>;
  fechado: boolean;
  /** rótulo "julho/2026" do mês anterior */
  mesAnteriorLabel: string;
  /** quando o dump de recebíveis deste mês foi gravado */
  ultimaImportacao: string | null;
  /** unidades da rede sem dump de recebíveis neste mês */
  unidadesSemDump: string[];
  totalUnidades: number;
}

export const evoConferencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<EvoConferenciaResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    // «Unidades sem dump» conta só as unidades do MESMO cliente da unidade conferida.
    const ac = await acesso();
    const { codigos: daRede } = await ac.unidadesDosClientes([await ac.empresaDoCodigoUnidade(data.unitId)]);
    const unidadesDaRede = daRede.length ? daRede : [ac.NENHUM_CODIGO];
    // O dump de recebíveis é por competência desde 15/09. Até 16/09 esta função
    // também somava o dump de VENDAS do mês (`vendasCompetencia`, por data de
    // venda) para a tela comparar «competência contra caixa» — com o DRE por
    // competência a comparação perdeu o sentido: o registro de vendas é o valor
    // do contrato no mês em que foi fechado (um plano anual inteiro), e a
    // inadimplência já sai medida do próprio dump de recebíveis. A leitura foi
    // retirada (registro 2026-09-15_1817 já a marcava para revisão).
    const { iniIso: compIni, fimIso: compFim } = janelaCompetencia(data.year, data.month);
    const antMonth = data.month === 0 ? 11 : data.month - 1;
    const antYear = data.month === 0 ? data.year - 1 : data.year;

    const [entries, ant, close, ultimo, units, dumps] = await Promise.all([
      context.supabase
        .from("monthly_entries")
        .select("row_id, value")
        .eq("unit_id", data.unitId)
        .eq("year", data.year)
        .eq("month", data.month)
        .in("row_id", EVO_DRE_ROWS as unknown as string[]),
      context.supabase
        .from("monthly_entries")
        .select("row_id, value")
        .eq("unit_id", data.unitId)
        .eq("year", antYear)
        .eq("month", antMonth)
        .in("row_id", EVO_DRE_ROWS as unknown as string[]),
      context.supabase
        .from("resultado_congelado")
        .select("fechado")
        .eq("unit_id", data.unitId)
        .eq("ano", data.year)
        .eq("mes", data.month)
        .is("user_id", null)
        .maybeSingle(),
      context.supabase
        .from("evo_deposit_dump")
        .select("dumped_at")
        .eq("unit_id", data.unitId)
        .gte("competence_date", compIni)
        .lt("competence_date", compFim)
        .order("dumped_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      context.supabase.from("units").select("id, name, sort_order").in("id", unidadesDaRede).order("sort_order"),
      lerTudoEvo<{ unit_id: string }>(() =>
        context.supabase
          .from("evo_deposit_dump")
          .select("unit_id")
          .in("unit_id", unidadesDaRede)
          .gte("competence_date", compIni)
          .lt("competence_date", compFim)
          .order("id", { ascending: true }),
      ),
    ]);
    if (entries.error) throw new Error(entries.error.message);

    const zero = (): Record<EvoDreRow, number> => ({ vendas: 0, gympass: 0, totalpass: 0, taxas: 0, inadimplencia: 0 });
    // Ausente e 0 são coisas diferentes (§3): a linha que não existe fica `null`.
    const atual: Record<EvoDreRow, number | null> = {
      vendas: null, gympass: null, totalpass: null, taxas: null, inadimplencia: null,
    };
    for (const r of entries.data ?? []) atual[r.row_id as EvoDreRow] = Number(r.value);
    const anterior = zero();
    for (const r of ant.data ?? []) anterior[r.row_id as EvoDreRow] = Number(r.value);

    const comDump = new Set(dumps.map((r) => r.unit_id));
    const todas = units.data ?? [];
    const unidadesSemDump = todas.filter((u: any) => !comDump.has(u.id)).map((u: any) => u.name);

    return {
      atual,
      anterior,
      fechado: Boolean(close.data?.fechado),
      mesAnteriorLabel: `${MESES_PT[antMonth]}/${antYear}`,
      ultimaImportacao: ultimo.data?.dumped_at ?? null,
      unidadesSemDump,
      totalUnidades: todas.length,
    };
  });

/* ------------------------------------------------------------------ *
 * Dump de check-ins de agregador (Wellhub / TotalPass).                *
 * GET, só leitura do EVO. Grava APENAS em `evo_checkin_dump` — nada    *
 * vai para o DRE nem para `monthly_entries`.                           *
 *                                                                      *
 * Atenção: `unit_id` é a CHAVE que leu, não a unidade onde o check-in  *
 * aconteceu. Não mandamos filtro de filial e não descartamos linha por *
 * filial: o histograma de `checkinBranchId` é que vai responder se a   *
 * chave enxerga mais de uma. Medir antes de filtrar.                   *
 * ------------------------------------------------------------------ */

export interface EvoAgregadorContagem {
  nome: string | null;
  n: number;
}

export interface EvoDumpCheckinsResponse {
  ok: boolean;
  count: number;
  /** `total` declarado pela própria API na primeira página. */
  totalApi: number | null;
  /** Linhas que EXISTEM na janela do mês desta chave, contadas na tabela
   * depois do upsert. `null` quando a contagem falhou — zero seria uma
   * afirmação, e não sabemos. É este o número que se compara com `totalApi`:
   * `count` é só o que veio nesta chamada. */
  totalNoBanco: number | null;
  partial: boolean;
  pagesFetched: number;
  requests: number;
  nextSkip: number | null;
  paginaMaxObservada?: number;
  /** Linhas descartadas nesta chamada por terem o mesmo `hash_dedupe` que
   * outra linha do mesmo lote. A paginação do EVO pode repetir registros
   * entre páginas; deduplicar antes do upsert evita a quebra do Postgres. */
  duplicatasNoLote: number;
  /** Histograma de `checkinBranchId` — onde o check-in aconteceu. */
  filiais?: EvoFilialContagem[];
  agregadores?: EvoAgregadorContagem[];
  error?: string;
}

function contarFiliaisCheckin(items: any[]): EvoFilialContagem[] {
  const m = new Map<number | null, number>();
  for (const it of items) {
    const id = (it?.checkinBranchId ?? null) as number | null;
    m.set(id, (m.get(id) ?? 0) + 1);
  }
  return Array.from(m.entries())
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}

function contarAgregadores(items: any[]): EvoAgregadorContagem[] {
  const m = new Map<string | null, number>();
  for (const it of items) {
    const nome = (it?.aggregator ?? null) as string | null;
    m.set(nome, (m.get(nome) ?? 0) + 1);
  }
  return Array.from(m.entries())
    .map(([nome, n]) => ({ nome, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}

export const evoDumpCheckins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      startSkip: z.number().int().min(0).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoDumpCheckinsResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const vazio = {
      ok: false, count: 0, totalApi: null as number | null, totalNoBanco: null as number | null,
      partial: false, pagesFetched: 0, requests: 0, nextSkip: null as number | null,
      duplicatasNoLote: 0,
    };

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) return { ...vazio, error: error.message };
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
    }

    const headers = {
      Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
      Accept: "application/json",
    };
    const { start, end, iniIso, fimIso } = janelaMes(data.year, data.month);
    const startSkip = data.startSkip ?? 0;

    const { scanCheckins, textoDedupe } = await import("./evoCheckins");
    const { createHash } = await import("crypto");

    const scan = await scanCheckins({ headers, start, end, startSkip });
    const items = scan.items;
    // `dumped_at` nas rows, como em `importarRecebimentos`: no conflito o default não renova.
    const agora = new Date().toISOString();
    const filiais = contarFiliaisCheckin(items);
    const agregadores = contarAgregadores(items);
    const base = {
      totalApi: scan.totalApi,
      partial: scan.partial,
      pagesFetched: scan.pagesFetched,
      requests: scan.requests,
      paginaMaxObservada: scan.paginaMaxObservada,
      filiais,
      agregadores,
    };

    // Substitui SÓ a janela do mês desta chave — nunca o histórico inteiro.
    // Continuação (startSkip > 0) não apaga nada: o upsert acrescenta.
    if (startSkip === 0) {
      const { error: delErr } = await context.supabase
        .from("evo_checkin_dump")
        .delete()
        .eq("unit_id", data.unitId)
        .gte("checkin_date", iniIso)
        .lt("checkin_date", fimIso);
      if (delErr) {
        return { ...vazio, ...base, nextSkip: scan.nextSkip, error: `delete: ${delErr.message}` };
      }
    }

    const rows = items.map((it: any) => ({
      unit_id: data.unitId,
      id_member: it?.idMember ?? null,
      id_prospect: it?.idProspect ?? null,
      member_name: it?.memberName ?? it?.name ?? null,
      origin_branch_id: it?.originBranchId ?? null,
      origin_branch_name: it?.originBranchName ?? null,
      checkin_branch_id: it?.checkinBranchId ?? null,
      checkin_date: it?.checkinDate ?? null,
      checkin_time: it?.checkinTime ?? null,
      status: it?.status ?? null,
      product: it?.product ?? null,
      token_used: it?.tokenUsed ?? null,
      aggregator: it?.aggregator ?? null,
      hash_dedupe: createHash("md5").update(textoDedupe(it)).digest("hex"),
      raw: it ?? null,
      dumped_at: agora,
    }));

    // A API pode devolver o mesmo check-in em mais de uma página (paginação sem
    // ordenação estável). Deduplicar em memória antes do upsert evita:
    // "ON CONFLICT DO UPDATE command cannot affect row a second time".
    const porHash = new Map<string, (typeof rows)[number]>();
    for (const r of rows) porHash.set(r.hash_dedupe, r);
    const unicas = [...porHash.values()];
    const duplicatasNoLote = rows.length - unicas.length;

    const CHUNK = 500;
    for (let i = 0; i < unicas.length; i += CHUNK) {
      const { error: insErr } = await context.supabase
        .from("evo_checkin_dump")
        .upsert(unicas.slice(i, i + CHUNK), { onConflict: "unit_id,hash_dedupe" });
      if (insErr) {
        return { ok: false, count: i, ...base, totalNoBanco: null, nextSkip: scan.nextSkip, duplicatasNoLote, error: `insert: ${insErr.message}` };
      }
    }

    // Quantas linhas EXISTEM na janela — não quantas vieram nesta chamada.
    // `head: true` não traz linha nenhuma: uma contagem com `select()` solto
    // seria cortada em 1.000 pelo PostgREST.
    const { count: totalNoBanco } = await context.supabase
      .from("evo_checkin_dump")
      .select("*", { count: "exact", head: true })
      .eq("unit_id", data.unitId)
      .gte("checkin_date", iniIso)
      .lt("checkin_date", fimIso);

    return {
      ok: !scan.error,
      count: unicas.length,
      ...base,
      totalNoBanco: totalNoBanco ?? null,
      nextSkip: scan.nextSkip,
      duplicatasNoLote,
      error: scan.error,
    };
  });

/* ------------------------------------------------------------------ *
 * Coletor de vendas — /api/v2/sales, com os itens da venda.            *
 * Fica ao lado do `evo_sales_dump` antigo (que é recebível filtrado    *
 * por data de cadastro, não venda) e não mexe nele.                    *
 * ------------------------------------------------------------------ */

export interface EvoDumpVendasResponse {
  ok: boolean;
  /** vendas gravadas nesta chamada */
  count: number;
  /** itens gravados nesta chamada */
  itens: number;
  /** vendas que vieram sem nenhum item — não inventamos item para elas */
  semItens: number;
  /** `total` declarado pela própria API na primeira página. */
  totalApi: number | null;
  /** Vendas que EXISTEM na janela do mês desta chave, contadas depois do
   * upsert. `null` quando a contagem falhou — zero seria uma afirmação. */
  vendasNoBanco: number | null;
  itensNoBanco: number | null;
  partial: boolean;
  pagesFetched: number;
  requests: number;
  nextSkip: number | null;
  paginaMaxObservada?: number;
  /** Histograma de `idBranch` — a filial da venda, guardada mas não filtrada. */
  filiais?: EvoFilialContagem[];
  error?: string;
}

function contarFiliaisVenda(items: any[]): EvoFilialContagem[] {
  const m = new Map<number | null, number>();
  for (const it of items) {
    const id = (it?.idBranch ?? it?.idBranchSale ?? null) as number | null;
    m.set(id, (m.get(id) ?? 0) + 1);
  }
  return Array.from(m.entries())
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}

const num = (v: any) => (v === null || v === undefined || v === "" ? null : Number(v));

export const evoDumpVendas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      month: z.number().int().min(0).max(11),
      startSkip: z.number().int().min(0).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoDumpVendasResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const vazio = {
      ok: false, count: 0, itens: 0, semItens: 0,
      totalApi: null as number | null,
      vendasNoBanco: null as number | null, itensNoBanco: null as number | null,
      partial: false, pagesFetched: 0, requests: 0, nextSkip: null as number | null,
    };

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) return { ...vazio, error: error.message };
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
    }

    const headers = {
      Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
      Accept: "application/json",
    };
    const { start, end, iniIso, fimIso } = janelaMes(data.year, data.month);
    const startSkip = data.startSkip ?? 0;

    const { scanVendas } = await import("./evoVendas");
    const scan = await scanVendas({ headers, start, end, startSkip });
    const items = scan.items;
    // `dumped_at` nas rows (venda E item), como em `importarRecebimentos`: no conflito o default não renova.
    const agora = new Date().toISOString();
    const base = {
      totalApi: scan.totalApi,
      partial: scan.partial,
      pagesFetched: scan.pagesFetched,
      requests: scan.requests,
      paginaMaxObservada: scan.paginaMaxObservada,
      filiais: contarFiliaisVenda(items),
    };

    // Substitui SÓ a janela do mês desta chave. Continuação não apaga nada.
    if (startSkip === 0) {
      let antigas: { id_sale: number }[] = [];
      try {
        antigas = await lerTudoEvo<{ id_sale: number }>(() =>
          context.supabase
            .from("evo_venda_dump")
            .select("id_sale")
            .eq("unit_id", data.unitId)
            .gte("sale_date", iniIso)
            .lt("sale_date", fimIso)
            .order("id", { ascending: true }),
        );
      } catch (e: any) {
        return { ...vazio, ...base, nextSkip: scan.nextSkip, error: `select: ${e?.message ?? String(e)}` };
      }
      const ids = antigas.map((r) => r.id_sale);
      if (ids.length > 0) {
        const { error: delItErr } = await context.supabase
          .from("evo_venda_item_dump")
          .delete()
          .eq("unit_id", data.unitId)
          .in("id_sale", ids);
        if (delItErr) {
          return { ...vazio, ...base, nextSkip: scan.nextSkip, error: `delete itens: ${delItErr.message}` };
        }
      }
      const { error: delErr } = await context.supabase
        .from("evo_venda_dump")
        .delete()
        .eq("unit_id", data.unitId)
        .gte("sale_date", iniIso)
        .lt("sale_date", fimIso);
      if (delErr) {
        return { ...vazio, ...base, nextSkip: scan.nextSkip, error: `delete: ${delErr.message}` };
      }
    }

    const vendas: any[] = [];
    const itensRows: any[] = [];
    let semItens = 0;
    for (const v of items) {
      const idSale = v?.idSale ?? v?.id ?? null;
      if (idSale === null || idSale === undefined) continue;
      const recebiveis = Array.isArray(v?.receivables)
        ? v.receivables.map((r: any) => r?.idReceivable).filter((x: any) => x != null)
        : null;
      const lista = Array.isArray(v?.saleItens) ? v.saleItens : [];
      // O nome NÃO está na raiz: `member` é MembersApiResumidoVendaViewModel,
      // com `firstName`/`lastName`. Sem os dois, fica null — nada de inventar
      // a partir de `registerName`.
      const nome = [v?.member?.firstName, v?.member?.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
      // CALCULADO POR NÓS, não devolvido pela API: o VendasResumoApiViewModel
      // não tem `totalValue`, `total` nem `saleValue` na raiz. É a soma de
      // `saleValue` dos itens. Venda sem item fica null, nunca zero.
      const totalCalculado =
        lista.length > 0
          ? lista.reduce((acc: number, it: any) => acc + (num(it?.saleValue) ?? 0), 0)
          : null;
      vendas.push({
        unit_id: data.unitId,
        id_sale: idSale,
        id_branch: v?.idBranch ?? v?.idBranchSale ?? null,
        sale_date: v?.saleDate ?? null,
        id_member: v?.idMember ?? null,
        member_name: nome.length > 0 ? nome : null,
        id_employee_sale: v?.idEmployeeSale ?? null,
        name_employee_sale: v?.nameEmployeeSale ?? null,
        id_commissioned_employee: v?.idCommissionedEmployee ?? null,
        name_commissioned_employee: v?.nameCommissionedEmployee ?? null,
        total_value: totalCalculado,
        receivable_ids: recebiveis && recebiveis.length > 0 ? recebiveis : null,
        // Venda cancelada é gravada e MARCADA, nunca filtrada aqui: quem
        // decide o que fazer com ela é a auditoria, não o coletor.
        removed: typeof v?.removed === "boolean" ? v.removed : null,
        removal_date: v?.removalDate ?? null,
        raw: v ?? null,
        dumped_at: agora,
      });
      if (lista.length === 0) semItens += 1;
      lista.forEach((it: any, seq: number) => {
        itensRows.push({
          unit_id: data.unitId,
          id_sale: idSale,
          seq,
          description: it?.description ?? null,
          item: it?.item ?? null,
          item_value: num(it?.itemValue),
          sale_value: num(it?.saleValue),
          quantity: num(it?.quantity),
          discount: num(it?.discount),
          corporate_discount: num(it?.corporateDiscount),
          voucher: it?.voucher ?? null,
          tax: num(it?.tax),
          id_membership: it?.idMembership ?? null,
          id_member_membership: it?.idMemberMembership ?? null,
          id_service: it?.idService ?? null,
          id_product: it?.idProduct ?? null,
          accounting_code: it?.accountingCode ?? null,
          value_next_month: num(it?.valueNextMonth),
          raw: it ?? null,
          dumped_at: agora,
        });
      });
    }


    const CHUNK = 500;
    for (let i = 0; i < vendas.length; i += CHUNK) {
      const { error: insErr } = await context.supabase
        .from("evo_venda_dump")
        .upsert(vendas.slice(i, i + CHUNK), { onConflict: "unit_id,id_sale" });
      if (insErr) {
        return { ...vazio, ...base, count: i, nextSkip: scan.nextSkip, error: `insert vendas: ${insErr.message}` };
      }
    }
    for (let i = 0; i < itensRows.length; i += CHUNK) {
      const { error: insErr } = await context.supabase
        .from("evo_venda_item_dump")
        .upsert(itensRows.slice(i, i + CHUNK), { onConflict: "unit_id,id_sale,seq" });
      if (insErr) {
        return {
          ...vazio, ...base, count: vendas.length, itens: i, semItens,
          nextSkip: scan.nextSkip, error: `insert itens: ${insErr.message}`,
        };
      }
    }

    // Quantas linhas EXISTEM na janela — não quantas vieram nesta chamada.
    const { count: vendasNoBanco } = await context.supabase
      .from("evo_venda_dump")
      .select("*", { count: "exact", head: true })
      .eq("unit_id", data.unitId)
      .gte("sale_date", iniIso)
      .lt("sale_date", fimIso);

    const idsDaJanela = await lerTudoEvo<{ id_sale: number }>(() =>
      context.supabase
        .from("evo_venda_dump")
        .select("id_sale")
        .eq("unit_id", data.unitId)
        .gte("sale_date", iniIso)
        .lt("sale_date", fimIso)
        .order("id_sale"),
    );
    let itensNoBanco: number | null = 0;
    for (let i = 0; i < idsDaJanela.length; i += 500) {
      const { count, error: cErr } = await context.supabase
        .from("evo_venda_item_dump")
        .select("*", { count: "exact", head: true })
        .eq("unit_id", data.unitId)
        .in("id_sale", idsDaJanela.slice(i, i + 500).map((r) => r.id_sale));
      if (cErr || count == null) { itensNoBanco = null; break; }
      itensNoBanco = (itensNoBanco ?? 0) + count;
    }

    return {
      ok: !scan.error,
      count: vendas.length,
      itens: itensRows.length,
      semItens,
      ...base,
      vendasNoBanco: vendasNoBanco ?? null,
      itensNoBanco,
      nextSkip: scan.nextSkip,
      error: scan.error,
    };
  });

/* ------------------------------------------------------------------ *
 * Coletor da tabela de planos — /api/v3/membership.                    *
 *                                                                      *
 * Catálogo VERSIONADO: preço muda, e uma venda de julho precisa ser    *
 * conferida contra o preço de julho. Mudança de preço vira LINHA NOVA  *
 * (o `hash_versao`), nada é sobrescrito e este coletor não tem delete. *
 * ------------------------------------------------------------------ */

export interface EvoDumpPlanosResponse {
  ok: boolean;
  /** linhas gravadas nesta chamada (depois de colapsar duplicatas do lote) */
  count: number;
  /** quantas dessas versões eram inéditas no banco */
  versoesNovas: number;
  /** linhas descartadas no lote por repetirem o mesmo `hash_versao` */
  duplicatasNoLote: number;
  /** planos distintos (`id_membership`) desta chave no banco; null se falhou */
  planosNoBanco: number | null;
  /** quantos itens desta leitura vieram marcados como inativos */
  inativos: number;
  totalApi: number | null;
  partial: boolean;
  pagesFetched: number;
  requests: number;
  nextSkip: number | null;
  paginaMaxObservada?: number;
  /** Histograma de `idBranch` — guardado, nunca filtrado. */
  filiais?: EvoFilialContagem[];
  error?: string;
}

function contarFiliaisPlano(items: any[]): EvoFilialContagem[] {
  const m = new Map<number | null, number>();
  for (const it of items) {
    const id = (it?.idBranch ?? null) as number | null;
    m.set(id, (m.get(id) ?? 0) + 1);
  }
  return Array.from(m.entries())
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}

export const evoDumpPlanos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      startSkip: z.number().int().min(0).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<EvoDumpPlanosResponse> => {
    await assertAdminDaUnidade(context.supabase, context.userId, data.unitId);
    const vazio = {
      ok: false, count: 0, versoesNovas: 0, duplicatasNoLote: 0,
      planosNoBanco: null as number | null, inativos: 0,
      totalApi: null as number | null, partial: false,
      pagesFetched: 0, requests: 0, nextSkip: null as number | null,
    };

    const { data: cred, error } = await context.supabase
      .from("evo_credentials")
      .select("dns")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) return { ...vazio, error: error.message };
    const { data: secretKey } = await context.supabase.rpc("evo_secret_key", {
      _unit_id: data.unitId,
    });
    if (!cred?.dns || !secretKey) {
      return { ...vazio, error: "Credenciais não configuradas para esta unidade." };
    }

    const headers = {
      Authorization: `Basic ${Buffer.from(`${cred.dns}:${secretKey}`).toString("base64")}`,
      Accept: "application/json",
    };

    const { scanPlanos, textoVersaoPlano } = await import("./evoPlanos");
    const { createHash } = await import("crypto");

    const scan = await scanPlanos({ headers, startSkip: data.startSkip ?? 0 });
    const items = scan.items;
    const base = {
      totalApi: scan.totalApi,
      partial: scan.partial,
      pagesFetched: scan.pagesFetched,
      requests: scan.requests,
      paginaMaxObservada: scan.paginaMaxObservada,
      filiais: contarFiliaisPlano(items),
    };

    const agora = new Date().toISOString();
    let inativos = 0;
    const rows = items
      .map((p: any) => {
        const idMembership = p?.idMembership ?? p?.idMemberMembership ?? null;
        if (idMembership === null || idMembership === undefined) return null;
        const inativo = typeof p?.inactive === "boolean" ? p.inactive : null;
        if (inativo === true) inativos += 1;
        const campos = {
          id_membership: Number(idMembership),
          valor: num(p?.value),
          valor_periodo_promocional: num(p?.valuePromotionalPeriod),
          meses_periodo_promocional: num(p?.monthsPromotionalPeriod),
          dias_periodo_promocional: num(p?.daysPromotionalPeriod),
          parcelas_periodo_promocional: num(p?.installmentsPromotionalPeriod),
          duracao: num(p?.duration),
          duracao_tipo: p?.durationType ?? null,
          inativo,
        };
        return {
          unit_id: data.unitId,
          ...campos,
          id_branch: p?.idBranch ?? null,
          nome: p?.nameMembership ?? p?.name ?? null,
          display_name: p?.displayName ?? null,
          tipo: p?.membershipType ?? null,
          max_parcelas: num(p?.maxAmountInstallments),
          descricao: p?.description ?? null,
          tipo_periodo_promocional: p?.typePromotionalPeriod ?? null,
          periodo_minimo: num(p?.minPeriodStayMembership),
          update_date: p?.updateDate ?? null,
          hash_versao: createHash("md5").update(textoVersaoPlano(campos)).digest("hex"),
          raw: p ?? null,
          ultimo_visto_em: agora,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    // Mesmo cuidado do coletor de check-ins: a mesma versão duas vezes no
    // lote quebraria o upsert ("cannot affect row a second time").
    const porHash = new Map<string, (typeof rows)[number]>();
    for (const r of rows) porHash.set(`${r.id_membership}\u0001${r.hash_versao}`, r);
    const unicas = [...porHash.values()];
    const duplicatasNoLote = rows.length - unicas.length;

    // Quais versões já existem — para saber quantas são inéditas.
    let jaVistas = new Set<string>();
    try {
      const antigas = await lerTudoEvo<{ id_membership: number; hash_versao: string }>(() =>
        context.supabase
          .from("evo_plano_dump")
          .select("id_membership,hash_versao")
          .eq("unit_id", data.unitId)
          .order("id", { ascending: true }),
      );
      jaVistas = new Set(antigas.map((r) => `${r.id_membership}\u0001${r.hash_versao}`));
    } catch (e: any) {
      return { ...vazio, ...base, nextSkip: scan.nextSkip, error: `select: ${e?.message ?? String(e)}` };
    }
    const versoesNovas = unicas.filter(
      (r) => !jaVistas.has(`${r.id_membership}\u0001${r.hash_versao}`),
    ).length;

    // `primeiro_visto_em` fica FORA do payload de propósito: ausente, ele usa
    // o default no insert e não é reescrito no conflito.
    const CHUNK = 500;
    for (let i = 0; i < unicas.length; i += CHUNK) {
      const { error: insErr } = await context.supabase
        .from("evo_plano_dump")
        .upsert(unicas.slice(i, i + CHUNK), { onConflict: "unit_id,id_membership,hash_versao" });
      if (insErr) {
        return {
          ...vazio, ...base, count: i, versoesNovas, duplicatasNoLote, inativos,
          nextSkip: scan.nextSkip, error: `insert: ${insErr.message}`,
        };
      }
    }

    // Planos distintos desta chave. `head: true` não traz linha: um `.select()`
    // solto seria cortado em 1.000 pelo PostgREST.
    let planosNoBanco: number | null = null;
    try {
      const distintos = await lerTudoEvo<{ id_membership: number }>(() =>
        context.supabase
          .from("evo_plano_dump")
          .select("id_membership")
          .eq("unit_id", data.unitId)
          .order("id_membership", { ascending: true }),
      );
      planosNoBanco = new Set(distintos.map((r) => r.id_membership)).size;
    } catch {
      planosNoBanco = null;
    }

    return {
      ok: !scan.error,
      count: unicas.length,
      versoesNovas,
      duplicatasNoLote,
      planosNoBanco,
      inativos,
      ...base,
      nextSkip: scan.nextSkip,
      error: scan.error,
    };
  });
