// Carregamento dos cadastros (extras) + linhas sintéticas do cronograma de
// financiamento. Extraído de `extras.functions.ts` para poder ser reaproveitado
// por outras funções de servidor (ex.: assistente de IA) sem duplicar regra.
//
// ATENÇÃO: `vencimento` é uma data real; o app usa mês 0-indexed. A conversão
// é explícita aqui (getUTCMonth()).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { Extra } from "./combine";

export type Sb = SupabaseClient<Database>;

export async function loadExtras(supabase: Sb, unitId: string | null, ano?: number): Promise<Extra[]> {
  let q = supabase.from("extras").select("*").order("kind").order("label");
  if (unitId) q = q.or(`unit_id.eq.${unitId},meta->>paid_by_unit_id.eq.${unitId}`);
  let fq = supabase.from("financiamentos").select("id, unit_id, label, nro_contrato");
  if (unitId) fq = fq.eq("unit_id", unitId);
  // 1ª onda: extras e financiamentos são independentes entre si.
  const [{ data: rows, error }, { data: contratos, error: cErr }] = await Promise.all([q, fq]);
  if (error) throw new Error(error.message);
  const base = ((rows ?? []) as Extra[]).filter((r) => r.kind !== "financiamento");
  if (cErr) throw new Error(cErr.message);
  const unitOf = new Map((contratos ?? []).map((c) => [c.id, c.unit_id]));
  const nomeOf = new Map(
    (contratos ?? []).map((c) => [c.id, (c.label && c.label.trim()) || c.nro_contrato] as const),
  );
  if (unitOf.size === 0) return base;

  let pq = supabase
    .from("financiamento_parcelas")
    .select("financiamento_id, vencimento, amortizacao, valor_parcela")
    .in("financiamento_id", [...unitOf.keys()])
    // parcelas compradas por amortização extraordinária não são mais despesa futura
    .neq("status", "quitada_antecipado");
  let aq = supabase
    .from("financiamento_amortizacoes")
    .select("financiamento_id, data_pagamento, valor_pago")
    .in("financiamento_id", [...unitOf.keys()]);
  // Recorte opcional por ano: a competência de cada linha sintética é
  // derivada do próprio vencimento/data_pagamento (getUTCFullYear/Month),
  // então filtrar pelo ano devolve exatamente as linhas daquele ano — nem
  // uma a mais, nem uma a menos. Sem `ano`, o comportamento é o de sempre.
  if (ano != null) {
    pq = pq.gte("vencimento", `${ano}-01-01`).lte("vencimento", `${ano}-12-31`);
    aq = aq.gte("data_pagamento", `${ano}-01-01`).lte("data_pagamento", `${ano}-12-31`);
  }
  // 2ª onda: parcelas e amortizações dependem só das chaves de unitOf.
  const [{ data: parcelas, error: pErr }, { data: amorts, error: aErr }] = await Promise.all([pq, aq]);
  if (pErr) throw new Error(pErr.message);
  if (aErr) throw new Error(aErr.message);

  // DUAS linhas sintéticas por contrato/mês (D1/D25, 15/09/2026): `principal` = a
  // amortização (grupo `caixa`, abaixo da linha) e `juros_fin` = os juros (grupo
  // `financeiro`, entra no resultado). Até 15/09 era UMA linha `emprestimos` com a
  // parcela inteira; a parcela inteira continua no `meta.parcela` das duas, porque
  // é ela que o banco debita e que `fonteCadastro` casa por valor.
  type Bucket = {
    unitId: string; year: number; month: number; contratoId: string;
    parcela: number; amort: number; juros: number;
  };
  const buckets = new Map<string, Bucket>();
  for (const p of parcelas ?? []) {
    const uid = unitOf.get(p.financiamento_id);
    if (!uid) continue;
    const d = new Date(`${String(p.vencimento).slice(0, 10)}T00:00:00Z`);
    if (isNaN(d.getTime())) continue;
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth(); // month 0-indexed
    const key = `${uid}|${year}|${month}|${p.financiamento_id}`;
    const b = buckets.get(key) ?? {
      unitId: uid, year, month, contratoId: p.financiamento_id, parcela: 0, amort: 0, juros: 0,
    };
    const amort = Number(p.amortizacao) || 0;
    const parcela = Number(p.valor_parcela) || 0;
    b.parcela += parcela;
    b.amort += amort;
    b.juros += parcela - amort;
    buckets.set(key, b);
  }

  type ExtraBucket = { unitId: string; year: number; month: number; contratoId: string; value: number };
  const extraBuckets = new Map<string, ExtraBucket>();
  for (const a of amorts ?? []) {
    const uid = unitOf.get(a.financiamento_id);
    if (!uid) continue;
    const d = new Date(`${String(a.data_pagamento).slice(0, 10)}T00:00:00Z`);
    if (isNaN(d.getTime())) continue;
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const key = `${uid}|${year}|${month}|${a.financiamento_id}`;
    const b = extraBuckets.get(key) ?? { unitId: uid, year, month, contratoId: a.financiamento_id, value: 0 };
    b.value += Number(a.valor_pago) || 0;
    extraBuckets.set(key, b);
  }

  const now = new Date().toISOString();
  const cents = (v: number) => Math.round(v * 100) / 100;
  const mk = (
    b: { unitId: string; year: number; month: number },
    idSuffix: string,
    rowId: string,
    label: string,
    value: number,
    meta: Record<string, unknown> = {},
  ) => ({
    id: `fin-${b.unitId}-${b.year}-${b.month}-${idSuffix}`,
    unit_id: b.unitId,
    kind: "financiamento",
    label,
    row_id: rowId,
    monthly_value: cents(value),
    start_year: b.year,
    start_month: b.month,
    end_year: b.year,
    end_month: b.month,
    installments_total: null,
    notes: null,
    category: null,
    imovel_id: null,
    created_at: now,
    updated_at: now,
    updated_by: null,
    meta: { synthetic: true, source: "financiamento_parcelas", ...meta },
  });

  // A quebra da parcela vai inteira no `meta` das duas linhas, para o popover e
  // para a conciliação: `parcela` é o que o banco debita; `juros` é o que só o
  // cadastro sabe (retratoDoMes conta uma vez por cadastro).
  const quebra = (b: Bucket) => ({
    parcela: cents(b.parcela), amortizacao: cents(b.amort), juros: cents(b.juros), contrato_id: b.contratoId,
  });
  const synthetic = [
    // `principal` existe sempre que há parcela (mesmo com amortização zero, em
    // carência): é a linha que o débito da parcela inteira casa — como a
    // `emprestimos` de antes, filtrada pela parcela e não pela amortização.
    ...[...buckets.values()]
      .filter((b) => Math.abs(b.parcela) > 0.001)
      .map((b) =>
        mk(
          b,
          `principal-${b.contratoId}`,
          "principal",
          nomeOf.get(b.contratoId) ?? "Financiamento (cronograma)",
          b.amort,
          quebra(b),
        ),
      ),
    // `juros_fin` só quando há juros; `desdobrada_de` aponta para a linha do
    // principal — o banco não debita juros à parte, então esta não casa por valor.
    ...[...buckets.values()]
      .filter((b) => Math.abs(b.juros) > 0.001)
      .map((b) =>
        mk(
          b,
          `juros_fin-${b.contratoId}`,
          "juros_fin",
          nomeOf.get(b.contratoId) ?? "Financiamento (cronograma)",
          b.juros,
          { ...quebra(b), desdobrada_de: `fin-${b.unitId}-${b.year}-${b.month}-principal-${b.contratoId}` },
        ),
      ),
    ...[...extraBuckets.values()]
      .filter((b) => Math.abs(b.value) > 0.001)
      .map((b) =>
        mk(
          b,
          `amortizacao_extra-${b.contratoId}`,
          "amortizacao_extra",
          nomeOf.get(b.contratoId) ?? "Amortização extraordinária",
          b.value,
          { contrato_id: b.contratoId },
        ),
      ),
  ] as typeof base;


  return [...base, ...synthetic];
}

