import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { areaDoPonto, chaveZeloDoLugar, erroDaForma, pontosDoCaminho, type BasePlanta, type Forma, type Pt } from "@/lib/m4/plantas";

/**
 * Configurações › Unidades › <academia> › Plantas e Inventário (0235). Só quem administra o M4: a escrita vai pela
 * chave do servidor depois de `has_role admin`, como nas Áreas. A planta-base é DADO DA UNIDADE (0240,
 * m4_unidade_plantas: um andar ou mezanino de um imóvel da unidade); o Zelo lê de lá (plantasDoZelo) e grava lá
 * as zonas e a rotação que ele edita (salvarPlantaDoZelo). care_floorplans ficou como cópia antiga, sem leitura.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

const ptZ = z.tuple([z.number().finite(), z.number().finite()]);
const ROT = new Set([0, 90, 180, 270]);

/** Linha de m4_unidade_plantas → planta-base da tela. */
function baseDe(chave: string, f: Qualquer): BasePlanta {
  const d = f.desenho ?? null;
  const rot = Number(f.rotacao_padrao ?? 0);
  return {
    chaveZelo: chave,
    W: Number(f.largura) || 0,
    H: Number(f.altura) || 0,
    rotacao: (ROT.has(rot) ? rot : 0) as BasePlanta["rotacao"],
    paredes: d ? (d.paredes ?? "") : (f.paredes ?? ""),
    paredesCheias: d?.paredes_cheias ?? "",
    escadas: d ? (d.escadas ?? "") : (f.escadas ?? ""),
    portas: d?.portas ?? "",
    vidros: d?.vidros ?? "",
    loucas: d?.loucas ?? "",
    zonas: (Array.isArray(f.zonas) ? f.zonas : [])
      .filter((z: Qualquer) => typeof z?.d === "string")
      .map((z: Qualquer) => ({ nome: String(z.name ?? ""), pontos: pontosDoCaminho(z.d) }))
      .filter((z: { pontos: Pt[] }) => z.pontos.length >= 3),
  };
}

const formaDe = (f: Qualquer): Forma => ({
  id: f.id,
  andarId: f.andar_id,
  mezaninoId: f.mezanino_id ?? null,
  areaId: f.area_id ?? null,
  escadaId: f.escada_id ?? null,
  elevadorId: f.elevador_id ?? null,
  pontos: f.pontos as Pt[],
});

export type EquipamentoNoMapa = {
  id: string;
  numero: number | null;
  nome: string;
  marca: string | null;
  categoria: string | null;
  andarZelo: string | null;
  x: number | null;
  y: number | null;
  areaId: string | null;
  status: string | null;
};

export type PlantasDaUnidade = {
  /** Unidade do Zelo ligada (para os equipamentos); null = sem equipamentos no Zelo. */
  careUnitId: string | null;
  /** Planta por lugar: chave `a:<andarId>` (andar) ou `m:<mezaninoId>` (mezanino), como chaveDoLugar. */
  bases: Record<string, BasePlanta>;
  formas: Forma[];
  equipamentos: EquipamentoNoMapa[];
};

async function careUnitDe(sb: Qualquer, unidadeId: string): Promise<string | null> {
  const { data, error } = await sb.from("m4_unidades").select("care_unit_id").eq("id", unidadeId).maybeSingle();
  if (error) throw new Error("Não consegui ler a unidade: " + error.message);
  if (!data) throw new Error("Unidade não encontrada.");
  return data.care_unit_id ?? null;
}

