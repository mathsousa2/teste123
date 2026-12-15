import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nomeDoImovel, type UsoImovel } from "@/lib/m4/imoveis";
import { erroDaEscada, lugaresDoImovel, nomeDaEscada, type Escada } from "@/lib/m4/areasUnidade";
import { elevadoresNoExtremo, erroDaArea, erroDasVagas, erroDoElevador, NIVEL_MAX, NIVEL_MIN, nomeDoElevador, proximoNumero, sugereOPadrao, tiposPadrao, type AreasDaUnidade, type AreaTipo, type Elevador } from "@/lib/m4/areasUnidade";

/**
 * Configurações › Unidades › <academia> › Áreas (0223). Só quem administra o M4: as tabelas têm RLS só-admin e a
 * escrita vai pela chave do servidor depois de `has_role admin` — o mesmo de unidades.functions.ts.
 * Nada se apaga: «Excluir» na tela deixa o andar ou a área inativos (o número de sala/depósito não volta a ser usado).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

const nomeOpc = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .transform((s) => (s && s.trim() ? s.trim() : null));

async function lerTipos(sb: Qualquer): Promise<AreaTipo[]> {
  const { data, error } = await sb
    .from("m4_area_tipos")
    .select("slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel, ativo, so_terreo, tem_vagas, tem_cobertura, usos")
    .order("ordem");
  if (error) throw new Error("Não consegui ler os tipos de área: " + error.message);
  return (data ?? []).map((t: Qualquer) => ({
    slug: t.slug,
    nome: t.nome,
    padrao: t.padrao,
    varias: t.varias,
    nomeSugerido: t.nome_sugerido,
    ordem: t.ordem,
    prefixoNumero: t.prefixo_numero,
    rotuloAcessivel: t.rotulo_acessivel,
    ativo: t.ativo !== false,
    soTerreo: t.so_terreo === true,
    temVagas: t.tem_vagas === true,
    temCobertura: t.tem_cobertura === true,
    usos: t.usos ?? ["academia", "outro"],
  }));
}

const vagasDe = (a: Qualquer) => ({ carro: a.vagas_carro, pne: a.vagas_pne, idoso: a.vagas_idoso, moto: a.vagas_moto, bicicleta: a.vagas_bicicleta });
const elevadorDe = (e: Qualquer): Elevador => ({ id: e.id, tipo: e.tipo, numero: e.numero, lado: e.lado, nivelDe: e.nivel_de, nivelAte: e.nivel_ate, semParada: e.sem_parada ?? [], nome: e.nome, imovelId: e.imovel_id ?? null });
const COLS_AREA = "id, andar_id, mezanino_id, tipo, nome, numero, acessivel, cobertura, vagas_carro, vagas_pne, vagas_idoso, vagas_moto, vagas_bicicleta, criado_em";
const COLS_ELEV = "id, tipo, numero, lado, nivel_de, nivel_ate, sem_parada, nome, imovel_id";
const COLS_ESC = "id, numero, nome, imovel_id, de_andar_id, de_mezanino_id, ate_andar_id, ate_mezanino_id, emergencia";
const escadaDe = (e: Qualquer): Escada => ({
  id: e.id,
  numero: e.numero,
  nome: e.nome,
  imovelId: e.imovel_id ?? null,
  emergencia: e.emergencia === true,
  de: { andarId: e.de_andar_id, mezaninoId: e.de_mezanino_id ?? null },
  ate: { andarId: e.ate_andar_id, mezaninoId: e.ate_mezanino_id ?? null },
});

/** O imóvel do andar e a categoria dele (null = unidade sem imóvel). Confere que é desta unidade e ativo. */
async function imovelDaUnidade(sb: Qualquer, unidadeId: string, imovelId: string | null): Promise<{ id: string; uso: string } | null> {
  if (!imovelId) return null;
  const { data, error } = await sb.from("m4_unidade_imoveis").select("id, uso").eq("id", imovelId).eq("unidade_id", unidadeId).eq("situacao", "ativo").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Este imóvel não é desta unidade, ou já saiu.");
  return data;
}

