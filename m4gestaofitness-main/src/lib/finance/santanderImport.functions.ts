import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runFinanciamentoChecks } from "./financiamentoChecks";
import { trocarCronograma } from "./cronogramaSwap";

/* ============================ PARSE (servidor) ============================ */

export const parseSantanderPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ fileBase64: z.string().min(100) }).parse(i))
  .handler(async ({ data, context }) => {
    const { parseSantanderText, looksLikeScannedPdf } = await import("./santanderParser");
    const { extractText, getDocumentProxy } = await import("unpdf");

    const bin = Uint8Array.from(atob(data.fileBase64), (c) => c.charCodeAt(0));
    let texto = "";
    try {
      const pdf = await getDocumentProxy(bin);
      const res = await extractText(pdf, { mergePages: true });
      texto = Array.isArray(res.text) ? res.text.join("\n") : res.text;
    } catch {
      return {
        ok: false as const,
        motivo:
          "Não foi possível ler este arquivo como PDF. Salve o Documento Descritivo do Crédito direto do internet banking (opção 'Salvar como PDF').",
        texto: "",
      };
    }

    if (looksLikeScannedPdf(texto)) {
      return {
        ok: false as const,
        motivo:
          "Este PDF não tem camada de texto — parece ser uma foto ou digitalização do papel. Baixe o Documento Descritivo do Crédito direto do internet banking do Santander (imprimir → 'Salvar como PDF') em vez de fotografar o documento.",
        texto,
      };
    }

    const parsed = parseSantanderText(texto);
    const checks = runFinanciamentoChecks(
      {
        valor_liberado: parsed.header.valor_liberado ?? 0,
        valor_iof: parsed.header.valor_iof,
        valor_tac: parsed.header.valor_tac,
        premio_seguro: parsed.header.premio_seguro,
        juros_ajuste_carencia: parsed.header.juros_ajuste_carencia,
        valor_financiado: parsed.header.valor_financiado ?? 0,
        prazo_meses: parsed.header.prazo_meses ?? 0,
        saldo_devedor: parsed.header.saldo_devedor,
        taxa_am: parsed.header.taxa_am,
        data_ultimo_vencimento: parsed.header.data_ultimo_vencimento,
      },
      parsed.parcelas,
    );


    // Contrato já existente? (reimportação trimestral)
    let existente: {
      id: string;
      unit_id: string;
      label: string | null;
      titular_cnpj: string | null;
      saldo_devedor: number | null;
      saldo_devedor_em: string | null;
      data_ultimo_vencimento: string | null;
      virandoPagas: number;
      quitadasAntecipado: number[];
    } | null = null;

    if (parsed.header.nro_contrato) {
      const { data: rows } = await context.supabase
        .from("financiamentos")
        .select("id, unit_id, label, titular_cnpj, saldo_devedor, saldo_devedor_em, data_ultimo_vencimento")
        .eq("nro_contrato", parsed.header.nro_contrato)
        .limit(1);
      const cur = rows?.[0];
      if (cur) {
        const { data: ps } = await context.supabase
          .from("financiamento_parcelas")
          .select("nro, status")
          .eq("financiamento_id", cur.id);
        const antes = new Map((ps ?? []).map((p) => [p.nro, String(p.status)]));
        const virandoPagas = parsed.parcelas.filter(
          (p) => p.status === "paga" && antes.get(p.nro) === "a_pagar",
        ).length;
        const quitadasAntecipado = (ps ?? [])
          .filter((p) => String(p.status) === "quitada_antecipado")
          .map((p) => p.nro)
          .sort((a, b) => a - b);
        existente = {
          id: cur.id,
          unit_id: cur.unit_id,
          label: cur.label,
          titular_cnpj: cur.titular_cnpj,
          saldo_devedor: cur.saldo_devedor === null ? null : Number(cur.saldo_devedor),
          saldo_devedor_em: cur.saldo_devedor_em,
          data_ultimo_vencimento: cur.data_ultimo_vencimento,
          virandoPagas,
          quitadasAntecipado,
        };
      }
    }

    return {
      ok: true as const,
      header: parsed.header,
      parcelas: parsed.parcelas,
      warnings: parsed.warnings,
      totalDocumento: parsed.totalDocumento,
      checks,
      existente,
      texto,
    };
  });

/* ============================ GRAVAÇÃO ============================ */

const nStr = z.string().nullable().optional();
const nNum = z.number().finite().nullable().optional();

const headerInput = z.object({
  titular: z.string().min(1),
  nro_contrato: z.string().min(1),
  data_contratacao: nStr,
  data_liberacao: nStr,
  data_ultimo_vencimento: nStr,
  prazo_meses: z.number().int().positive(),
  valor_liberado: z.number(),
  valor_iof: z.number().default(0),
  valor_tac: z.number().default(0),
  premio_seguro: z.number().default(0),
  juros_ajuste_carencia: z.number().default(0),
  valor_financiado: z.number(),
  taxa_am: nNum,
  taxa_aa: nNum,
  cet_am: nNum,
  cet_aa: nNum,
  saldo_devedor: nNum,
  saldo_devedor_em: nStr,
  modalidade: nStr,
  conta_debito: nStr,
  agencia: nStr,
});