export const lerPlantas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }): Promise<PlantasDaUnidade> => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const careUnitId = await careUnitDe(sb, d.unidadeId);
    const [fp, an, fo, mq] = await Promise.all([
      sb.from("m4_unidade_plantas").select("andar_id, mezanino_id, largura, altura, paredes, escadas, desenho, zonas, rotacao_padrao").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("m4_unidade_andares").select("id, nivel").eq("unidade_id", d.unidadeId),
      sb.from("m4_unidade_area_formas").select("id, andar_id, mezanino_id, area_id, escada_id, elevador_id, pontos").eq("unidade_id", d.unidadeId).eq("ativo", true).order("criado_em"),
      careUnitId
        ? sb
            .from("care_machines")
            .select("id, seq_number, map_x, map_y, map_floor, area_id, status, care_products(name, care_brands(name), care_product_categorias(categoria, principal))")
            .eq("unit_id", careUnitId)
            .order("seq_number")
        : { data: [], error: null },
    ]);
    if (fp.error) throw new Error("Não consegui ler a planta da unidade: " + fp.error.message);
    if (an.error) throw new Error("Não consegui ler os andares: " + an.error.message);
    if (fo.error) throw new Error("Não consegui ler as formas: " + fo.error.message);
    if (mq.error) throw new Error("Não consegui ler os equipamentos: " + mq.error.message);
    const bases: Record<string, BasePlanta> = {};
    for (const f of fp.data ?? []) {
      const nivel = (an.data ?? []).find((a: Qualquer) => a.id === f.andar_id)?.nivel ?? 0;
      bases[f.mezanino_id ? `m:${f.mezanino_id}` : `a:${f.andar_id}`] = baseDe(chaveZeloDoLugar(nivel, !!f.mezanino_id) ?? "", f);
    }
    return {
      careUnitId,
      bases,
      formas: (fo.data ?? []).map(formaDe),
      equipamentos: (mq.data ?? []).map((m: Qualquer) => {
        const cats = (m.care_products?.care_product_categorias ?? []) as { categoria: string; principal: boolean }[];
        return {
          id: m.id,
          numero: m.seq_number ?? null,
          nome: m.care_products?.name ?? "Equipamento",
          marca: m.care_products?.care_brands?.name ?? null,
          categoria: (cats.find((c) => c.principal) ?? cats[0])?.categoria ?? null,
          andarZelo: m.map_floor ?? null,
          x: m.map_x == null ? null : Number(m.map_x),
          y: m.map_y == null ? null : Number(m.map_y),
          areaId: m.area_id ?? null,
          status: m.status ?? null,
        };
      }),
    };
  });

/** Confere que o lugar (andar e, se houver, mezanino dele) é desta unidade e está ativo. */
async function conferirLugar(sb: Qualquer, unidadeId: string, andarId: string, mezaninoId: string | null) {
  const { data: a, error } = await sb.from("m4_unidade_andares").select("id").eq("id", andarId).eq("unidade_id", unidadeId).eq("ativo", true).maybeSingle();
  if (error) throw new Error("Não consegui conferir o andar: " + error.message);
  if (!a) throw new Error("Esse andar não é desta unidade.");
  if (mezaninoId) {
    const { data: m, error: e2 } = await sb.from("m4_unidade_mezaninos").select("id").eq("id", mezaninoId).eq("andar_id", andarId).eq("ativo", true).maybeSingle();
    if (e2) throw new Error("Não consegui conferir o mezanino: " + e2.message);
    if (!m) throw new Error("Esse mezanino não é deste andar.");
  }
}

/** A área tem de estar NO MESMO lugar da forma (mesmo andar e mesmo mezanino). */
async function conferirArea(sb: Qualquer, unidadeId: string, areaId: string, andarId: string, mezaninoId: string | null) {
  const { data, error } = await sb.from("m4_unidade_areas").select("andar_id, mezanino_id").eq("id", areaId).eq("unidade_id", unidadeId).eq("ativa", true).maybeSingle();
  if (error) throw new Error("Não consegui conferir a área: " + error.message);
  if (!data) throw new Error("Essa área não existe nesta unidade.");
  if (data.andar_id !== andarId || (data.mezanino_id ?? null) !== mezaninoId) throw new Error("A área escolhida é de outro andar.");
}