export const listarAreas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }): Promise<AreasDaUnidade> => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const [tipos, an, ar, mz, el, im, es] = await Promise.all([
      lerTipos(sb),
      sb.from("m4_unidade_andares").select("id, nivel, nome, imovel_id").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("m4_unidade_areas").select(COLS_AREA).eq("unidade_id", d.unidadeId).eq("ativa", true).order("criado_em"),
      sb.from("m4_unidade_mezaninos").select("id, andar_id, numero, nome, sobre").eq("unidade_id", d.unidadeId).eq("ativo", true).order("numero"),
      sb.from("m4_unidade_elevadores").select(COLS_ELEV).eq("unidade_id", d.unidadeId).eq("ativo", true).order("numero"),
      sb.from("m4_unidade_imoveis").select("id, uso, complemento_nome, mesmo_endereco_da_unidade").eq("unidade_id", d.unidadeId).eq("situacao", "ativo"),
      sb.from("m4_unidade_escadas").select(COLS_ESC).eq("unidade_id", d.unidadeId).eq("ativo", true).order("numero"),
    ]);
    if (es.error) throw new Error("Não consegui ler as escadas: " + es.error.message);
    if (im.error) throw new Error("Não consegui ler os imóveis: " + im.error.message);
    if (an.error) throw new Error("Não consegui ler os andares: " + an.error.message);
    if (ar.error) throw new Error("Não consegui ler as áreas: " + ar.error.message);
    if (mz.error) throw new Error("Não consegui ler os mezaninos: " + mz.error.message);
    if (el.error) throw new Error("Não consegui ler os elevadores: " + el.error.message);
    return {
      tipos,
      andares: (an.data ?? []).map((a: Qualquer) => ({ id: a.id, nivel: a.nivel, nome: a.nome, imovelId: a.imovel_id ?? null })),
      imoveis: (im.data ?? [])
        .map((i: Qualquer) => ({ id: i.id, uso: i.uso, nome: nomeDoImovel(i.uso as UsoImovel, i.complemento_nome), principal: i.mesmo_endereco_da_unidade === true }))
        .sort((a: Qualquer, b: Qualquer) => Number(b.principal) - Number(a.principal) || a.nome.localeCompare(b.nome, "pt-BR")),
      areas: (ar.data ?? []).map((a: Qualquer) => ({
        id: a.id,
        andarId: a.andar_id,
        mezaninoId: a.mezanino_id ?? null,
        tipo: a.tipo,
        nome: a.nome,
        numero: a.numero,
        acessivel: a.acessivel === true,
        cobertura: a.cobertura ?? null,
        vagas: vagasDe(a),
      })),
      mezaninos: (mz.data ?? []).map((m: Qualquer) => ({ id: m.id, andarId: m.andar_id, numero: m.numero, nome: m.nome, sobre: m.sobre ?? [] })),
      elevadores: (el.data ?? []).map(elevadorDe),
      escadas: (es.data ?? []).map(escadaDe),
    };
  });

/** Andar novo (id null) ou nome de um andar existente. Nível não muda depois de criado: troca = tirar e pôr outro. */
export const salvarAndar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ unidadeId: z.string().uuid(), id: z.string().uuid().nullable(), imovelId: z.string().uuid().nullable().default(null), nivel: z.number().int().min(NIVEL_MIN).max(NIVEL_MAX), nome: nomeOpc(40) })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    if (d.id) {
      const { error } = await sb.from("m4_unidade_andares").update({ nome: d.nome, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
      if (error) throw new Error(error.message);
      return { ok: true as const };
    }
    await imovelDaUnidade(sb, d.unidadeId, d.imovelId);
    const { error } = await sb.from("m4_unidade_andares").insert({ unidade_id: d.unidadeId, imovel_id: d.imovelId, nivel: d.nivel, nome: d.nome, criado_por: context.userId });
    if (error) throw new Error(error.code === "23505" ? "Este imóvel já tem esse andar." : error.message);
    return { ok: true as const };
  });

