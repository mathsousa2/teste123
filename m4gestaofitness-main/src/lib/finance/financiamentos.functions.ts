import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runFinanciamentoChecks } from "./financiamentoChecks";

const num = z.number().finite();
const nullableNum = num.nullable().optional();
const nullableStr = z.string().nullable().optional();

export const listFinanciamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("financiamentos").select("*").order("status").order("titular");
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

/**
 * Identificação bancária dos contratos ativos — só o que a ORDEM PARA O BANCO
 * precisa imprimir no cabeçalho de cada página. Nenhum valor sai daqui.
 */
export const getContratosOrdemBanco = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("financiamentos")
      .select("id,label,titular,titular_cnpj,banco,agencia,conta_debito,nro_contrato")
      .eq("status", "ativo");
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getFinanciamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: header, error } = await context.supabase
      .from("financiamentos")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const { data: parcelas, error: e2 } = await context.supabase
      .from("financiamento_parcelas")
      .select("*")
      .eq("financiamento_id", data.id)
      .order("nro");
    if (e2) throw new Error(e2.message);
    const checks = runFinanciamentoChecks(header, parcelas ?? []);
    return { header, parcelas: parcelas ?? [], checks };
  });

const financiamentoInput = z.object({
  id: z.string().uuid().nullable().optional(),
  unit_id: z.string().min(1),
  titular: z.string().min(1),
  titular_cnpj: nullableStr,
  label: nullableStr,
  banco: z.string().min(1).default("Santander"),
  nro_contrato: z.string().min(1),
  modalidade: nullableStr,
  conta_debito: nullableStr,
  agencia: nullableStr,
  data_contratacao: nullableStr,
  data_liberacao: nullableStr,
  data_ultimo_vencimento: nullableStr,
  prazo_meses: z.number().int().positive(),
  valor_liberado: num,
  valor_iof: num.default(0),
  valor_tac: num.default(0),
  premio_seguro: num.default(0),
  juros_ajuste_carencia: num.default(0),
  /** Capitalização retida: dinheiro do dono que volta ao caixa na liquidação. */
  capitalizacao_valor: num.default(0),
  capitalizacao_notas: nullableStr,

  valor_financiado: num,
  taxa_am: nullableNum,
  taxa_aa: nullableNum,
  cet_am: nullableNum,
  cet_aa: nullableNum,
  saldo_devedor: nullableNum,
  saldo_devedor_em: nullableStr,
  status: z.enum(["ativo", "quitado", "refinanciado"]).default("ativo"),
  notes: nullableStr,
  pdf_url: nullableStr,
});

export const upsertFinanciamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => financiamentoInput.parse(i))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    const payload = { ...rest, updated_by: context.userId };
    let finalId = id ?? null;
    if (id) {
      const { error } = await context.supabase.from("financiamentos").update(payload).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data: ins, error } = await context.supabase
        .from("financiamentos")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      finalId = ins.id;
    }
    const { data: parcelas } = await context.supabase
      .from("financiamento_parcelas")
      .select("*")
      .eq("financiamento_id", finalId!)
      .order("nro");
    const checks = runFinanciamentoChecks({ ...rest }, parcelas ?? []);
    return { ok: true, id: finalId!, checks };
  });

export const deleteFinanciamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("financiamentos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Link temporário para o PDF do contrato. O bucket segue privado: a leitura usa
 * a sessão do usuário, então as regras do bucket (admin, ou gestor da unidade do
 * contrato) valem aqui — quem não enxerga a unidade não abre o documento.
 */
export const getContratoPdfUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("financiamentos")
      .select("pdf_url")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const caminho = row?.pdf_url ? String(row.pdf_url) : "";
    if (!caminho) throw new Error("Este contrato não tem documento guardado.");
    if (/^https?:\/\//.test(caminho)) return { url: caminho };
    const { data: sig, error: sErr } = await context.supabase.storage
      .from("financiamentos")
      .createSignedUrl(caminho, 300);
    if (sErr || !sig) throw new Error("Sem permissão para abrir este documento.");
    return { url: sig.signedUrl };
  });