export const salvarForma = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        id: z.string().uuid().nullable(),
        andarId: z.string().uuid(),
        mezaninoId: z.string().uuid().nullable(),
        areaId: z.string().uuid().nullable(),
        escadaId: z.string().uuid().nullable().default(null),
        elevadorId: z.string().uuid().nullable().default(null),
        pontos: z.array(ptZ).min(3).max(200),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }): Promise<{ id: string }> => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const erro = erroDaForma(d.pontos as Pt[]);
    if (erro) throw new Error(erro);
    const sb = await admin();
    await conferirLugar(sb, d.unidadeId, d.andarId, d.mezaninoId);
    if ([d.areaId, d.escadaId, d.elevadorId].filter(Boolean).length > 1) throw new Error("A forma liga a uma coisa só: área, escada ou elevador.");
    if (d.areaId) await conferirArea(sb, d.unidadeId, d.areaId, d.andarId, d.mezaninoId);
    for (const [tab, id, nome] of [["m4_unidade_escadas", d.escadaId, "escada"], ["m4_unidade_elevadores", d.elevadorId, "elevador"]] as const) {
      if (!id) continue;
      const { data, error } = await sb.from(tab).select("id").eq("id", id).eq("unidade_id", d.unidadeId).eq("ativo", true).maybeSingle();
      if (error) throw new Error(`Não consegui conferir a ${nome}: ` + error.message);
      if (!data) throw new Error(nome === "escada" ? "Essa escada não é desta unidade." : "Esse elevador não é desta unidade.");
    }
    const liga = { area_id: d.areaId, escada_id: d.escadaId, elevador_id: d.elevadorId };
    const pontos = d.pontos.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    if (d.id) {
      const { data, error } = await sb
        .from("m4_unidade_area_formas")
        .update({ ...liga, pontos, atualizado_em: new Date().toISOString() })
        .eq("id", d.id)
        .eq("unidade_id", d.unidadeId)
        .eq("ativo", true)
        .select("id")
        .maybeSingle();
      if (error) throw new Error("Não consegui salvar a forma: " + error.message);
      if (!data) throw new Error("Essa forma não existe mais.");
      return { id: data.id };
    }
    const { data, error } = await sb
      .from("m4_unidade_area_formas")
      .insert({ unidade_id: d.unidadeId, andar_id: d.andarId, mezanino_id: d.mezaninoId, ...liga, pontos, criado_por: context.userId })
      .select("id")
      .single();
    if (error) throw new Error("Não consegui criar a forma: " + error.message);
    return { id: data.id };
  });

export const tirarForma = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const { error } = await sb
      .from("m4_unidade_area_formas")
      .update({ ativo: false, atualizado_em: new Date().toISOString() })
      .eq("id", d.id)
      .eq("unidade_id", d.unidadeId);
    if (error) throw new Error("Não consegui excluir a forma: " + error.message);
    return { ok: true };
  });

/** Área de um equipamento, escolhida à mão (null = sem área). */
export const definirAreaDoEquipamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid(), equipamentoId: z.string().uuid(), areaId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const careUnitId = await careUnitDe(sb, d.unidadeId);
    if (!careUnitId) throw new Error("Esta unidade não tem equipamentos no Zelo.");
    if (d.areaId) {
      const { data, error } = await sb.from("m4_unidade_areas").select("id").eq("id", d.areaId).eq("unidade_id", d.unidadeId).eq("ativa", true).maybeSingle();
      if (error) throw new Error("Não consegui conferir a área: " + error.message);
      if (!data) throw new Error("Essa área não existe nesta unidade.");
    }
    const { data, error } = await sb.from("care_machines").update({ area_id: d.areaId }).eq("id", d.equipamentoId).eq("unit_id", careUnitId).select("id").maybeSingle();
    if (error) throw new Error("Não consegui gravar a área: " + error.message);
    if (!data) throw new Error("Esse equipamento não é desta unidade.");
    return { ok: true };
  });