/** Tira o andar (fica inativo). Só sai vazio: as áreas dele saem antes, uma a uma, para ninguém perder área sem ver. */
export const tirarAndar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const [ar, mz, an, el] = await Promise.all([
      sb.from("m4_unidade_areas").select("id", { count: "exact", head: true }).eq("andar_id", d.id).eq("ativa", true),
      sb.from("m4_unidade_mezaninos").select("id", { count: "exact", head: true }).eq("andar_id", d.id).eq("ativo", true),
      sb.from("m4_unidade_andares").select("nivel, imovel_id").eq("id", d.id).eq("unidade_id", d.unidadeId).maybeSingle(),
      sb.from("m4_unidade_elevadores").select(COLS_ELEV).eq("unidade_id", d.unidadeId).eq("ativo", true),
    ]);
    const e1 = ar.error ?? mz.error ?? an.error ?? el.error;
    if (e1) throw new Error(e1.message);
    if (ar.count) throw new Error(`Este andar ainda tem ${ar.count} ${ar.count === 1 ? "área" : "áreas"}: tire ou mude de andar antes.`);
    if (mz.count) throw new Error("Este andar ainda tem mezanino: tire o mezanino antes.");
    const presos = an.data ? elevadoresNoExtremo(an.data.nivel, (el.data ?? []).map(elevadorDe).filter((e: Elevador) => e.imovelId === (an.data.imovel_id ?? null))) : [];
    if (presos.length) throw new Error(`${presos.map(nomeDoElevador).join(", ")} começa ou termina neste andar: mude o trecho antes.`);
    const esc = await sb.from("m4_unidade_escadas").select("numero, nome").eq("unidade_id", d.unidadeId).eq("ativo", true).or(`de_andar_id.eq.${d.id},ate_andar_id.eq.${d.id}`);
    if (esc.error) throw new Error(esc.error.message);
    if (esc.data?.length) throw new Error(`${esc.data.map(nomeDaEscada).join(", ")} chega neste andar: mude ou tire a escada antes.`);
    const { error } = await sb.from("m4_unidade_andares").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const vagasZ = z
  .object({
    carro: z.number().int().min(0).max(9999).nullable(),
    pne: z.number().int().min(0).max(9999).nullable(),
    idoso: z.number().int().min(0).max(9999).nullable(),
    moto: z.number().int().min(0).max(9999).nullable(),
    bicicleta: z.number().int().min(0).max(9999).nullable(),
  })
  .nullable()
  .default(null);

/**
 * Área nova (id null) ou mudança de andar/nome/PNE/cobertura/vagas. Pode ir dentro de um mezanino do mesmo andar
 * (0228). A regra «um por andar (ou por mezanino), salvo os que repetem; estacionamento externo só no Térreo» é a de
 * erroDaArea. Cobertura só para tipo com cobertura; vagas só para tipo com vagas.
 */