const parcelaInput = z.object({
  nro: z.number().int().positive(),
  // ATENÇÃO: data real ISO (YYYY-MM-DD). Não usar mês 0-indexed como em monthly_entries/extras.
  vencimento: z.string().min(8),
  amortizacao: num.default(0),
  encargos_remuneratorios: num.default(0),
  valor_parcela: num,
  encargos_moratorios: num.default(0),
  desconto_juros: num.default(0),
  saldo_atual: num.default(0),
  status: z.enum(["paga", "a_pagar", "paga_parcial", "quitada_antecipado"]).default("a_pagar"),
  data_pagamento: nullableStr,
  total_pago: nullableNum,
});

export const replaceParcelas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ financiamentoId: z.string().uuid(), parcelas: z.array(parcelaInput) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error: delErr } = await context.supabase
      .from("financiamento_parcelas")
      .delete()
      .eq("financiamento_id", data.financiamentoId);
    if (delErr) throw new Error(delErr.message);
    if (data.parcelas.length) {
      const rows = data.parcelas.map((p) => ({ ...p, financiamento_id: data.financiamentoId }));
      const { error } = await context.supabase.from("financiamento_parcelas").insert(rows);
      if (error) throw new Error(error.message);
    }
    // Marca o cronograma como reimportado agora — é isso que apaga o selo de
    // "cronograma desatualizado" depois de uma amortização.
    await context.supabase
      .from("financiamentos")
      .update({ cronograma_importado_em: new Date().toISOString() })
      .eq("id", data.financiamentoId);
    return { ok: true, count: data.parcelas.length };
  });

/**
 * Posição do mês. ATENÇÃO: `month` aqui é 0-indexed (janeiro=0), como no resto do app
 * (monthly_entries/extras). As parcelas guardam `vencimento` como data real e a conversão
 * é feita explicitamente aqui.
 */
export const getPosicaoMes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        unitId: z.string().min(1),
        year: z.number().int(),
        month: z.number().int().min(0).max(11),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: contratos, error } = await context.supabase
      .from("financiamentos")
      .select("*")
      .eq("unit_id", data.unitId)
      .eq("status", "ativo");
    if (error) throw new Error(error.message);
    const ids = (contratos ?? []).map((c) => c.id);
    if (!ids.length) return [];

    const mm = String(data.month + 1).padStart(2, "0"); // 0-indexed -> data real
    const from = `${data.year}-${mm}-01`;
    const lastDay = new Date(Date.UTC(data.year, data.month + 1, 0)).getUTCDate();
    const to = `${data.year}-${mm}-${String(lastDay).padStart(2, "0")}`;

    const { data: parcelas, error: e2 } = await context.supabase
      .from("financiamento_parcelas")
      .select("*")
      .in("financiamento_id", ids)
      .gte("vencimento", from)
      .lte("vencimento", to);
    if (e2) throw new Error(e2.message);

    return (contratos ?? []).map((c) => {
      const p = (parcelas ?? []).find((x) => x.financiamento_id === c.id) ?? null;
      return {
        financiamento_id: c.id,
        titular: c.titular,
        banco: c.banco,
        nro_contrato: c.nro_contrato,
        prazo_meses: c.prazo_meses,
        nro: p?.nro ?? null,
        vencimento: p?.vencimento ?? null,
        amortizacao: p?.amortizacao ?? 0,
        encargos_remuneratorios: p?.encargos_remuneratorios ?? 0,
        valor_parcela: p?.valor_parcela ?? 0,
      };
    });
  });

/**
 * Dados para o simulador de amortização antecipada (aba Projeção).
 * Devolve contratos ativos + parcelas ainda em aberto da unidade.
 */
export const getSimulacaoFinanciamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    const { loadSimData } = await import("./financiamentos.server");
    return loadSimData(context.supabase, data.unitId);
  });

