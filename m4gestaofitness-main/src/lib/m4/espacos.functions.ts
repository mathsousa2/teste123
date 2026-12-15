import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { erroDoEspaco, proximoNumeroDoEspaco, type Aquecimento, type Espaco, type EspacoTipo } from "@/lib/m4/espacos";

/**
 * Espaços de vestiário/banheiro (0246). Só quem administra o M4: RLS só-admin para ler, escrita pela chave do servidor
 * depois de `has_role admin` (o mesmo de areasUnidade.functions.ts). Nada se apaga: «Excluir» deixa ativo = false e o
 * número do espaço não volta.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

const tipoDe = (t: Qualquer): EspacoTipo => ({
  slug: t.slug, nome: t.nome, prefixo: t.prefixo, forma: t.forma, aceitaPne: t.aceita_pne, kit: t.kit ?? [], kitPne: t.kit_pne ?? [],
  escolha: t.escolha ?? null, variantes: t.variantes ?? [], areas: t.areas ?? [], ordem: t.ordem,
});
const espacoDe = (e: Qualquer): Espaco & { ativo: boolean } => ({
  id: e.id, areaId: e.area_id, tipo: e.tipo, numero: e.numero, pne: e.pne, variante: e.variante, escolha: e.escolha,
  formato: e.formato, cubas: e.cubas, ralos: e.ralos, extras: e.extras ?? {}, portas: e.portas, comecaEm: e.comeca_em,
  fechadura: e.fechadura, acessos: e.acessos ?? [], pneConferidoEm: e.pne_conferido_em, pneConferidoPor: e.pne_conferido_por,
  ativo: e.ativo,
});

async function lerTipos(sb: Qualquer): Promise<EspacoTipo[]> {
  const { data, error } = await sb.from("m4_espaco_tipos").select("*").eq("ativo", true).order("ordem");
  if (error) throw new Error("Não consegui ler os tipos de espaço: " + error.message);
  return (data ?? []).map(tipoDe);
}

async function areaDaUnidade(sb: Qualquer, unidadeId: string, areaId: string) {
  const { data, error } = await sb.from("m4_unidade_areas").select("id, tipo, aquecimento").eq("id", areaId).eq("unidade_id", unidadeId).eq("ativa", true).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Esta área não é desta unidade, ou já saiu.");
  return data as { id: string; tipo: string; aquecimento: Aquecimento | null };
}

const alvo = z.object({ unidadeId: z.string().uuid(), areaId: z.string().uuid() });

export const listarEspacos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => alvo.parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const [tipos, area, esp] = await Promise.all([
      lerTipos(sb),
      areaDaUnidade(sb, d.unidadeId, d.areaId),
      sb.from("m4_area_espacos").select("*").eq("area_id", d.areaId).order("numero"),
    ]);
    if (esp.error) throw new Error("Não consegui ler os espaços: " + esp.error.message);
    const todos: (Espaco & { ativo: boolean })[] = (esp.data ?? []).map(espacoDe);
    return {
      tipos: tipos.filter((t) => t.areas.includes(area.tipo)),
      tipoArea: area.tipo,
      aquecimento: area.aquecimento,
      espacos: todos.filter((e) => e.ativo),
      /** Os números já usados (ativos e que saíram), para o próximo nunca repetir. */
      usados: todos.map((e) => ({ tipo: e.tipo, numero: e.numero })),
    };
  });

const espacoZ = z.object({
  id: z.string().uuid().nullable(),
  tipo: z.string().regex(/^[a-z_]+$/),
  pne: z.boolean(),
  variante: z.string().max(60).nullable(),
  escolha: z.string().max(60).nullable(),
  formato: z.enum(["individuais", "coletiva"]).nullable(),
  cubas: z.number().int().min(0).max(60).nullable(),
  ralos: z.number().int().min(0).max(60).nullable(),
  extras: z.record(z.string().max(40), z.number().int().min(0).max(60)),
  portas: z.number().int().min(0).max(500).nullable(),
  comecaEm: z.number().int().min(1).max(9999).nullable(),
  fechadura: z.enum(["cadeado", "chave", "eletronica"]).nullable(),
  acessos: z.array(z.enum(["Facial", "Digital", "Senha", "Cartão"])).max(4),
  pneConferidoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  pneConferidoPor: z.string().max(120).nullable().transform((s) => (s && s.trim() ? s.trim() : null)),
});

export const salvarEspaco = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => alvo.extend({ espaco: espacoZ }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const [tipos, area] = await Promise.all([lerTipos(sb), areaDaUnidade(sb, d.unidadeId, d.areaId)]);
    const t = tipos.find((x) => x.slug === d.espaco.tipo);
    if (!t) throw new Error("Tipo de espaço desconhecido.");
    const e = { ...d.espaco, id: d.espaco.id ?? "", areaId: d.areaId, numero: 1 };
    const erro = erroDoEspaco(e, t, area.tipo);
    if (erro) throw new Error(erro);
    const campos = {
      pne: e.pne, variante: e.variante, escolha: t.escolha?.da_area ? null : e.escolha, formato: e.formato, cubas: e.cubas,
      ralos: e.ralos, extras: e.extras, portas: e.portas, comeca_em: e.comecaEm, fechadura: e.fechadura, acessos: e.acessos,
      pne_conferido_em: e.pne ? e.pneConferidoEm : null, pne_conferido_por: e.pne ? e.pneConferidoPor : null,
      atualizado_em: new Date().toISOString(),
    };
    if (d.espaco.id) {
      const { data: r, error } = await sb.from("m4_area_espacos").update(campos).eq("id", d.espaco.id).eq("area_id", d.areaId).eq("tipo", t.slug).eq("ativo", true).select("id").maybeSingle();
      if (error) throw new Error(error.message);
      if (!r) throw new Error("Este espaço já saiu ou não é desta área.");
      return { id: r.id as string };
    }
    const { data: usados, error: eu } = await sb.from("m4_area_espacos").select("tipo, numero").eq("area_id", d.areaId).eq("tipo", t.slug);
    if (eu) throw new Error(eu.message);
    const numero = proximoNumeroDoEspaco(t.slug, usados ?? []);
    const { data: r, error } = await sb
      .from("m4_area_espacos")
      .insert({ ...campos, area_id: d.areaId, tipo: t.slug, numero, criado_por: context.userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: r.id as string };
  });

export const tirarEspaco = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => alvo.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    await areaDaUnidade(sb, d.unidadeId, d.areaId);
    const { error } = await sb.from("m4_area_espacos").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id).eq("area_id", d.areaId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Provisório: o aquecimento de água fica na área até Imóveis › Instalações existir. */
export const salvarAquecimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    alvo.extend({ aquecimento: z.enum(["eletrico", "central_gas", "central_solar", "solar_apoio_gas", "bomba_calor"]).nullable() }).parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    await areaDaUnidade(sb, d.unidadeId, d.areaId);
    const { error } = await sb.from("m4_unidade_areas").update({ aquecimento: d.aquecimento, atualizado_em: new Date().toISOString() }).eq("id", d.areaId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Tipos de área que recebem espaços (dado de m4_espaco_tipos.areas), para a tela saber onde mostrar a seção. */
export const areasComEspacos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await (await acesso()).exigirAlgumCliente(context.supabase);
    const tipos = await lerTipos(await admin());
    return [...new Set(tipos.flatMap((t) => t.areas))];
  });