export const salvarArea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        id: z.string().uuid().nullable(),
        andarId: z.string().uuid(),
        mezaninoId: z.string().uuid().nullable().default(null),
        tipo: z.string().regex(/^[a-z0-9_]+$/),
        nome: nomeOpc(60),
        acessivel: z.boolean().default(false),
        cobertura: z.enum(["descoberta", "coberta", "parcial"]).nullable().default(null),
        vagas: vagasZ,
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    let outrasQ = sb.from("m4_unidade_areas").select("id, tipo, nome").eq("andar_id", d.andarId).eq("ativa", true);
    outrasQ = d.mezaninoId ? outrasQ.eq("mezanino_id", d.mezaninoId) : outrasQ.is("mezanino_id", null);
    const [tipos, andar, outras, mez] = await Promise.all([
      lerTipos(sb),
      sb.from("m4_unidade_andares").select("id, nivel, imovel_id").eq("id", d.andarId).eq("unidade_id", d.unidadeId).eq("ativo", true).maybeSingle(),
      outrasQ,
      d.mezaninoId
        ? sb.from("m4_unidade_mezaninos").select("id, andar_id").eq("id", d.mezaninoId).eq("unidade_id", d.unidadeId).eq("ativo", true).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    const e0 = andar.error ?? outras.error ?? mez.error;
    if (e0) throw new Error(e0.message);
    if (!andar.data) throw new Error("Este andar não é desta unidade, ou já saiu.");
    if (d.mezaninoId && (!mez.data || mez.data.andar_id !== d.andarId)) throw new Error("Este mezanino não é deste andar, ou já saiu.");
    const imovel = await imovelDaUnidade(sb, d.unidadeId, andar.data.imovel_id ?? null);
    const lugar = { nivel: andar.data.nivel as number, noMezanino: !!d.mezaninoId, uso: imovel?.uso ?? null };
    const erro = erroDaArea({ tipo: d.tipo, nome: d.nome }, (outras.data ?? []).filter((o: Qualquer) => o.id !== d.id), tipos, lugar);
    if (erro) throw new Error(erro);
    const tp = tipos.find((t) => t.slug === d.tipo)!;
    if (!d.id && !tp.ativo) throw new Error(`${tp.nome} não entra mais como área.`);
    if (d.acessivel && !tp.rotuloAcessivel) throw new Error("Este tipo de área não leva a marca acessível/PNE.");
    if (d.cobertura && !tp.temCobertura) throw new Error("Este tipo de área não tem cobertura.");
    if (d.vagas && !tp.temVagas) throw new Error("Este tipo de área não tem vagas.");
    if (d.vagas) {
      const ev = erroDasVagas(d.vagas);
      if (ev) throw new Error(ev);
    }
    const extra = {
      cobertura: tp.temCobertura ? d.cobertura : null,
      vagas_carro: d.vagas?.carro ?? null,
      vagas_pne: d.vagas?.pne ?? null,
      vagas_idoso: d.vagas?.idoso ?? null,
      vagas_moto: d.vagas?.moto ?? null,
      vagas_bicicleta: d.vagas?.bicicleta ?? null,
    };
    const agora = new Date().toISOString();
    if (d.id) {
      const r = await sb
        .from("m4_unidade_areas")
        .update({ andar_id: d.andarId, mezanino_id: d.mezaninoId, nome: d.nome, acessivel: d.acessivel, ...extra, atualizado_em: agora })
        .eq("id", d.id)
        .eq("unidade_id", d.unidadeId);
      if (r.error) throw new Error(r.error.message);
      return { ok: true as const };
    }
    // Sala, depósito, estacionamento…: número por unidade e tipo, contando também as excluídas — nunca reaproveita (0224).
    let numero: number | null = null;
    if (tp.varias) {
      const { data: ja, error: e } = await sb.from("m4_unidade_areas").select("numero").eq("unidade_id", d.unidadeId).eq("tipo", d.tipo);
      if (e) throw new Error(e.message);
      numero = proximoNumero((ja ?? []).map((x: Qualquer) => x.numero));
    }
    const r = await sb.from("m4_unidade_areas").insert({
      unidade_id: d.unidadeId,
      andar_id: d.andarId,
      mezanino_id: d.mezaninoId,
      tipo: d.tipo,
      nome: d.nome,
      numero,
      acessivel: d.acessivel,
      ...extra,
      criado_por: context.userId,
    }).select("id").single();
    if (r.error) throw new Error(r.error.message);
    // id da área nova: a Planta cria a área e liga a forma no mesmo clique (0241, «Criar Escada e usar»)
    return { ok: true as const, id: r.data.id as string };
  });