/* ============================ AMORTIZAÇÃO EXTRAORDINÁRIA ============================ */

export const listAmortizacoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ financiamentoId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("*")
      .eq("financiamento_id", data.financiamentoId)
      .order("data_pagamento", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const previewInput = z.object({
  financiamentoId: z.string().uuid(),
  dataPagamento: z.string().min(8),
  valorPago: num.positive(),
});

export const previewAmortizacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => previewInput.parse(i))
  .handler(async ({ data, context }) => {
    const { calcAmortizacaoPrazo } = await import("./amortizacaoCalc");
    const { data: h, error } = await context.supabase
      .from("financiamentos")
      .select("taxa_am, saldo_devedor, saldo_devedor_em")
      .eq("id", data.financiamentoId)
      .single();
    if (error) throw new Error(error.message);
    const { data: ps, error: e2 } = await context.supabase
      .from("financiamento_parcelas")
      .select("id, nro, vencimento, valor_parcela, saldo_atual, status")
      .eq("financiamento_id", data.financiamentoId)
      .order("nro");
    if (e2) throw new Error(e2.message);
    return calcAmortizacaoPrazo({
      parcelas: (ps ?? []).map((p) => ({
        id: p.id,
        nro: p.nro,
        vencimento: String(p.vencimento).slice(0, 10),
        valor_parcela: Number(p.valor_parcela) || 0,
        saldo_atual: Number(p.saldo_atual) || 0,
        status: String(p.status),
      })),
      valorPago: data.valorPago,
      dataPagamento: data.dataPagamento,
      taxaAm: h.taxa_am === null ? null : Number(h.taxa_am),
      saldoDevedorEm: h.saldo_devedor_em,
      saldoDevedor: h.saldo_devedor === null ? null : Number(h.saldo_devedor),
    });
  });

const registrarInput = z.object({
  financiamentoId: z.string().uuid(),
  dataPagamento: z.string().min(8),
  valorPago: num.positive(),
  modalidade: z.enum(["reducao_prazo", "reducao_parcela"]),
  comprovanteUrl: nullableStr,
  notes: nullableStr,
});

/**
 * Registro individual. O cálculo é idêntico ao da prévia (`calcAmortizacaoPrazo`);
 * a GRAVAÇÃO acontece de uma vez só, pela RPC `registrar_amortizacao_lote` com um
 * item e `_sem_lote = true` (lote_id nulo, para o histórico não mostrar "lote de 1").
 * Assim não existe estado parcial se algo falhar no meio.
 */