/**
 * «Localizar pela planta»: cada equipamento com posição no mapa ganha a área da forma onde ele está. Só preenche quem
 * está SEM área (o que alguém escolheu à mão não muda). Devolve quantos foram localizados e quantos ficaram fora.
 */
export const localizarPelaPlanta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }): Promise<{ localizados: number; fora: number; semPosicao: number }> => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const careUnitId = await careUnitDe(sb, d.unidadeId);
    if (!careUnitId) throw new Error("Esta unidade não tem equipamentos no Zelo.");
    const [an, mz, im, fo, mq] = await Promise.all([
      sb.from("m4_unidade_andares").select("id, nivel, imovel_id").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("m4_unidade_mezaninos").select("id, andar_id").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("m4_unidade_imoveis").select("id").eq("unidade_id", d.unidadeId).eq("mesmo_endereco_da_unidade", true).eq("situacao", "ativo"),
      sb.from("m4_unidade_area_formas").select("andar_id, mezanino_id, area_id, escada_id, elevador_id, pontos").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("care_machines").select("id, map_x, map_y, map_floor, area_id").eq("unit_id", careUnitId),
    ]);
    for (const r of [an, mz, im, fo, mq]) if (r.error) throw new Error("Não consegui ler para localizar: " + r.error.message);
    const principal = new Set((im.data ?? []).map((i: Qualquer) => i.id));
    const andares = (an.data ?? []).filter((a: Qualquer) => !a.imovel_id || principal.has(a.imovel_id));
    // chave do Zelo → formas daquele lugar
    const porChave = new Map<string, Qualquer[]>();
    for (const f of fo.data ?? []) {
      const a = andares.find((x: Qualquer) => x.id === f.andar_id);
      if (!a) continue;
      const ch = chaveZeloDoLugar(a.nivel, !!f.mezanino_id);
      if (!ch) continue;
      porChave.set(ch, [...(porChave.get(ch) ?? []), f]);
    }
    let localizados = 0;
    let fora = 0;
    let semPosicao = 0;
    for (const m of mq.data ?? []) {
      if (m.area_id) continue;
      if (m.map_x == null || m.map_y == null || !m.map_floor) {
        semPosicao++;
        continue;
      }
      const area = areaDoPonto(Number(m.map_x), Number(m.map_y), (porChave.get(m.map_floor) ?? []).map((f: Qualquer) => ({ areaId: f.area_id, escadaId: f.escada_id, elevadorId: f.elevador_id, pontos: f.pontos })));
      if (!area) {
        fora++;
        continue;
      }
      const { error } = await sb.from("care_machines").update({ area_id: area }).eq("id", m.id).is("area_id", null);
      if (error) throw new Error("Não consegui gravar a área: " + error.message);
      localizados++;
    }
    return { localizados, fora, semPosicao };
  });

// ───────────────────────── O Zelo lê a planta da unidade ─────────────────────────

/** Mesmo formato que o Zelo usava de care_floorplans: { id, unit_id, name, data: { format, floors: { <chave>: … } } }. */
export type PlantaParaZelo = { id: string; unit_id: string; name: string; data: { format: string | null; floors: Record<string, Qualquer> } };

/**
 * As plantas das unidades que a pessoa alcança no Zelo (RLS do Zelo nas care_units decide), montadas no formato antigo
 * a partir de m4_unidade_plantas. Só os andares do imóvel da academia no endereço da unidade (é onde ficam os equipamentos).
 */