export const tirarArea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const { error } = await sb.from("m4_unidade_areas").update({ ativa: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Academia de um andar só, com o andar vazio: acrescenta as áreas padrão nele (Gustavo 11/12: sugerir só nesse caso). */
export const acrescentarPadrao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), imovelId: z.string().uuid().nullable().default(null) }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const imovel = await imovelDaUnidade(sb, d.unidadeId, d.imovelId);
    if (imovel && imovel.uso !== "academia") throw new Error("A sugestão de áreas é só para imóvel de academia.");
    let anQ = sb.from("m4_unidade_andares").select("id, nivel, nome").eq("unidade_id", d.unidadeId).eq("ativo", true);
    anQ = d.imovelId ? anQ.eq("imovel_id", d.imovelId) : anQ.is("imovel_id", null);
    const [an, ar, todos] = await Promise.all([
      anQ,
      sb.from("m4_unidade_areas").select("andar_id").eq("unidade_id", d.unidadeId).eq("ativa", true),
      lerTipos(sb),
    ]);
    if (an.error || ar.error) throw new Error((an.error ?? ar.error).message);
    const andares = an.data ?? [];
    if (!sugereOPadrao(andares, (ar.data ?? []).map((x: Qualquer) => ({ andarId: x.andar_id }))))
      throw new Error("O padrão só entra numa academia de um andar só, com o andar ainda vazio.");
    const tipos = tiposPadrao(todos);
    const { error } = await sb.from("m4_unidade_areas").insert(tipos.map((t) => ({ unidade_id: d.unidadeId, andar_id: andares[0].id, tipo: t.slug, criado_por: context.userId })));
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Mezanino novo (id null) num andar, ou nome / «fica sobre» de um existente (0228). Número por unidade, nunca reaproveita. */
export const salvarMezanino = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        id: z.string().uuid().nullable(),
        andarId: z.string().uuid(),
        nome: nomeOpc(40),
        sobre: z.array(z.string().regex(/^[a-z0-9_]+$/)).max(40).default([]),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const [tipos, andar] = await Promise.all([
      lerTipos(sb),
      sb.from("m4_unidade_andares").select("id").eq("id", d.andarId).eq("unidade_id", d.unidadeId).eq("ativo", true).maybeSingle(),
    ]);
    if (andar.error) throw new Error(andar.error.message);
    if (!andar.data) throw new Error("Este andar não é desta unidade, ou já saiu.");
    const sobre = [...new Set(d.sobre)];
    if (sobre.some((s) => !tipos.some((t) => t.slug === s))) throw new Error("Tipo de área desconhecido em «fica sobre».");
    const agora = new Date().toISOString();
    if (d.id) {
      const r = await sb.from("m4_unidade_mezaninos").update({ nome: d.nome, sobre, atualizado_em: agora }).eq("id", d.id).eq("unidade_id", d.unidadeId);
      if (r.error) throw new Error(r.error.message);
      return { ok: true as const };
    }
    const { data: ja, error: e } = await sb.from("m4_unidade_mezaninos").select("numero").eq("unidade_id", d.unidadeId);
    if (e) throw new Error(e.message);
    const r = await sb.from("m4_unidade_mezaninos").insert({
      unidade_id: d.unidadeId,
      andar_id: d.andarId,
      numero: proximoNumero((ja ?? []).map((x: Qualquer) => x.numero)),
      nome: d.nome,
      sobre,
      criado_por: context.userId,
    });
    if (r.error) throw new Error(r.error.message);
    return { ok: true as const };
  });

/** Tira o mezanino (fica inativo). Só sai vazio, como o andar. */
export const tirarMezanino = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const { count, error: e1 } = await sb.from("m4_unidade_areas").select("id", { count: "exact", head: true }).eq("mezanino_id", d.id).eq("ativa", true);
    if (e1) throw new Error(e1.message);
    if (count) throw new Error(`Este mezanino ainda tem ${count} ${count === 1 ? "área" : "áreas"}: tire antes.`);
    const esc = await sb.from("m4_unidade_escadas").select("numero, nome").eq("unidade_id", d.unidadeId).eq("ativo", true).or(`de_mezanino_id.eq.${d.id},ate_mezanino_id.eq.${d.id}`);
    if (esc.error) throw new Error(esc.error.message);
    if (esc.data?.length) throw new Error(`${esc.data.map(nomeDaEscada).join(", ")} chega neste mezanino: mude ou tire a escada antes.`);
    const { error } = await sb.from("m4_unidade_mezaninos").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Elevador ou plataforma novo (id null) ou mudança de lado, trecho, paradas e nome (0228). O tipo não muda depois de criado. */
