import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TIPOS_CLAUSULA, UNIDADES_VALOR, erroDaClausula, erroDoPeriodo } from "@/lib/folha/regimes";
import type { ClausulaTela } from "@/lib/folha/regimes.functions";
import { UFS } from "@/lib/folha/convencoes";

/**
 * Convenções coletivas — LISTA ÚNICA DA PLATAFORMA (D-57, 0284). Configurações › Convenções coletivas.
 * - A convenção é dado público e ESTADUAL: guardada uma vez (empresa vazia), com o estado onde vale.
 * - Cada convenção diz quais CARGOS a seguem; a folha escolhe pelo cargo da pessoa e pelo estado da academia.
 * - Ler: qualquer conta aprovada. Escrever: quem administra a plataforma — pela própria sessão (a RLS repete), para o
 *   gatilho da 0283 gravar quem conferiu. Nada se apaga: desligar um cargo grava a data.
 * - O PDF vai do navegador direto ao depósito privado `convencoes-coletivas` (URL assinada); a M4 lê e PROPÕE;
 *   a pessoa corrige e salva («a conferir»); outra ação, de pessoa, marca «conferida».
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
async function servidor(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}
const DEPOSITO = "convencoes-coletivas";
const PASTA = "plataforma";
const num = (v: unknown) => (v == null ? null : Number(v));
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const caminho = z.string().regex(/^plataforma\/convencao-\d+\.pdf$/);
const uf = z.enum(UFS);

async function souAdmin(supabase: Qualquer, uid: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  if (error) throw new Error("Não consegui conferir sua permissão: " + error.message);
  return data === true;
}
async function exigirAdmin(context: Qualquer) {
  if (!(await souAdmin(context.supabase, context.userId))) throw new Error("Só quem administra a plataforma mexe nas convenções.");
}

export interface CargoDaConvencao {
  /** id da ligação (para desligar). */
  id: string;
  cargo: string;
  nome: string;
}
export interface ConvencaoDaLista {
  id: string;
  uf: string | null;
  nome: string;
  sindicatoLaboral: string | null;
  sindicatoPatronal: string | null;
  registroMte: string | null;
  dataBaseMes: number | null;
  desde: string;
  ate: string | null;
  clausulas: ClausulaTela[];
  cargos: CargoDaConvencao[];
  arquivoPdf: boolean;
  conferidaEm: string | null;
  conferidaPorNome: string | null;
  lidaPelaIa: boolean;
  custoLeituraUsd: number | null;
}
export interface ListaConvencoes {
  podeEditar: boolean;
  convencoes: ConvencaoDaLista[];
  /** Todos os cargos da plataforma (para ligar). */
  cargos: { key: string; nome: string }[];
  /** Estados onde há academia cadastrada (para mostrar o que falta). */
  ufsComAcademia: string[];
}

export const listarConvencoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ListaConvencoes> => {
    const sb = context.supabase as Qualquer;
    const [conv, cargos, adm] = await Promise.all([
      sb.from("m4_convencoes").select("*").is("empresa_id", null).order("uf").order("vigente_desde", { ascending: false }),
      sb.from("m4_cargos").select("key, nome, ordem").order("ordem"),
      souAdmin(sb, context.userId),
    ]);
    if (conv.error) throw new Error("Não consegui ler as convenções: " + conv.error.message);
    if (cargos.error) throw new Error("Não consegui ler os cargos: " + cargos.error.message);
    const convs = (conv.data ?? []) as Qualquer[];
    const ids = convs.map((c) => c.id);
    const [cla, lig] = ids.length
      ? await Promise.all([
          sb.from("m4_convencao_clausulas").select("*").in("convencao_id", ids).order("criado_em"),
          sb.from("m4_convencao_cargos").select("id, convencao_id, cargo").in("convencao_id", ids).is("desligado_em", null).order("criado_em"),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
        ];
    if (cla.error) throw new Error("Não consegui ler as cláusulas: " + cla.error.message);
    if (lig.error) throw new Error("Não consegui ler os cargos das convenções: " + lig.error.message);
    const nomeCargo = new Map(((cargos.data ?? []) as Qualquer[]).map((c) => [c.key, c.nome]));
    const quem = [...new Set(convs.map((c) => c.conferida_por).filter(Boolean))] as string[];
    let nomes = new Map<string, string>();
    if (quem.length) {
      const p = await (await servidor()).from("profiles").select("id, display_name").in("id", quem);
      if (p.error) throw new Error("Não consegui ler quem conferiu: " + p.error.message);
      nomes = new Map(((p.data ?? []) as Qualquer[]).map((x) => [x.id, x.display_name ?? "alguém sem nome"]));
    }
    const un = await (await servidor()).from("m4_unidades").select("uf");
    if (un.error) throw new Error("Não consegui ler o estado das academias: " + un.error.message);
    const ufsComAcademia = [...new Set(((un.data ?? []) as Qualquer[]).map((u) => u.uf).filter((x) => typeof x === "string" && /^[A-Z]{2}$/.test(x)))].sort() as string[];
    return {
      podeEditar: adm,
      ufsComAcademia,
      cargos: ((cargos.data ?? []) as Qualquer[]).map((c) => ({ key: c.key, nome: c.nome })),
      convencoes: convs.map((c) => ({
        id: c.id,
        uf: c.uf,
        nome: c.nome,
        sindicatoLaboral: c.sindicato_laboral,
        sindicatoPatronal: c.sindicato_patronal,
        registroMte: c.registro_mte,
        dataBaseMes: c.data_base_mes,
        desde: c.vigente_desde,
        ate: c.vigente_ate,
        clausulas: ((cla.data ?? []) as Qualquer[])
          .filter((x) => x.convencao_id === c.id)
          .map((x) => ({ id: x.id, tipo: x.tipo, descricao: x.descricao, cargo: x.cargo, valor: num(x.valor), percentual: num(x.percentual), unidade: x.unidade, clausula: x.clausula })),
        cargos: ((lig.data ?? []) as Qualquer[]).filter((x) => x.convencao_id === c.id).map((x) => ({ id: x.id, cargo: x.cargo, nome: nomeCargo.get(x.cargo) ?? x.cargo })),
        arquivoPdf: !!c.arquivo_pdf,
        conferidaEm: c.conferida_em,
        conferidaPorNome: c.conferida_por ? (nomes.get(c.conferida_por) ?? "alguém") : null,
        lidaPelaIa: !!c.lida_pela_ia,
        custoLeituraUsd: num(c.lida_pela_ia?.custoUsd),
      })),
    };
  });