export const registrarAmortizacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => registrarInput.parse(i))
  .handler(async ({ data, context }) => {
    const { calcAmortizacaoPrazo } = await import("./amortizacaoCalc");
    const { data: h, error } = await context.supabase
      .from("financiamentos")
      .select("taxa_am, saldo_devedor, saldo_devedor_em, data_ultimo_vencimento")
      .eq("id", data.financiamentoId)
      .single();
    if (error) throw new Error(error.message);

    let parcelasQuitadas = 0;
    let economia = 0;
    let saldoApos =
      Math.round(Math.max(0, Number(h.saldo_devedor ?? 0) - data.valorPago) * 100) / 100;
    let novoUltimo: string | null = null;
    let parcelaIds: string[] = [];

    if (data.modalidade === "reducao_prazo") {
      const { data: ps, error: e2 } = await context.supabase
        .from("financiamento_parcelas")
        .select("id, nro, vencimento, valor_parcela, saldo_atual, status")
        .eq("financiamento_id", data.financiamentoId)
        .order("nro");
      if (e2) throw new Error(e2.message);
      const prev = calcAmortizacaoPrazo({
        parcelas: (ps ?? []).map((p) => ({
          id: p.id,
          nro: p.nro,
          vencimento: String(p.vencimento).slice(0, 10),
          valor_parcela: Number(p.valor_parcela) || 0,
          saldo_atual: Number(p.saldo_atual) || 0,
          status: String(p.status),
        })),
        valorPago: data.valorPago,
        dataPagamento: data.dataPagamento,
        taxaAm: h.taxa_am === null ? null : Number(h.taxa_am),
        saldoDevedorEm: h.saldo_devedor_em,
        saldoDevedor: h.saldo_devedor === null ? null : Number(h.saldo_devedor),
      });
      if (!prev.parcelasQuitadas) {
        throw new Error("O valor informado não quita nenhuma parcela em aberto deste contrato.");
      }
      parcelasQuitadas = prev.parcelasQuitadas;
      economia = prev.economiaJuros;
      saldoApos = prev.saldoDevedorApos ?? saldoApos;
      novoUltimo = prev.novoUltimoVencimento ?? null;
      parcelaIds = prev.parcelaIds;
    }

    const { error: rpcErr } = await context.supabase.rpc("registrar_amortizacao_lote", {
      _data_pagamento: data.dataPagamento,
      _sem_lote: true,
      _itens: [
        {
          financiamento_id: data.financiamentoId,
          valor_pago: data.valorPago,
          modalidade: data.modalidade,
          parcela_ids: parcelaIds,
          parcelas_quitadas: parcelasQuitadas,
          desconto_juros_obtido: economia,
          saldo_devedor_apos: saldoApos,
          novo_ultimo_vencimento: novoUltimo,
          comprovante_url: data.comprovanteUrl ?? null,
          notes: data.notes ?? null,
        },
      ],
    });
    if (rpcErr) throw new Error(rpcErr.message);

    return { ok: true as const, parcelasQuitadas, economia, saldoApos };
  });

/**
 * Desfaz uma amortização: apaga o lançamento, devolve as parcelas quitadas
 * antecipadamente naquela data para "a pagar" e recalcula o saldo do contrato
 * a partir da amortização anterior (ou limpa, se era a primeira).
 *
 * Só é possível desfazer a amortização MAIS RECENTE do contrato — o recálculo do
 * saldo a partir da anterior só é correto nessa ordem.
 */
export const deleteAmortizacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: amort, error: gErr } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("id,financiamento_id,data_pagamento,created_at,parcela_ids")
      .eq("id", data.id)
      .maybeSingle();
    if (gErr) throw new Error(gErr.message);
    if (!amort) throw new Error("Amortização não encontrada.");

    const { data: todas, error: tErr } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("id,data_pagamento,created_at")
      .eq("financiamento_id", amort.financiamento_id);
    if (tErr) throw new Error(tErr.message);
    const { existeMaisRecente, modoRestauracao } = await import("./amortizacaoDesfazer");
    if (
      existeMaisRecente(
        amort,
        (todas ?? []) as { id: string; data_pagamento: string; created_at: string }[],
      )
    ) {
      throw new Error("Exclua primeiro a amortização mais recente deste contrato.");
    }

    const restauro = modoRestauracao(amort.parcela_ids as string[] | null);
    if (restauro.modo === "por_ids") {
      // registro novo: devolve exatamente as parcelas que ele quitou
      const { error: pErr } = await context.supabase
        .from("financiamento_parcelas")
        .update({ status: "a_pagar", data_pagamento: null })
        .in("id", restauro.ids);
      if (pErr) throw new Error(pErr.message);
    } else if (restauro.modo === "fallback_data") {
      // fallback para registros antigos, sem `parcela_ids` gravado
      const { error: pErr } = await context.supabase
        .from("financiamento_parcelas")
        .update({ status: "a_pagar", data_pagamento: null })
        .eq("financiamento_id", amort.financiamento_id)
        .eq("status", "quitada_antecipado")
        .eq("data_pagamento", amort.data_pagamento);
      if (pErr) throw new Error(pErr.message);
    }

    const { error } = await context.supabase
      .from("financiamento_amortizacoes")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const { data: anterior } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("data_pagamento,saldo_devedor_apos")
      .eq("financiamento_id", amort.financiamento_id)
      .order("data_pagamento", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: abertas } = await context.supabase
      .from("financiamento_parcelas")
      .select("vencimento")
      .eq("financiamento_id", amort.financiamento_id)
      .eq("status", "a_pagar")
      .order("vencimento", { ascending: false })
      .limit(1);

    await context.supabase
      .from("financiamentos")
      .update({
        saldo_devedor: anterior?.saldo_devedor_apos ?? null,
        saldo_devedor_em: anterior?.data_pagamento ?? null,
        data_ultimo_vencimento: abertas?.[0]?.vencimento
          ? String(abertas[0].vencimento).slice(0, 10)
          : null,
        updated_by: context.userId,
      })
      .eq("id", amort.financiamento_id);

    return { ok: true as const };
  });