export const plantasDoZelo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PlantaParaZelo[]> => {
    const { data: cu, error: e0 } = await context.supabase.from("care_units").select("id");
    if (e0) throw new Error("Não consegui ler as unidades do Zelo: " + e0.message);
    const ids = (cu ?? []).map((x: Qualquer) => x.id as string);
    if (!ids.length) return [];
    const sb = await admin();
    const { data: us, error: e1 } = await sb.from("m4_unidades").select("id, care_unit_id").in("care_unit_id", ids);
    if (e1) throw new Error(e1.message);
    const uids = (us ?? []).map((u: Qualquer) => u.id);
    if (!uids.length) return [];
    const [pl, an] = await Promise.all([
      sb.from("m4_unidade_plantas").select("id, unidade_id, andar_id, mezanino_id, largura, altura, escala, paredes, escadas, desenho, zonas, rotacao_padrao, formato").in("unidade_id", uids).eq("ativo", true),
      sb.from("m4_unidade_andares").select("id, nivel").in("unidade_id", uids),
    ]);
    for (const r of [pl, an]) if (r.error) throw new Error("Não consegui ler as plantas: " + r.error.message);
    return (us ?? []).flatMap((u: Qualquer) => {
      const linhas = (pl.data ?? []).filter((p: Qualquer) => p.unidade_id === u.id);
      if (!linhas.length) return [];
      const floors: Record<string, Qualquer> = {};
      for (const p of linhas) {
        const nivel = (an.data ?? []).find((a: Qualquer) => a.id === p.andar_id)?.nivel ?? 0;
        const k = chaveZeloDoLugar(nivel, !!p.mezanino_id);
        if (!k) continue;
        floors[k] = {
          W: Number(p.largura),
          H: Number(p.altura),
          ...(p.escala != null ? { scale: Number(p.escala) } : {}),
          ...(p.paredes != null ? { walls: p.paredes } : {}),
          ...(p.escadas != null ? { stairs: p.escadas } : {}),
          ...(p.desenho != null ? { desenho: p.desenho } : {}),
          zones: p.zonas ?? [],
          default_rotation: p.rotacao_padrao ?? 0,
        };
      }
      return [{ id: u.id, unit_id: u.care_unit_id, name: "Planta da unidade", data: { format: linhas[0].formato ?? null, floors } }];
    });
  });

/** O que o Zelo edita na planta (zonas e rotação padrão) volta para a planta DA UNIDADE. Quem pode: quem gere a unidade no Zelo. */
export const salvarPlantaDoZelo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        andares: z.record(
          z.string().regex(/^(terreo|subsolo|mezanino|piso[0-9]+)$/),
          z.object({ zonas: z.array(z.record(z.string(), z.unknown())).max(500).optional(), rotacaoPadrao: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional() }),
        ),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    const sb = await admin();
    const careUnitId = await careUnitDe(sb, d.unidadeId);
    if (!careUnitId) throw new Error("Esta unidade não está no Zelo.");
    const { data: pode, error: e0 } = await context.supabase.rpc("care_can_manage_unit", { _uid: context.userId, _unit_id: careUnitId });
    if (e0) throw new Error("Não consegui conferir sua permissão: " + e0.message);
    if (pode !== true) throw new Error("Só quem gere esta unidade no Zelo muda a planta.");
    const [pl, an] = await Promise.all([
      sb.from("m4_unidade_plantas").select("id, andar_id, mezanino_id").eq("unidade_id", d.unidadeId).eq("ativo", true),
      sb.from("m4_unidade_andares").select("id, nivel").eq("unidade_id", d.unidadeId),
    ]);
    for (const r of [pl, an]) if (r.error) throw new Error(r.error.message);
    for (const [k, v] of Object.entries(d.andares)) {
      const linha = (pl.data ?? []).find((p: Qualquer) => chaveZeloDoLugar((an.data ?? []).find((a: Qualquer) => a.id === p.andar_id)?.nivel ?? 0, !!p.mezanino_id) === k);
      if (!linha) throw new Error(`O andar «${k}» não tem planta na unidade.`);
      const mud: Record<string, unknown> = { atualizado_em: new Date().toISOString(), atualizado_por: context.userId };
      if (v.zonas) mud.zonas = v.zonas;
      if (v.rotacaoPadrao != null) mud.rotacao_padrao = v.rotacaoPadrao;
      const { error } = await sb.from("m4_unidade_plantas").update(mud).eq("id", linha.id);
      if (error) throw new Error("Não consegui gravar a planta: " + error.message);
    }
    return { ok: true };
  });