/** Envio do PDF direto ao depósito privado (arquivo grande não cabe numa função). */
export const prepararPdfConvencao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const path = `${PASTA}/convencao-${Date.now()}.pdf`;
    const { data: up, error } = await (await servidor()).storage.from(DEPOSITO).createSignedUploadUrl(path);
    if (error || !up?.token) throw new Error(error?.message ?? "Não consegui preparar o envio.");
    return { path, token: up.token as string };
  });

/** A M4 lê o PDF enviado e devolve a proposta (JSON em texto). Nada é gravado aqui. */
export const lerPdfConvencao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ path: caminho }))
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const baixado = await (await servidor()).storage.from(DEPOSITO).download(d.path);
    if (baixado.error || !baixado.data) throw new Error("Não achei o PDF enviado: " + (baixado.error?.message ?? "vazio"));
    const bytes = new Uint8Array(await baixado.data.arrayBuffer());
    if (bytes.length < 5 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("O arquivo enviado não é um PDF.");
    const { lerConvencaoComIa } = await import("./convencaoPdf.server");
    const leitura = await lerConvencaoComIa(bytes);
    return { json: JSON.stringify(leitura) };
  });

const Clausula = z.object({
  tipo: z.enum(TIPOS_CLAUSULA),
  descricao: z.string().max(500),
  cargo: z.string().max(120).nullable(),
  valor: z.number().nullable(),
  percentual: z.number().nullable(),
  unidade: z.enum(UNIDADES_VALOR).nullable(),
  clausula: z.string().max(40).nullable(),
});

/** Salvar a convenção (corrigida pela pessoa), com o estado e os cargos que a seguem. Entra «a conferir». */
export const salvarConvencao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      path: caminho.nullable(),
      lidaJson: z.string().max(200_000).nullable(),
      uf,
      nome: z.string().min(1).max(200),
      sindicatoLaboral: z.string().max(200).nullable(),
      sindicatoPatronal: z.string().max(200).nullable(),
      registroMte: z.string().max(60).nullable(),
      dataBaseMes: z.number().int().min(1).max(12).nullable(),
      desde: dia,
      ate: dia.nullable(),
      cargos: z.array(z.string().max(60)).max(60),
      clausulas: z.array(Clausula).max(200),
    }),
  )
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const erro = erroDoPeriodo(d);
    if (erro) throw new Error(erro);
    for (const c of d.clausulas) {
      const e = erroDaClausula(c);
      if (e) throw new Error(`Cláusula ${c.clausula ?? c.descricao}: ${e}`);
    }
    let lida: Qualquer = null;
    if (d.lidaJson) {
      try {
        lida = JSON.parse(d.lidaJson);
      } catch {
        throw new Error("A leitura da IA chegou corrompida. Leia o PDF de novo.");
      }
    }
    const sb = context.supabase as Qualquer;
    const ins = await sb
      .from("m4_convencoes")
      .insert({
        empresa_id: null,
        uf: d.uf,
        nome: d.nome.trim(),
        sindicato_laboral: d.sindicatoLaboral?.trim() || null,
        sindicato_patronal: d.sindicatoPatronal?.trim() || null,
        registro_mte: d.registroMte?.trim() || null,
        data_base_mes: d.dataBaseMes,
        vigente_desde: d.desde,
        vigente_ate: d.ate,
        arquivo_pdf: d.path,
        lida_pela_ia: lida ? { proposta: lida.proposta, ...lida.lida } : null,
        lida_em: lida ? new Date().toISOString() : null,
        criado_por: context.userId,
      })
      .select("id")
      .single();
    if (ins.error) throw new Error("Não consegui gravar a convenção: " + ins.error.message);
    const id = ins.data.id as string;
    if (d.clausulas.length) {
      const c = await sb.from("m4_convencao_clausulas").insert(
        d.clausulas.map((x) => ({
          convencao_id: id,
          tipo: x.tipo,
          descricao: x.descricao.trim(),
          cargo: x.cargo?.trim() || null,
          valor: x.valor,
          percentual: x.percentual,
          unidade: x.unidade,
          clausula: x.clausula?.trim() || null,
          criado_por: context.userId,
        })),
      );
      if (c.error) throw new Error("A convenção foi gravada, mas as cláusulas não: " + c.error.message + ". Acrescente-as na lista.");
    }
    const cargos = [...new Set(d.cargos)];
    if (cargos.length) {
      const l = await sb.from("m4_convencao_cargos").insert(cargos.map((cargo) => ({ convencao_id: id, cargo, criado_por: context.userId })));
      if (l.error) throw new Error("A convenção foi gravada, mas não consegui ligar os cargos: " + l.error.message + ". Ligue-os na lista.");
    }
    return { id };
  });