/* ============================ AMORTIZAÇÃO EM LOTE ============================ */

/** Quantos contratos participaram de cada lote (para o selo no histórico). */
export const contarLotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ loteIds: z.array(z.string().uuid()) }).parse(i))
  .handler(async ({ data, context }) => {
    if (!data.loteIds.length) return {} as Record<string, number>;
    const { data: rows, error } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("lote_id")
      .in("lote_id", data.loteIds);
    if (error) throw new Error(error.message);
    const out: Record<string, number> = {};
    for (const r of rows ?? []) if (r.lote_id) out[r.lote_id] = (out[r.lote_id] ?? 0) + 1;
    return out;
  });

/**
 * Dados para o diálogo de lote: contratos ativos da unidade + parcelas de cada um.
 * O cálculo por linha e a distribuição do orçamento acontecem no cliente com as
 * mesmas funções puras usadas pelo botão individual e pelo simulador.
 */
export const getDadosLote = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("financiamentos")
      .select(
        "id,label,nro_contrato,titular,taxa_am,saldo_devedor,saldo_devedor_em,data_ultimo_vencimento",
      )
      .eq("status", "ativo");
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const contratos = rows ?? [];
    if (!contratos.length) return { contratos: [], parcelas: [] as ParcelaLote[] };

    const { data: ps, error: e2 } = await context.supabase
      .from("financiamento_parcelas")
      .select("id,financiamento_id,nro,vencimento,valor_parcela,saldo_atual,status")
      .in(
        "financiamento_id",
        contratos.map((c) => c.id),
      )
      .order("nro")
      .limit(50000);
    if (e2) throw new Error(e2.message);
    const parcelas: ParcelaLote[] = (ps ?? []).map((p) => ({
      id: p.id,
      financiamento_id: p.financiamento_id,
      nro: p.nro,
      vencimento: String(p.vencimento).slice(0, 10),
      valor_parcela: Number(p.valor_parcela) || 0,
      saldo_atual: Number(p.saldo_atual) || 0,
      status: String(p.status),
    }));
    return { contratos, parcelas };
  });

interface ParcelaLote {
  id: string;
  financiamento_id: string;
  nro: number;
  vencimento: string;
  valor_parcela: number;
  saldo_atual: number;
  status: string;
}

const loteInput = z.object({
  dataPagamento: z.string().min(8),
  notes: nullableStr,
  itens: z
    .array(z.object({ financiamentoId: z.string().uuid(), valorPago: num.positive() }))
    .min(1),
});

/**
 * Grava N amortizações (uma por contrato) numa transação só, todas com o mesmo
 * `lote_id`. Se um contrato falhar, nenhum grava — a RPC roda como uma transação.
 * A modalidade do lote é sempre "redução de prazo".
 */
