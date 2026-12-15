import {
  caixaDa, pontasDoMes, primeiroDia, primeiroDiaDoMesSeguinte,
  type LeituraDeSaldo, type PontasDoMes,
} from "./pontasDoMes";
import { activeCustomRows, type CustomRowRef, type EntriesMap } from "./schema";
import { combineEntries, extrasByRowForMonth } from "./combine";
import { estadoDaLinha, type EstadoDaLinha } from "./dre/estadoDaLinha";
import type { LinhasDoLancamentoEvo } from "./fechamentoCronograma";
import { agregarDump, janelaCompetencia, type LinhaDoDump } from "@/lib/integrations/evoCompetencia";
import type { LeituraDiaria } from "./caixa/reguaDiaria";
import { loadExtras, type Sb } from "./extras.server";

/**
 * O QUE A ABA «CAIXA» PRECISA ALÉM DO EXTRATO — numa leitura só.
 *
 * ⭐ Extraída de `getCaixaDoMes` (leva 4, 15/09/2026) para o fechamento poder gravar o snapshot do
 * caixa com a MESMA leitura — a server fn em `caixa.functions.ts` só chama daqui (§2: cópia diverge).
 *
 * ⭐ O extrato classificado (as linhas com balde e `rowId`) vem de `getRetratoDoMes`, a MESMA
 * server fn e a MESMA chave de cache que a Conciliação usa: a tela junta as duas respostas com
 * `dfcDoMes` (puro) e `reguaDiaria` (puro), como a Conciliação junta retrato e pontas. Ler o
 * extrato aqui outra vez seria copiar a cadeia de reconhecimento inteira (§2 do CLAUDE.md), ou
 * chamar uma server fn de dentro de outra — coisa que este repositório ainda não faz.
 *
 * O que ESTA função lê, com `error` lido em toda consulta (§3 — consulta que falha levanta, não
 * vira «não tem»):
 *
 *   1. `banco_saldos` do mês inteiro (dia 1 ao dia 1 do mês seguinte): as duas PONTAS e as
 *      leituras DIÁRIAS para a régua — somadas por dia nas contas da unidade, com a contagem de
 *      contas lidas por dia (a régua recusa dia com conta faltando) e o `lido_em` mais tardio do
 *      dia (a régua recusa leitura fora de hora — a de 09/09/2026 foi às 11:40, não às 06:10).
 *      ⚠️ As pontas continuam as de `pontasDoMes`, hora ignorada, como a Conciliação lê.
 *   2. `monthly_entries` + cadastros + custom rows → as entries combinadas do mês, exatamente
 *      como Lançamentos lê (`getEntries` + `extrasByRowForMonth` + `combineEntries` +
 *      `activeCustomRows`) — é daí que a ponte tira o resultado e o D&A, e a reserva os salários.
 *   3. `evo_deposit_dump` por competência, deste mês e do anterior → «a receber» = o que o mês
 *      vendeu e ainda não caiu (`agregarDump(...).inadimplencia`, a mesma conta da dedução na
 *      DRE). Só vale com corrida COMPLETA em `evo_dump_runs` (`complete = true`,
 *      `campo = 'competenceDate'`); senão é `null` — «não medido», nunca zero. O `finished_at`
 *      da corrida vai junto: o «a receber» é o estado NA DATA DA CORRIDA (o dump é substituído
 *      por competência a cada importação), não o saldo a receber no fim daquele mês.
 *      ⭐ A MESMA leitura de `evo_dump_runs` devolve também a corrida PARCIAL do mês (`complete =
 *      false`: `started_at` e `next_skip`) — é o que a trava (e) precisa para dizer «parcial» em vez
 *      de «sem corrida» (leva 2e). Uma linha por (unidade, mês, campo): completa e parcial excluem-se.
 *   4. Das entries do item 2, as duas linhas que o «Substituir» do EVO grava (`vendas`,
 *      `inadimplencia`) saem também com `origem` e `updated_at` — a trava (f) compara-as com a
 *      corrida completa. Nenhuma consulta a mais: são as mesmas rows.
 *
 * ⚠️ `evo_deposit_dump` e `evo_dump_runs` são só de admin (RLS): para quem não é, a corrida volta
 *    vazia e o Δ sai «não medido» — a tela diz isso, não inventa.
 */