const parcelaIn = z.object({
  nro: z.number().int().positive(),
  vencimento: z.string().min(8),
  amortizacao: z.number(),
  encargos_remuneratorios: z.number(),
  valor_parcela: z.number(),
  encargos_moratorios: z.number().default(0),
  desconto_juros: z.number().default(0),
  saldo_atual: z.number().default(0),
  status: z.enum(["paga", "a_pagar"]),
  data_pagamento: nStr,
  total_pago: nNum,
});

export const commitSantanderImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        unitId: z.string().min(1),
        header: headerInput,
        parcelas: z.array(parcelaIn).min(1),
        pdfUrl: nStr,
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const h = data.header;

    // Reconferência no servidor: nada é gravado com conferência falhando.
    const checks = runFinanciamentoChecks(
      {
        valor_liberado: h.valor_liberado,
        valor_iof: h.valor_iof,
        valor_tac: h.valor_tac,
        premio_seguro: h.premio_seguro,
        juros_ajuste_carencia: h.juros_ajuste_carencia,
        valor_financiado: h.valor_financiado,
        prazo_meses: h.prazo_meses,
        saldo_devedor: h.saldo_devedor ?? 0,
        taxa_am: h.taxa_am,
        data_ultimo_vencimento: h.data_ultimo_vencimento,

      },
      data.parcelas,
    );
    if (!checks.allOk) {
      throw new Error(
        "Conferências não passaram — importação recusada: " +
          checks.results.filter((r) => !r.ok).map((r) => r.label).join("; "),
      );
    }

    const { data: existRows } = await context.supabase
      .from("financiamentos")
      .select("id, unit_id, label, titular_cnpj")
      .eq("nro_contrato", h.nro_contrato)
      .limit(1);
    const existente = existRows?.[0] ?? null;

    const payload = {
      unit_id: existente?.unit_id ?? data.unitId, // preserva a unidade já cadastrada
      titular: h.titular,
      titular_cnpj: existente?.titular_cnpj ?? null, // o PDF não traz o CNPJ
      label: existente?.label ?? null, // rótulo é do usuário
      banco: "Santander",
      nro_contrato: h.nro_contrato,
      modalidade: h.modalidade ?? null,
      conta_debito: h.conta_debito ?? null,
      agencia: h.agencia ?? null,
      data_contratacao: h.data_contratacao ?? null,
      data_liberacao: h.data_liberacao ?? null,
      data_ultimo_vencimento: h.data_ultimo_vencimento ?? null,
      prazo_meses: h.prazo_meses,
      valor_liberado: h.valor_liberado,
      valor_iof: h.valor_iof,
      valor_tac: h.valor_tac,
      premio_seguro: h.premio_seguro,
      juros_ajuste_carencia: h.juros_ajuste_carencia,
      valor_financiado: h.valor_financiado,
      taxa_am: h.taxa_am ?? null,
      taxa_aa: h.taxa_aa ?? null,
      cet_am: h.cet_am ?? null,
      cet_aa: h.cet_aa ?? null,
      saldo_devedor: h.saldo_devedor ?? null,
      saldo_devedor_em: h.saldo_devedor_em ?? null,
      pdf_url: data.pdfUrl ?? undefined,
      // Frescor do cronograma: sem isto, contratosCronogramaDesatualizado marca tudo.
      cronograma_importado_em: new Date().toISOString(),
      updated_by: context.userId,
    };

    let id = existente?.id ?? null;
    let statusAnterior = new Map<number, string>();

    if (id) {
      const { data: ps } = await context.supabase
        .from("financiamento_parcelas")
        .select("nro, status")
        .eq("financiamento_id", id);
      statusAnterior = new Map((ps ?? []).map((p) => [p.nro, String(p.status)]));
      const { error } = await context.supabase.from("financiamentos").update(payload).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data: ins, error } = await context.supabase
        .from("financiamentos")
        .insert({ ...payload, status: "ativo" })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      id = ins.id;
    }

    // Nunca rebaixar uma parcela quitada por amortização registrada.
    // A regra de negócio fica aqui, no TypeScript: as linhas vão prontas para o banco.
    const preservadas: number[] = [];
    const rows = data.parcelas.map((p) => {
      let status: string = p.status;
      if (statusAnterior.get(p.nro) === "quitada_antecipado" && p.status !== "paga") {
        status = "quitada_antecipado";
        preservadas.push(p.nro);
      }
      return { ...p, status };
    });

    // Apaga-e-insere numa transação só: nunca deixa o contrato sem cronograma.
    await trocarCronograma(context.supabase as never, id!, rows);


    return { ok: true, id: id!, novo: !existente, preservadas, checks };

  });