/** Ligar um cargo a uma convenção. */
export const ligarCargo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ convencaoId: z.string().uuid(), cargo: z.string().min(1).max(60) }))
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const { error } = await (context.supabase as Qualquer).from("m4_convencao_cargos").insert({ convencao_id: d.convencaoId, cargo: d.cargo, criado_por: context.userId });
    if (error) throw new Error(error.message.includes("m4_convencao_cargos_unico") ? "Este cargo já segue esta convenção." : "Não consegui ligar: " + error.message);
    return { ok: true };
  });

/** Desligar um cargo: não apaga, grava a data. */
export const desligarCargo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const { data, error } = await (context.supabase as Qualquer).from("m4_convencao_cargos").update({ desligado_em: new Date().toISOString() }).eq("id", d.id).is("desligado_em", null).select("id");
    if (error) throw new Error("Não consegui desligar: " + error.message);
    if (!data?.length) throw new Error("Este cargo já estava desligado.");
    return { ok: true };
  });

/** «Conferida»: ato de pessoa. O gatilho da 0283 grava quem foi (pela sessão) — o servidor não escolhe o nome. */
export const conferirConvencao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ convencaoId: z.string().uuid() }))
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase as Qualquer;
    const c = await sb.from("m4_convencoes").select("conferida_em").eq("id", d.convencaoId).is("empresa_id", null).maybeSingle();
    if (c.error || !c.data) throw new Error("Não achei a convenção.");
    if (c.data.conferida_em) return { ok: true };
    const { error } = await sb.from("m4_convencoes").update({ conferida_em: new Date().toISOString() }).eq("id", d.convencaoId);
    if (error) throw new Error("Não consegui marcar como conferida: " + error.message);
    return { ok: true };
  });

/** Abrir o PDF: qualquer conta aprovada (a leitura pela sessão prova). Link de 10 minutos. */
export const abrirPdfConvencao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ convencaoId: z.string().uuid() }))
  .handler(async ({ data: d, context }) => {
    const c = await (context.supabase as Qualquer).from("m4_convencoes").select("arquivo_pdf").eq("id", d.convencaoId).maybeSingle();
    if (c.error) throw new Error("Não consegui ler a convenção: " + c.error.message);
    if (!c.data?.arquivo_pdf) throw new Error("Esta convenção não tem PDF.");
    const { data: url, error } = await (await servidor()).storage.from(DEPOSITO).createSignedUrl(c.data.arquivo_pdf, 600);
    if (error || !url?.signedUrl) throw new Error(error?.message ?? "Não consegui abrir o PDF.");
    return { url: url.signedUrl as string };
  });

/** Acrescentar uma cláusula a uma convenção já salva (a conferência cai sozinha). */
export const acrescentarClausula = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(Clausula.extend({ convencaoId: z.string().uuid() }))
  .handler(async ({ data: d, context }) => {
    await exigirAdmin(context);
    const erro = erroDaClausula(d);
    if (erro) throw new Error(erro);
    const { error } = await (context.supabase as Qualquer).from("m4_convencao_clausulas").insert({
      convencao_id: d.convencaoId,
      tipo: d.tipo,
      descricao: d.descricao.trim(),
      cargo: d.cargo?.trim() || null,
      valor: d.valor,
      percentual: d.percentual,
      unidade: d.unidade,
      clausula: d.clausula?.trim() || null,
      criado_por: context.userId,
    });
    if (error) throw new Error("Não consegui gravar: " + error.message);
    return { ok: true };
  });