export interface CaixaDoMesResposta {
  contasDaUnidade: number;
  pontas: PontasDoMes;
  contasComLeitura: { abertura: number; fechamento: number };
  /** Uma por dia lido no intervalo [dia 1, dia 1 do mês seguinte], somada nas contas. */
  leituras: LeituraDiaria[];
  /** A última leitura do intervalo (para o cartão «Saldo» quando a ponta de fechamento não existe). */
  ultimaLeitura: LeituraDiaria | null;
  /** As entries do mês já combinadas, como Lançamentos lê. */
  entries: EntriesMap;
  /** custom rows vigentes no mês. */
  customRows: CustomRowRef[];
  /** Os três estados da linha Salários — a reserva de 13º/férias depende disto. */
  salarios: EstadoDaLinha;
  /** O que cada mês vendeu e ainda não caiu (EVO por competência). `null` = corrida incompleta ou inexistente. */
  aReceber: { mes: number | null; anterior: number | null };
  /** `finished_at` da corrida completa de cada mês (ISO) — a data em que o «a receber» foi medido. */
  corridas: { mes: string | null; anterior: string | null };
  /** A corrida de `competenceDate` DESTE mês em `evo_dump_runs`, completa ou parcial (leva 2e). */
  corridaDoMes: CorridaDoEvo;
  /** `vendas` e `inadimplencia` como estão em `monthly_entries` (origem e `updated_at`) — a trava (f). */
  linhasDoEvo: LinhasDoLancamentoEvo;
}

/**
 * O que `evo_dump_runs` diz da corrida de um mês. Os dois instantes são excludentes (uma linha por
 * mês): `completaEm` = `finished_at` da corrida `complete = true`; `parcialIniciadaEm` = `started_at`
 * da corrida `complete = false`, com `nextSkip` = onde retomar. Sem linha, tudo `null` («não sei»).
 */
export interface CorridaDoEvo {
  completaEm: string | null;
  parcialIniciadaEm: string | null;
  nextSkip: number | null;
}

const SEM_CORRIDA: CorridaDoEvo = { completaEm: null, parcialIniciadaEm: null, nextSkip: null };

const mesAnterior = (ano: number, mes0: number): { ano: number; mes: number } =>
  mes0 === 0 ? { ano: ano - 1, mes: 11 } : { ano, mes: mes0 - 1 };