export const registrarAmortizacaoLote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => loteInput.parse(i))
  .handler(async ({ data, context }) => {
    const { calcAmortizacaoPrazo } = await import("./amortizacaoCalc");
    const ids = data.itens.map((i) => i.financiamentoId);

    const { data: heads, error } = await context.supabase
      .from("financiamentos")
      .select("id,label,nro_contrato,taxa_am,saldo_devedor,saldo_devedor_em")
      .in("id", ids);
    if (error) throw new Error(error.message);

    const { data: ps, error: e2 } = await context.supabase
      .from("financiamento_parcelas")
      .select("id,financiamento_id,nro,vencimento,valor_parcela,saldo_atual,status")
      .in("financiamento_id", ids)
      .order("nro")
      .limit(50000);
    if (e2) throw new Error(e2.message);

    const itens = data.itens.map((it) => {
      const h = (heads ?? []).find((x) => x.id === it.financiamentoId);
      if (!h) throw new Error("Contrato não encontrado ou sem permissão.");
      const parcelas = (ps ?? [])
        .filter((p) => p.financiamento_id === it.financiamentoId)
        .map((p) => ({
          id: p.id,
          nro: p.nro,
          vencimento: String(p.vencimento).slice(0, 10),
          valor_parcela: Number(p.valor_parcela) || 0,
          saldo_atual: Number(p.saldo_atual) || 0,
          status: String(p.status),
        }));
      const prev = calcAmortizacaoPrazo({
        parcelas,
        valorPago: it.valorPago,
        dataPagamento: data.dataPagamento,
        taxaAm: h.taxa_am === null ? null : Number(h.taxa_am),
        saldoDevedorEm: h.saldo_devedor_em,
        saldoDevedor: h.saldo_devedor === null ? null : Number(h.saldo_devedor),
      });
      if (!prev.parcelasQuitadas) {
        throw new Error(
          `O valor de ${h.label || h.nro_contrato} não quita nenhuma parcela em aberto — nada foi gravado.`,
        );
      }
      return {
        financiamento_id: it.financiamentoId,
        valor_pago: it.valorPago,
        parcela_ids: prev.parcelaIds,
        parcelas_quitadas: prev.parcelasQuitadas,
        desconto_juros_obtido: prev.economiaJuros,
        saldo_devedor_apos: prev.saldoDevedorApos,
        novo_ultimo_vencimento: prev.novoUltimoVencimento,
        notes: data.notes ?? null,
        _label: h.label || h.nro_contrato,
        _economia: prev.economiaJuros,
      };
    });

    const { data: lote, error: e3 } = await context.supabase.rpc("registrar_amortizacao_lote", {
      _data_pagamento: data.dataPagamento,
      _itens: itens.map(({ _label, _economia, ...rest }) => rest),
    });
    if (e3) throw new Error(e3.message);

    return {
      ok: true as const,
      loteId: lote as string,
      contratos: itens.map((i) => ({
        id: i.financiamento_id,
        label: i._label,
        valorPago: i.valor_pago,
        parcelasQuitadas: i.parcelas_quitadas,
        economia: i._economia,
      })),
    };
  });

/**
 * Posição consolidada da dívida de uma unidade (ou da rede, quando unitId = null).
 * Considera apenas contratos ATIVOS. Usado pelo bloco de resumo do painel.
 */
export const resumoDivida = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().nullable(), year: z.number(), month: z.number() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { loadResumoDivida } = await import("./financiamentos.server");
    return loadResumoDivida(context.supabase, data.unitId, data.year, data.month);
  });

/* ==================== HISTÓRICO DE AMORTIZAÇÕES (unidade / rede) ==================== */

export interface AmortizacaoHist {
  id: string;
  lote_id: string | null;
  financiamento_id: string;
  contrato: string;
  unit_id: string;
  data_pagamento: string;
  valor_pago: number;
  parcelas_quitadas: number;
  desconto_juros_obtido: number;
  saldo_devedor_apos: number | null;
  notes: string | null;
}

/**
 * Amortizações de uma unidade (ou da rede, quando unitId = null), da mais
 * recente para a mais antiga. O agrupamento por lote acontece na tela.
 */