// ---------------------------------------------------------------------------
// Gravação de um cadastro (extra).
//
// O cadastro guarda em `meta` coisas que nenhum formulário edita — a ficha
// inteira de um financiamento, o rastro de uma reclassificação. Gravar a
// coluna por cima apagava 176 campos de 10 cadastros num clique em salvar.
// Por isso o UPDATE lê o `meta` atual antes de escrever: só as chaves que o
// formulário declara ser dono (`metaChaves`) são substituídas; o resto passa
// intacto. Não "otimize" removendo o SELECT.
// ---------------------------------------------------------------------------
export async function gravarExtra(
  supabase: Sb,
  data: Record<string, unknown> & {
    id?: string | null;
    meta?: Record<string, unknown> | undefined;
    metaChaves?: string[] | undefined;
    notes?: string | null;
    category?: string | null;
  },
  userId: string,
): Promise<{ ok: true; id: string }> {
  const { mesclarMeta } = await import("./meta");
  // `metaChaves` é instrução de como gravar, não coluna: fica fora do payload.
  const { id, metaChaves, ...rest } = data;
  const payload: Record<string, unknown> = {
    ...rest,
    updated_by: userId,
    notes: data.notes ?? null,
    category: data.category ?? null,
    meta: data.meta ?? {},
  };

  if (id) {
    const { data: atual, error: eSel } = await supabase
      .from("extras").select("meta").eq("id", id).maybeSingle();
    if (eSel) throw new Error(eSel.message);
    if (!atual) throw new Error("Cadastro não encontrado.");
    payload.meta = mesclarMeta(atual.meta, data.meta, metaChaves);
    const { error } = await supabase.from("extras").update(payload as never).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true, id };
  }

  const { data: ins, error } = await supabase
    .from("extras").insert(payload as never).select("id").single();
  if (error) throw new Error(error.message);
  return { ok: true, id: (ins as { id: string }).id };
}
