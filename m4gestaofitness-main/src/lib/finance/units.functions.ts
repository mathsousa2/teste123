import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface UnitRow {
  id: string;
  name: string;
  color: string;
  sort_order: number;
}

/** Cliente (m4_empresas) que pode receber unidade nova. */
export interface ClienteOpcao {
  id: string;
  nome: string;
}

/** Paleta das marcações de unidade no Contas (a mesma do cadastro antigo). */
const PALETA_UNIDADES = [
  "#E0291B", "#F0A830", "#6AA6FF", "#22C55E", "#8B5CF6", "#06B6D4",
  "#EC4899", "#F59E0B", "#10B981", "#6366F1", "#F43F5E", "#64748B",
];

/** Conferência por cliente (o dono da unidade, não o admin global): src/lib/m4/acessoCliente.server.ts. */
const acesso = () => import("@/lib/m4/acessoCliente.server");

/** Cliente dono de uma unidade do Contas (id antigo de `units`), pelo cadastro oficial (m4_unidades.legal_unit_id). */
async function clienteDoCodigo(codigo: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("m4_unidades").select("empresa_id").eq("legal_unit_id", codigo).maybeSingle();
  if (error) throw new Error("Não consegui ler a unidade: " + error.message);
  return (data?.empresa_id as string | undefined) ?? null;
}

export const listUnitsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Só as unidades dos clientes que a pessoa administra. Unidade sem cadastro oficial (sem cliente conhecido)
    // aparece só para quem administra a plataforma (cliente «m4»).
    const meus = await (await acesso()).exigirAlgumCliente(context.supabase);
    const { data: units, error } = await context.supabase
      .from("units")
      .select("id, name, color, sort_order")
      .order("sort_order");
    if (error) throw new Error(error.message);

    const [entriesRes, extrasRes, uuRes] = await Promise.all([
      context.supabase.from("monthly_entries").select("unit_id"),
      context.supabase.from("extras").select("unit_id"),
      context.supabase.from("user_units").select("unit_id"),
    ]);
    const count = (rows: { unit_id: string }[] | null) => {
      const m: Record<string, number> = {};
      (rows ?? []).forEach((r) => { m[r.unit_id] = (m[r.unit_id] || 0) + 1; });
      return m;
    };
    const ents = count(entriesRes.data as any);
    const exs = count(extrasRes.data as any);
    const uus = count(uuRes.data as any);
    // A sigla e o cliente moram no cadastro oficial (m4_unidades, 0248), ligado pelo código antigo.
    // Lido com a chave do servidor: o filtro por cliente não pode depender do que a RLS deixa ver.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: oficiais, error: eo } = await (supabaseAdmin as any)
      .from("m4_unidades")
      .select("legal_unit_id, sigla, empresa_id, situacao")
      .not("legal_unit_id", "is", null);
    if (eo) throw new Error(eo.message);
    const porCodigo = new Map<string, { sigla: string | null; empresa_id: string; situacao: string | null }>();
    (oficiais ?? []).forEach((o: any) => { if (o.legal_unit_id) porCodigo.set(o.legal_unit_id, o); });
    const daPlataforma = meus.includes("m4");
    const minha = (id: string) => {
      const o = porCodigo.get(id);
      return o ? meus.includes(o.empresa_id) : daPlataforma;
    };
    return (units ?? []).filter((u) => minha(u.id)).map((u) => ({
      ...u,
      sigla: porCodigo.get(u.id)?.sigla ?? null,
      cliente_id: porCodigo.get(u.id)?.empresa_id ?? null,
      situacao: porCodigo.get(u.id)?.situacao ?? null,
      entries_count: ents[u.id] || 0,
      extras_count: exs[u.id] || 0,
      users_count: uus[u.id] || 0,
    }));
  });

/** Clientes para o campo «Cliente» de uma unidade nova. */
export const listClientesUnidade = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const meus = await (await acesso()).exigirAlgumCliente(context.supabase);
    const { data, error } = await (context.supabase as any)
      .from("m4_empresas")
      .select("id, nome")
      .in("id", meus)
      .order("nome");
    if (error) throw new Error(error.message);
    return (data ?? []) as ClienteOpcao[];
  });