export const salvarElevador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        id: z.string().uuid().nullable(),
        imovelId: z.string().uuid().nullable().default(null),
        tipo: z.enum(["elevador", "plataforma"]),
        lado: z.enum(["interno", "externo"]),
        nivelDe: z.number().int().min(NIVEL_MIN).max(NIVEL_MAX),
        nivelAte: z.number().int().min(NIVEL_MIN).max(NIVEL_MAX),
        semParada: z.array(z.number().int().min(NIVEL_MIN).max(NIVEL_MAX)).max(40).default([]),
        nome: nomeOpc(40),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    await imovelDaUnidade(sb, d.unidadeId, d.imovelId);
    let anQ = sb.from("m4_unidade_andares").select("nivel").eq("unidade_id", d.unidadeId).eq("ativo", true);
    anQ = d.imovelId ? anQ.eq("imovel_id", d.imovelId) : anQ.is("imovel_id", null);
    const an = await anQ;
    if (an.error) throw new Error(an.error.message);
    const erro = erroDoElevador(d, (an.data ?? []).map((x: Qualquer) => x.nivel));
    if (erro) throw new Error(erro);
    // As pontas sempre param; só o meio pode ser desmarcado.
    const semParada = [...new Set(d.semParada)].filter((n) => n > d.nivelDe && n < d.nivelAte);
    const campos = { lado: d.lado, nivel_de: d.nivelDe, nivel_ate: d.nivelAte, sem_parada: semParada, nome: d.nome };
    if (d.id) {
      const r = await sb.from("m4_unidade_elevadores").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
      if (r.error) throw new Error(r.error.message);
      return { ok: true as const };
    }
    const { data: ja, error: e } = await sb.from("m4_unidade_elevadores").select("numero").eq("unidade_id", d.unidadeId).eq("tipo", d.tipo);
    if (e) throw new Error(e.message);
    const r = await sb.from("m4_unidade_elevadores").insert({
      unidade_id: d.unidadeId,
      imovel_id: d.imovelId,
      tipo: d.tipo,
      numero: proximoNumero((ja ?? []).map((x: Qualquer) => x.numero)),
      ...campos,
      criado_por: context.userId,
    });
    if (r.error) throw new Error(r.error.message);
    return { ok: true as const };
  });

export const tirarElevador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const { error } = await sb.from("m4_unidade_elevadores").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const lugarZ = z.object({ andarId: z.string().uuid(), mezaninoId: z.string().uuid().nullable() });

/** Escada nova (id null) ou mudança de pontas e nome (0230). Cada ponta é um andar ou um mezanino do MESMO imóvel. */
export const salvarEscada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        id: z.string().uuid().nullable(),
        imovelId: z.string().uuid().nullable().default(null),
        de: lugarZ,
        ate: lugarZ,
        nome: nomeOpc(40),
        emergencia: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    await imovelDaUnidade(sb, d.unidadeId, d.imovelId);
    let anQ = sb.from("m4_unidade_andares").select("id, nivel, nome, imovel_id").eq("unidade_id", d.unidadeId).eq("ativo", true);
    anQ = d.imovelId ? anQ.eq("imovel_id", d.imovelId) : anQ.is("imovel_id", null);
    const [an, mz] = await Promise.all([anQ, sb.from("m4_unidade_mezaninos").select("id, andar_id, numero, nome").eq("unidade_id", d.unidadeId).eq("ativo", true)]);
    const e0 = an.error ?? mz.error;
    if (e0) throw new Error(e0.message);
    const andares = (an.data ?? []).map((a: Qualquer) => ({ id: a.id, nivel: a.nivel, nome: a.nome, imovelId: a.imovel_id ?? null }));
    const mezaninos = (mz.data ?? []).map((m: Qualquer) => ({ id: m.id, andarId: m.andar_id, numero: m.numero, nome: m.nome, sobre: [] }));
    const erro = erroDaEscada(d, lugaresDoImovel({ andares, mezaninos }));
    if (erro) throw new Error(erro);
    const campos = {
      nome: d.nome,
      emergencia: d.emergencia,
      de_andar_id: d.de.andarId,
      de_mezanino_id: d.de.mezaninoId,
      ate_andar_id: d.ate.andarId,
      ate_mezanino_id: d.ate.mezaninoId,
    };
    if (d.id) {
      const r = await sb.from("m4_unidade_escadas").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
      if (r.error) throw new Error(r.error.message);
      return { ok: true as const };
    }
    const { data: ja, error: e } = await sb.from("m4_unidade_escadas").select("numero").eq("unidade_id", d.unidadeId);
    if (e) throw new Error(e.message);
    const r = await sb.from("m4_unidade_escadas").insert({
      unidade_id: d.unidadeId,
      imovel_id: d.imovelId,
      numero: proximoNumero((ja ?? []).map((x: Qualquer) => x.numero)),
      ...campos,
      criado_por: context.userId,
    });
    if (r.error) throw new Error(r.error.message);
    return { ok: true as const };
  });

export const tirarEscada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const { error } = await sb.from("m4_unidade_escadas").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("unidade_id", d.unidadeId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