export const listAmortizacoesRede = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        unitId: z.string().nullable(),
        from: z.string().nullable().optional(),
        to: z.string().nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }): Promise<AmortizacaoHist[]> => {
    let cq = context.supabase.from("financiamentos").select("id,label,nro_contrato,unit_id");
    if (data.unitId) cq = cq.eq("unit_id", data.unitId);
    const { data: contratos, error: cErr } = await cq;
    if (cErr) throw new Error(cErr.message);
    if (!contratos?.length) return [];

    let q = context.supabase
      .from("financiamento_amortizacoes")
      .select(
        "id,lote_id,financiamento_id,data_pagamento,valor_pago,parcelas_quitadas,desconto_juros_obtido,saldo_devedor_apos,notes",
      )
      .in(
        "financiamento_id",
        contratos.map((c) => c.id),
      )
      .order("data_pagamento", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(2000);
    if (data.from) q = q.gte("data_pagamento", data.from);
    if (data.to) q = q.lte("data_pagamento", data.to);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    return (rows ?? []).map((r) => {
      const c = contratos.find((x) => x.id === r.financiamento_id)!;
      return {
        id: r.id,
        lote_id: r.lote_id ?? null,
        financiamento_id: r.financiamento_id,
        contrato: (c.label && c.label.trim()) || c.nro_contrato,
        unit_id: c.unit_id,
        data_pagamento: String(r.data_pagamento).slice(0, 10),
        valor_pago: Number(r.valor_pago) || 0,
        parcelas_quitadas: Number(r.parcelas_quitadas) || 0,
        desconto_juros_obtido: Number(r.desconto_juros_obtido) || 0,
        saldo_devedor_apos: r.saldo_devedor_apos === null ? null : Number(r.saldo_devedor_apos),
        notes: r.notes ?? null,
      };
    });
  });

/**
 * Contratos que tiveram amortização depois da última reimportação do cronograma.
 * Enquanto estiverem nessa lista, projeção e simulador trabalham com saldos defasados.
 */
export const contratosCronogramaDesatualizado = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<string[]> => {
    let cq = context.supabase
      .from("financiamentos")
      .select("id,cronograma_importado_em")
      .eq("status", "ativo");
    if (data.unitId) cq = cq.eq("unit_id", data.unitId);
    const { data: contratos, error } = await cq;
    if (error) throw new Error(error.message);
    if (!contratos?.length) return [];

    const { data: amorts, error: aErr } = await context.supabase
      .from("financiamento_amortizacoes")
      .select("financiamento_id, created_at")
      .in(
        "financiamento_id",
        contratos.map((c) => c.id),
      );
    if (aErr) throw new Error(aErr.message);

    const ultima = new Map<string, string>();
    for (const a of amorts ?? []) {
      const cur = ultima.get(a.financiamento_id);
      const at = String(a.created_at);
      if (!cur || at > cur) ultima.set(a.financiamento_id, at);
    }
    return contratos
      .filter((c) => {
        const a = ultima.get(c.id);
        if (!a) return false;
        const imp = c.cronograma_importado_em ? String(c.cronograma_importado_em) : null;
        return !imp || imp < a;
      })
      .map((c) => c.id);
  });

/* ==================== META MENSAL DE AMORTIZAÇÃO ==================== */

export const getMetaAmortizacao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<number> => {
    if (!data.unitId) {
      const { data: rows, error } = await context.supabase
        .from("amortizacao_metas")
        .select("valor_mensal");
      if (error) throw new Error(error.message);
      return (rows ?? []).reduce((s, r) => s + (Number(r.valor_mensal) || 0), 0);
    }
    const { data: row, error } = await context.supabase
      .from("amortizacao_metas")
      .select("valor_mensal")
      .eq("unit_id", data.unitId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Number(row?.valor_mensal ?? 0) || 0;
  });

export const setMetaAmortizacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ unitId: z.string().min(1), valorMensal: num.min(0) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("amortizacao_metas")
      .upsert(
        { unit_id: data.unitId, valor_mensal: data.valorMensal, updated_by: context.userId },
        { onConflict: "unit_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