export async function lerCaixaDoMes(
  supabase: Sb,
  unitId: string,
  ano: number,
  /** 0 a 11 — o mês do JavaScript, o mesmo de `lerRetratoDoMes` e do `usePeriod`. */
  mes: number,
): Promise<CaixaDoMesResposta> {
  // `pontasDoMes` fala em 1–12; o resto do app em 0–11. A conversão é UMA, aqui.
  const mes1 = mes + 1;
  const de = primeiroDia(ano, mes1);
  const ate = primeiroDiaDoMesSeguinte(ano, mes1);

  // ── 1. contas e saldos ────────────────────────────────────────────────
  const { data: contas, error: erroContas } = await supabase
    .from("banco_contas")
    .select("id")
    .eq("unit_id", unitId)
    .eq("ativa", true);
  if (erroContas) throw new Error(erroContas.message);
  const ids = (contas ?? []).map((c) => c.id);

  const porDia = new Map<string, LeituraDeSaldo>();
  const contagem = new Map<string, number>();
  const lidoEm = new Map<string, string>();
  if (ids.length > 0) {
    const { data: saldos, error: erroSaldos } = await supabase
      .from("banco_saldos")
      .select("data, disponivel, bloqueado, aplicado, conta_id, lido_em")
      .in("conta_id", ids)
      .gte("data", de)
      .lte("data", ate)
      .order("data");
    if (erroSaldos) throw new Error(erroSaldos.message);
    // Soma por dia, mantendo null como null (não vira zero) — a mesma regra de saldos.functions.ts.
    const soma = (a: number | null, b: number | null) =>
      a === null && b === null ? null : (a ?? 0) + (b ?? 0);
    for (const l of saldos ?? []) {
      const atual = porDia.get(l.data);
      porDia.set(l.data, atual
        ? {
            data: l.data,
            disponivel: soma(atual.disponivel, l.disponivel),
            bloqueado: soma(atual.bloqueado, l.bloqueado),
            aplicado: soma(atual.aplicado, l.aplicado),
          }
        : { data: l.data, disponivel: l.disponivel, bloqueado: l.bloqueado, aplicado: l.aplicado });
      contagem.set(l.data, (contagem.get(l.data) ?? 0) + 1);
      // a leitura mais tardia do dia decide se o dia está «fora de hora» (ISO compara em texto)
      const atualLido = lidoEm.get(l.data);
      if (atualLido === undefined || l.lido_em > atualLido) lidoEm.set(l.data, l.lido_em);
    }
  }
  const leiturasDeSaldo = [...porDia.values()].sort((a, b) => a.data.localeCompare(b.data));
  const leituras: LeituraDiaria[] = leiturasDeSaldo.map((l) => ({
    data: l.data, caixa: caixaDa(l), contas: contagem.get(l.data) ?? 0, lidoEm: lidoEm.get(l.data) ?? null,
  }));
  const pontas = ids.length === 0
    ? { abertura: { estado: "nao-sei" as const }, fechamento: { estado: "nao-sei" as const } }
    : pontasDoMes(ano, mes1, leiturasDeSaldo);

  // ── 2. as entries do mês, como Lançamentos lê ─────────────────────────
  const { data: entradas, error: erroEntries } = await supabase
    .from("monthly_entries")
    .select("row_id, value, origem, updated_at")
    .eq("unit_id", unitId)
    .eq("year", ano)
    .eq("month", mes);
  if (erroEntries) throw new Error(erroEntries.message);
  const direct: EntriesMap = {};
  const origens: Record<string, string | null> = {};
  const linhasDoEvo: LinhasDoLancamentoEvo = { vendas: null, inadimplencia: null };
  for (const r of entradas ?? []) {
    direct[r.row_id] = Number(r.value);
    origens[r.row_id] = r.origem ?? null;
    if (r.row_id === "vendas" || r.row_id === "inadimplencia") {
      linhasDoEvo[r.row_id] = { origem: r.origem ?? null, updatedAt: String(r.updated_at) };
    }
  }

  const extras = await loadExtras(supabase, unitId, ano);
  const doMes = extrasByRowForMonth(extras, ano, mes, unitId);
  const entries = combineEntries(direct, doMes.totals, doMes.fixed);

  const { data: custom, error: erroCustom } = await supabase
    .from("custom_rows")
    .select("id, group_id, name, source_extra_id, anchor_row_id, active_until_year, active_until_month")
    .eq("unit_id", unitId)
    .order("group_id")
    .order("sort_order");
  if (erroCustom) throw new Error(erroCustom.message);
  const customRows = activeCustomRows(custom ?? [], ano, mes);

  const salarios = estadoDaLinha({
    valor: "salarios" in direct ? direct["salarios"] : undefined,
    origem: origens["salarios"] ?? null,
    travada: (doMes.totals["salarios"] || 0) > 0 || doMes.fixed["salarios"] != null,
  });

  // ── 3. o EVO por competência: a receber deste mês e do anterior ───────
  const aReceberDe = async (a: number, m: number): Promise<{ valor: number | null; corrida: CorridaDoEvo }> => {
    const { data: run, error: erroRun } = await supabase
      .from("evo_dump_runs")
      .select("complete, finished_at, started_at, next_skip")
      .eq("unit_id", unitId).eq("year", a).eq("month", m).eq("campo", "competenceDate")
      .maybeSingle();
    if (erroRun) throw new Error(erroRun.message);
    if (!run) return { valor: null, corrida: SEM_CORRIDA };
    if (!run.complete) {
      return {
        valor: null,
        corrida: { completaEm: null, parcialIniciadaEm: run.started_at ?? null, nextSkip: run.next_skip ?? null },
      };
    }
    const { iniIso, fimIso } = janelaCompetencia(a, m);
    // Paginado como `lerTudoEvo`: o dump de um mês pode passar de 1.000 linhas.
    const rows: LinhaDoDump[] = [];
    const PAGINA = 1000;
    for (let de = 0; ; de += PAGINA) {
      const { data: pag, error: erroDump } = await supabase
        .from("evo_deposit_dump")
        .select("payment_type, amount, amount_paid, status, cancellation_date:raw->>cancellationDate")
        .eq("unit_id", unitId)
        .gte("competence_date", iniIso)
        .lt("competence_date", fimIso)
        .order("id", { ascending: true })
        .range(de, de + PAGINA - 1);
      if (erroDump) throw new Error(erroDump.message);
      const linhas = (pag ?? []) as unknown as LinhaDoDump[];
      rows.push(...linhas);
      if (linhas.length < PAGINA) break;
    }
    // `complete = true` sem `finished_at` não acontece pelo importador; se acontecer, é «não sei» (null).
    return {
      valor: agregarDump(rows).inadimplencia,
      corrida: { completaEm: run.finished_at ?? null, parcialIniciadaEm: null, nextSkip: null },
    };
  };
  const ant = mesAnterior(ano, mes);
  const [aReceberMes, aReceberAnterior] = await Promise.all([
    aReceberDe(ano, mes),
    aReceberDe(ant.ano, ant.mes),
  ]);

  return {
    contasDaUnidade: ids.length,
    pontas,
    contasComLeitura: { abertura: contagem.get(de) ?? 0, fechamento: contagem.get(ate) ?? 0 },
    leituras,
    ultimaLeitura: leituras.length > 0 ? leituras[leituras.length - 1] : null,
    entries,
    customRows,
    salarios,
    aReceber: { mes: aReceberMes.valor, anterior: aReceberAnterior.valor },
    corridas: { mes: aReceberMes.corrida.completaEm, anterior: aReceberAnterior.corrida.completaEm },
    corridaDoMes: aReceberMes.corrida,
    linhasDoEvo,
  };
}