export const adminCreateUnit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      clienteId: z.string().min(1, "escolha o cliente"),
      /** A marca da academia (m4_marca_fichas.id, 0262). Pode ser de outro cliente (franqueadora de terceiros). */
      marcaId: z.string().regex(/^[a-z0-9_]+$/, "marca inválida"),
      /** Só quando o cliente ainda não tem franquia desta marca: a franquia nasce com esta relação. */
      relacao: z.enum(["franqueadora", "propria"]).optional(),
      name: z.string().min(1),
      sigla: z.string().regex(/^[A-Za-z]{3}$/, "a sigla tem 3 letras"),
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "cor inválida").optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await (await acesso()).exigirAdminDoCliente(context.supabase, context.userId, data.clienteId);
    // Ficha, franquia e unidade são lidas e gravadas pela chave do servidor depois da conferência acima.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    // Lei do Gustavo (13/12/2026): academia é sempre MARCA + nome. Sem marca cadastrada, não se abre academia.
    const { data: ficha, error: eFicha } = await sb.from("m4_marca_fichas").select("id").eq("id", data.marcaId).maybeSingle();
    if (eFicha) throw new Error(eFicha.message);
    if (!ficha) throw new Error("Cadastre a marca antes: toda academia é marca + nome.");
    // O endereço /<marca>/<academia> sai do nome e não pode repetir dentro da marca (0262), mesmo entre clientes.
    // Conferir antes de criar, para não deixar academia criada sem marca.
    const { data: mesmoNome, error: eNome } = await sb.from("m4_unidades").select("id").eq("marca_id", data.marcaId).ilike("nome", data.name.trim()).limit(1);
    if (eNome) throw new Error(eNome.message);
    if ((mesmoNome ?? []).length) throw new Error(`Já existe uma academia «${data.name.trim()}» nesta marca. Use outro nome.`);
    // O contrato cliente × marca (m4_franquias): a primeira academia de um cliente numa marca cria a franquia.
    const { data: fq, error: eFq } = await sb.from("m4_franquias").select("empresa_id").eq("empresa_id", data.clienteId).eq("marca_id", data.marcaId).maybeSingle();
    if (eFq) throw new Error(eFq.message);
    if (!fq) {
      if (!data.relacao) throw new Error("Diga se a academia é franquia ou marca própria: é a primeira deste cliente nesta marca.");
      const { error } = await sb.from("m4_franquias").insert({ empresa_id: data.clienteId, marca_id: data.marcaId, relacao: data.relacao });
      if (error) throw new Error("Não consegui criar a franquia: " + error.message);
    }
    // A cor é só a marcação da unidade nas telas do Contas (título, colunas, bolinhas) — herança do cadastro
    // antigo. Ninguém escolhe: a primeira da paleta que nenhuma academia da marca usa (13/12/2026).
    let cor = data.color;
    if (!cor) {
      const { data: usadas, error: eCor } = await sb.from("m4_unidades").select("cor").eq("marca_id", data.marcaId);
      if (eCor) throw new Error(eCor.message);
      const tomadas = new Set(((usadas ?? []) as { cor: string | null }[]).map((u) => (u.cor ?? "").toUpperCase()));
      cor = PALETA_UNIDADES.find((c) => !tomadas.has(c)) ?? PALETA_UNIDADES[tomadas.size % PALETA_UNIDADES.length];
    }
    // Uma chamada cria a unidade no cadastro oficial e as fichas do Contas e do Zelo, ligadas (0248).
    const { data: id, error } = await (context.supabase as any).rpc("m4_criar_unidade", {
      _empresa: data.clienteId,
      _nome: data.name,
      _sigla: data.sigla.toUpperCase(),
      _cor: cor,
    });
    if (error) throw new Error(error.message);
    // O gatilho da 0262 já põe marca_id = cliente quando existe ficha com esse id (o caso legado). Marca de outro
    // id (outro franqueado da mesma rede, marca nova) é gravada aqui.
    if (data.marcaId !== data.clienteId) {
      const { error: eM } = await sb.from("m4_unidades").update({ marca_id: data.marcaId }).eq("id", id);
      if (eM) throw new Error("A academia foi criada, mas não consegui ligá-la à marca: " + eM.message);
    }
    return { id: id as string };
  });

export const adminUpdateUnit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "cor inválida"),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // `id` é o código antigo (units.id = m4_unidades.legal_unit_id). Sem cadastro oficial, o dono não é conhecido:
    // fica só para quem administra a plataforma.
    const cliente = await clienteDoCodigo(data.id);
    const a = await acesso();
    if (cliente) await a.exigirAdminDoCliente(context.supabase, context.userId, cliente);
    else await a.exigirAdminM4(context.supabase, context.userId);
    const { data: row, error } = await (context.supabase as any).rpc("admin_update_unit", {
      _id: data.id,
      _name: data.name,
      _color: data.color,
    });
    if (error) throw new Error(error.message);
    return row as UnitRow;
  });
