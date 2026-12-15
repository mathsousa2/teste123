import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  compararContagem,
  controleDa,
  erroDasQuantidades,
  proximoNumeroDePeca,
  textoDaDiferenca,
  type Categoria,
  type Controle,
  type Medida,
  type Quantidades,
} from "@/lib/m4/inventario";

/**
 * Catálogo M4 (Configurações › Catálogo) e inventário (ficha da unidade, ou da empresa M4 — que não é unidade).
 * 0236–0239. Só quem administra o M4 por enquanto: leitura e escrita pela chave do servidor depois de `has_role
 * admin`. As visões do gerente e do técnico entram com o padrão por cargo (pausado em permissões unificadas).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

const texto = z
  .string()
  .max(200)
  .nullable()
  .transform((v) => (v && v.trim() ? v.trim() : null));
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const atributosZ = z.record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean(), z.null()]));
const quantidadesZ = z.record(z.string().max(40), z.number().int().min(0).max(100_000));

async function lerCats(sb: Qualquer): Promise<Categoria[]> {
  const { data: d, error } = await sb.from("care_categorias").select("slug, nome, pai, controle, ordem, campos").order("ordem");
  if (error) throw new Error("Não consegui ler as categorias: " + error.message);
  return (d ?? []).map((c: Qualquer) => ({ slug: c.slug, nome: c.nome, pai: c.pai, controle: c.controle, ordem: c.ordem ?? 0, campos: Array.isArray(c.campos) ? c.campos : [] }));
}

// ───────────────────────── Catálogo ─────────────────────────

export type MarcaDoCatalogo = { id: string; nome: string; categorias: string[]; site: string | null; logo: string | null; itens: number };
export type ItemDoCatalogo = {
  id: string;
  numero: number;
  nome: string;
  marcaId: string | null;
  marca: string | null;
  codigo: string | null;
  foto: string | null;
  tem3d: boolean;
  principal: string | null;
  outras: string[];
  variacoes: string[];
};

const COLS_ITEM =
  "id, numero, name, manufacturer_code, photo_url, model_3d_url, marca_id, variacoes, m4_catalogo_marcas(nome), care_product_categorias(categoria, principal)";
const itemDe = (p: Qualquer): ItemDoCatalogo => {
  const cats = (p.care_product_categorias ?? []) as { categoria: string; principal: boolean }[];
  return {
    id: p.id,
    numero: p.numero,
    nome: p.name,
    marcaId: p.marca_id ?? null,
    marca: p.m4_catalogo_marcas?.nome ?? null,
    codigo: p.manufacturer_code ?? null,
    foto: p.photo_url ?? null,
    tem3d: !!p.model_3d_url,
    principal: cats.find((c) => c.principal)?.categoria ?? cats[0]?.categoria ?? null,
    outras: cats.filter((c) => !c.principal).map((c) => c.categoria),
    variacoes: Array.isArray(p.variacoes) ? p.variacoes.map(String) : [],
  };
};

export const lerCatalogo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        busca: z.string().max(80).default(""),
        categoria: z.string().max(80).nullable().default(null),
        marcaId: z.string().uuid().nullable().default(null),
        pagina: z.number().int().min(0).max(1000).default(0),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }): Promise<CatalogoLido> => {
    // Catálogo comum a todos os clientes: basta administrar algum.
    await (await acesso()).exigirAlgumCliente(context.supabase);
    const sb = await admin();
    const POR = 60;
    const cats = await lerCats(sb);
    let q = sb
      .from("care_products")
      .select(d.categoria ? COLS_ITEM.replace("care_product_categorias(", "filtro:care_product_categorias!inner(categoria), care_product_categorias(") : COLS_ITEM, { count: "exact" })
      .order("name")
      .range(d.pagina * POR, d.pagina * POR + POR - 1);
    const b = d.busca.trim().replace(/[%,()]/g, " ");
    if (b) q = q.or(`name.ilike.%${b}%,manufacturer_code.ilike.%${b}%,secondary_name.ilike.%${b}%`);
    if (d.marcaId) q = q.eq("marca_id", d.marcaId);
    if (d.categoria) q = q.or(`categoria.eq.${d.categoria},categoria.like.${d.categoria}/*`, { referencedTable: "filtro" });
    const [it, mc, mk] = await Promise.all([
      q,
      sb.from("m4_catalogo_marcas").select("id, nome, categorias, site, logo").eq("ativo", true).order("nome"),
      sb.from("m4_catalogo_marca_categorias").select("slug, nome").order("ordem"),
    ]);
    if (mk.error) throw new Error("Não consegui ler as categorias de marca: " + mk.error.message);
    if (it.error) throw new Error("Não consegui ler o catálogo: " + it.error.message);
    if (mc.error) throw new Error("Não consegui ler as marcas: " + mc.error.message);
    return {
      categorias: cats,
      marcaCategorias: mk.data ?? [],
      marcas: (mc.data ?? []).map((m: Qualquer) => ({ id: m.id, nome: m.nome, categorias: m.categorias ?? [], site: m.site, logo: m.logo, itens: 0 })) as MarcaDoCatalogo[],
      itens: (it.data ?? []).map(itemDe),
      total: it.count ?? 0,
      porPagina: POR,
    };
  });

export type NaRede = { dono: string; pecas: number; conjuntos: number };
export type JsonV = string | number | boolean | null | JsonV[] | { [k: string]: JsonV };
/** Um campo da ficha técnica pesquisada (care_product_specs.campos): valor + de onde veio. */
export type CampoPesquisado = { valor: JsonV; status: string | null; fonte: string | null };
export type FichaDoItem = ItemDoCatalogo & {
  nomeSecundario: string | null;
  site: string | null;
  medidas: { comprimento: number | null; largura: number | null; altura: number | null };
  modelo3d: string | null;
  atributos: Record<string, string | number | boolean | null>;
  conjugado: boolean;
  naRede: NaRede[];
  linha: string | null;
  carga: string | null;
  selecao: string | null;
  estacoes: number | null;
  etiqueta: string | null;
  cardioTipo: string | null;
  eletrico: boolean | null;
  voltagem: string | null;
  temGuias: boolean | null;
  temEngraxamento: boolean | null;
  musculos: string[];
  origem3d: string | null;
  pesquisa: {
    familia: string | null;
    exercicio: string | null;
    tipo: string | null;
    conferencia: string | null;
    pesquisadoEm: string | null;
    observacoes: string | null;
    documentos: string[];
    campos: Record<string, CampoPesquisado>;
  } | null;
};

export const lerItemDoCatalogo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ numero: z.number().int().min(1) }).parse(d))
  .handler(async ({ data: d, context }): Promise<FichaDoItem> => {
    const meus = await (await acesso()).exigirAlgumCliente(context.supabase);
    const sb = await admin();
    const { data: p, error } = await sb
      .from("care_products")
      .select(COLS_ITEM + ", secondary_name, manufacturer_url, length_cm, width_cm, height_cm, atributos, is_conjugated, load_type, estacoes, label_name, cardio_tipo, electric, voltage, tem_guias, tem_engraxamento, model_3d_source, care_models(name), care_selection_systems(name), care_product_muscle_groups(care_muscle_groups(name)), care_product_specs(familia, exercicio, tipo_equip, documentos, campos, conferencia, observacoes, pesquisado_em)")
      .eq("numero", d.numero)
      .maybeSingle();
    if (error) throw new Error("Não consegui ler o item: " + error.message);
    if (!p) throw new Error("Esse item não existe no catálogo.");
    const [mq, cj, un, em] = await Promise.all([
      sb.from("care_machines").select("m4_unidade_id, empresa_id").eq("product_id", p.id),
      sb.from("m4_inventario_conjuntos").select("unidade_id, empresa_id").eq("product_id", p.id).eq("ativo", true),
      sb.from("m4_unidades").select("id, nome, empresa_id"),
      sb.from("m4_empresas").select("id, nome"),
    ]);
    for (const r of [mq, cj, un, em]) if (r.error) throw new Error("Não consegui ler onde o item está: " + r.error.message);
    const nomeDono = (u: string | null, e: string | null) =>
      u ? ((un.data ?? []).find((x: Qualquer) => x.id === u)?.nome ?? "Unidade") : ((em.data ?? []).find((x: Qualquer) => x.id === e)?.nome ?? "Empresa");
    const rede = new Map<string, NaRede>();
    const soma = (dono: string, k: "pecas" | "conjuntos") => {
      const r = rede.get(dono) ?? { dono, pecas: 0, conjuntos: 0 };
      r[k]++;
      rede.set(dono, r);
    };
    // «Na rede» mostra só onde o item está nos clientes que a pessoa administra (o resto é dado de outro cliente).
    const clienteDe = (u: string | null, e: string | null) => (u ? ((un.data ?? []).find((x: Qualquer) => x.id === u)?.empresa_id ?? null) : e);
    const meu = (u: string | null, e: string | null) => {
      const c = clienteDe(u, e);
      return c != null && meus.includes(c);
    };
    for (const m of mq.data ?? []) if (meu(m.m4_unidade_id, m.empresa_id)) soma(nomeDono(m.m4_unidade_id, m.empresa_id), "pecas");
    for (const c of cj.data ?? []) if (meu(c.unidade_id, c.empresa_id)) soma(nomeDono(c.unidade_id, c.empresa_id), "conjuntos");
    const n = (v: unknown) => (v == null ? null : Number(v));
    return {
      ...itemDe(p),
      nomeSecundario: p.secondary_name ?? null,
      site: p.manufacturer_url ?? null,
      medidas: { comprimento: n(p.length_cm), largura: n(p.width_cm), altura: n(p.height_cm) },
      modelo3d: p.model_3d_url ?? null,
      atributos: p.atributos ?? {},
      conjugado: p.is_conjugated === true,
      naRede: [...rede.values()].sort((a, b) => a.dono.localeCompare(b.dono)),
      linha: p.care_models?.name ?? null,
      carga: p.load_type ?? null,
      selecao: p.care_selection_systems?.name ?? null,
      estacoes: p.estacoes ?? null,
      etiqueta: p.label_name ?? null,
      cardioTipo: p.cardio_tipo ?? null,
      eletrico: p.electric ?? null,
      voltagem: p.voltage ?? null,
      temGuias: p.tem_guias ?? null,
      temEngraxamento: p.tem_engraxamento ?? null,
      musculos: ((p.care_product_muscle_groups ?? []) as Qualquer[]).map((g) => g.care_muscle_groups?.name).filter(Boolean).sort(),
      origem3d: p.model_3d_source ?? null,
      pesquisa: (() => {
        const sp = Array.isArray(p.care_product_specs) ? p.care_product_specs[0] : p.care_product_specs;
        if (!sp) return null;
        const campos: Record<string, CampoPesquisado> = {};
        for (const [k, v] of Object.entries((sp.campos ?? {}) as Record<string, Qualquer>))
          campos[k] = { valor: (v?.valor ?? null) as JsonV, status: v?.status ?? null, fonte: v?.fonte ?? null };
        return {
          familia: sp.familia ?? null,
          exercicio: sp.exercicio ?? null,
          tipo: sp.tipo_equip ?? null,
          conferencia: sp.conferencia ?? null,
          pesquisadoEm: sp.pesquisado_em ?? null,
          observacoes: sp.observacoes ?? null,
          documentos: Array.isArray(sp.documentos) ? sp.documentos.map(String) : [],
          campos,
        };
      })(),
    };
  });

/** Item novo ou corrigido. A categoria principal dá endereço, número e QR; as outras fazem a peça aparecer lá também. */
export const salvarItemDoCatalogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        nome: z.string().trim().min(2).max(120),
        marcaId: z.string().uuid().nullable(),
        codigo: texto,
        principal: z.string().min(1).max(80),
        outras: z.array(z.string().min(1).max(80)).max(5).default([]),
        variacoes: z.array(z.string().trim().min(1).max(40)).max(60).default([]),
        atributos: atributosZ.default({}),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }): Promise<{ id: string; numero: number }> => {
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const sb = await admin();
    const cats = await lerCats(sb);
    for (const s of [d.principal, ...d.outras]) if (!cats.some((c) => c.slug === s)) throw new Error(`Categoria desconhecida: ${s}.`);
    if (!controleDa(d.principal, cats)) throw new Error("Escolha uma categoria final (ex.: Máquinas, Climatização), não um grupo.");
    const linha = {
      name: d.nome,
      marca_id: d.marcaId,
      manufacturer_code: d.codigo,
      variacoes: [...new Set(d.variacoes)],
      atributos: d.atributos,
      is_conjugated: d.outras.length > 0,
      updated_at: new Date().toISOString(),
    };
    let id = d.id;
    let numero: number;
    if (id) {
      const { data: r, error } = await sb.from("care_products").update(linha).eq("id", id).select("id, numero").maybeSingle();
      if (error) throw new Error("Não consegui salvar o item: " + error.message);
      if (!r) throw new Error("Esse item não existe mais.");
      numero = r.numero;
    } else {
      const { data: r, error } = await sb.from("care_products").insert({ ...linha, created_by: context.userId }).select("id, numero").single();
      if (error) throw new Error("Não consegui criar o item: " + error.message);
      id = r.id as string;
      numero = r.numero;
    }
    // categorias: as que já existem e não estão mais na lista não são apagadas — deixam de ser principal
    const { data: atuais, error: e1 } = await sb.from("care_product_categorias").select("categoria, principal").eq("product_id", id);
    if (e1) throw new Error("Item salvo, mas não consegui ler as categorias: " + e1.message);
    const querem = [{ categoria: d.principal, principal: true }, ...d.outras.filter((o) => o !== d.principal).map((o) => ({ categoria: o, principal: false }))];
    for (const a of atuais ?? []) {
      if (a.principal && a.categoria !== d.principal) {
        const r = await sb.from("care_product_categorias").update({ principal: false }).eq("product_id", id).eq("categoria", a.categoria);
        if (r.error) throw new Error("Não consegui trocar a categoria principal: " + r.error.message);
      }
    }
    for (const q of querem) {
      const r = await sb.from("care_product_categorias").upsert({ product_id: id, ...q }, { onConflict: "product_id,categoria" });
      if (r.error) throw new Error("Não consegui gravar a categoria: " + r.error.message);
    }
    return { id, numero };
  });

export const salvarMarcaDoCatalogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        nome: z.string().trim().min(1).max(80),
        categorias: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).min(1).max(6),
        site: texto,
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const sb = await admin();
    const { data: validas, error: e0 } = await sb.from("m4_catalogo_marca_categorias").select("slug");
    if (e0) throw new Error(e0.message);
    for (const c of d.categorias) if (!(validas ?? []).some((v: Qualquer) => v.slug === c)) throw new Error(`Categoria de marca desconhecida: ${c}.`);
    const linha = { nome: d.nome, categorias: [...new Set(d.categorias)], site: d.site, atualizado_em: new Date().toISOString() };
    const r = d.id
      ? await sb.from("m4_catalogo_marcas").update(linha).eq("id", d.id).select("id").maybeSingle()
      : await sb.from("m4_catalogo_marcas").insert({ ...linha, criado_por: context.userId }).select("id").single();
    if (r.error) throw new Error(r.error.code === "23505" ? "Já existe uma marca com esse nome." : "Não consegui salvar a marca: " + r.error.message);
    return { id: r.data?.id as string };
  });

// ───────────────────────── Inventário ─────────────────────────

const donoZ = z.object({ empresaId: z.string().min(1).max(40), unidadeId: z.string().uuid().nullable() });
type Dono = z.infer<typeof donoZ>;

/** Confere que a unidade é da empresa; devolve a unidade do Zelo (care_units) dela, se houver. */
async function conferirDono(sb: Qualquer, d: Dono): Promise<{ careUnitId: string | null; slug: string | null }> {
  const { data: e, error } = await sb.from("m4_empresas").select("id").eq("id", d.empresaId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!e) throw new Error("Empresa não encontrada.");
  if (!d.unidadeId) return { careUnitId: null, slug: null };
  const { data: u, error: e2 } = await sb.from("m4_unidades").select("care_unit_id, slug, empresa_id").eq("id", d.unidadeId).maybeSingle();
  if (e2) throw new Error(e2.message);
  if (!u || u.empresa_id !== d.empresaId) throw new Error("Essa unidade não é desta empresa.");
  return { careUnitId: u.care_unit_id ?? null, slug: u.slug ?? null };
}

/**
 * Quem administra o cliente dono do inventário. Com unidade, o cliente é o DA UNIDADE (e tem de ser o empresaId
 * pedido — conferirDono confere de novo depois); sem unidade, é o próprio empresaId (inventário da empresa).
 */
async function exigirAdminDoDono(supabase: Qualquer, uid: string, d: Dono) {
  const a = await acesso();
  if (d.unidadeId) {
    const dono = await a.empresaDaUnidade(d.unidadeId);
    if (dono !== d.empresaId) throw new Error("Essa unidade não é desta empresa.");
  }
  await a.exigirAdminDoCliente(supabase, uid, d.empresaId);
}

const doDono = (q: Qualquer, d: Dono, colUnidade: string) => (d.unidadeId ? q.eq(colUnidade, d.unidadeId) : q.eq("empresa_id", d.empresaId).is(colUnidade, null));

export type PecaDoInventario = {
  id: string;
  numero: number | null;
  item: ItemDoCatalogo;
  areaId: string | null;
  situacao: string;
  serie: string | null;
  fornecedorId: string | null;
  compraData: string | null;
  compraNota: string | null;
  compraValor: number | null;
  atributos: Record<string, string | number | boolean | null>;
  noMapa: boolean;
};
export type ConjuntoDoInventario = {
  id: string;
  item: ItemDoCatalogo;
  areaId: string | null;
  fornecedorId: string | null;
  medida: Medida;
  quantidades: Quantidades;
  compraData: string | null;
  compraNota: string | null;
  compraValor: number | null;
  observacao: string | null;
  ultimaContagem: { em: string; bate: boolean } | null;
};
export type AreaParaInventario = { id: string; nome: string; lugar: string };
export type InventarioDoDono = {
  rede: string;
  unidadeSlug: string | null;
  categorias: Categoria[];
  areas: AreaParaInventario[];
  marcas: { id: string; nome: string; categorias: string[] }[];
  pecas: PecaDoInventario[];
  conjuntos: ConjuntoDoInventario[];
};
export type CatalogoLido = { categorias: Categoria[]; marcaCategorias: { slug: string; nome: string }[]; marcas: MarcaDoCatalogo[]; itens: ItemDoCatalogo[]; total: number; porPagina: number };

export const lerInventario = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => donoZ.parse(d))
  .handler(async ({ data: d, context }): Promise<InventarioDoDono> => {
    await exigirAdminDoDono(context.supabase, context.userId, d);
    const sb = await admin();
    const { slug } = await conferirDono(sb, d);
    const cats = await lerCats(sb);
    const colsPeca = `id, seq_number, status, serial_number, area_id, fornecedor_id, compra_data, compra_nota, compra_valor, atributos, map_x, care_products(${COLS_ITEM})`;
    const [pc, cj, ar, an, mz, mc] = await Promise.all([
      doDono(sb.from("care_machines").select(colsPeca), d, "m4_unidade_id").order("seq_number"),
      doDono(sb.from("m4_inventario_conjuntos").select(`id, area_id, fornecedor_id, medida, quantidades, compra_data, compra_nota, compra_valor, observacao, care_products(${COLS_ITEM}), m4_inventario_contagens(contado_em, bate)`), d, "unidade_id")
        .eq("ativo", true)
        .order("criado_em"),
      d.unidadeId ? sb.from("m4_unidade_areas").select("id, andar_id, mezanino_id, tipo, nome, numero").eq("unidade_id", d.unidadeId).eq("ativa", true) : { data: [], error: null },
      d.unidadeId ? sb.from("m4_unidade_andares").select("id, nivel, nome").eq("unidade_id", d.unidadeId).eq("ativo", true) : { data: [], error: null },
      d.unidadeId ? sb.from("m4_unidade_mezaninos").select("id, numero, nome").eq("unidade_id", d.unidadeId).eq("ativo", true) : { data: [], error: null },
      sb.from("m4_catalogo_marcas").select("id, nome, categorias").eq("ativo", true).order("nome"),
    ]);
    for (const r of [pc, cj, ar, an, mz, mc]) if (r.error) throw new Error("Não consegui ler o inventário: " + r.error.message);
    const { nomeDaArea, nomeDoAndar, nomeDoMezanino } = await import("@/lib/m4/areasUnidade");
    const { data: tipos } = await sb.from("m4_area_tipos").select("slug, nome, prefixo_numero");
    const tiposL = (tipos ?? []).map((t: Qualquer) => ({ slug: t.slug, nome: t.nome, prefixoNumero: t.prefixo_numero ?? null })) as Qualquer[];
    const areas: AreaParaInventario[] = (ar.data ?? []).map((a: Qualquer) => {
      const andar = (an.data ?? []).find((x: Qualquer) => x.id === a.andar_id);
      const mez = a.mezanino_id ? (mz.data ?? []).find((x: Qualquer) => x.id === a.mezanino_id) : null;
      return {
        id: a.id,
        nome: nomeDaArea({ tipo: a.tipo, nome: a.nome, numero: a.numero }, tiposL),
        lugar: [andar ? nomeDoAndar(andar) : null, mez ? nomeDoMezanino(mez) : null].filter(Boolean).join(" › "),
      };
    });
    return {
      rede: d.empresaId,
      unidadeSlug: slug,
      categorias: cats,
      areas,
      marcas: (mc.data ?? []).map((m: Qualquer) => ({ id: m.id, nome: m.nome, categorias: m.categorias ?? [] })),
      pecas: (pc.data ?? []).map(
        (m: Qualquer): PecaDoInventario => ({
          id: m.id,
          numero: m.seq_number ?? null,
          item: itemDe(m.care_products ?? {}),
          areaId: m.area_id ?? null,
          situacao: m.status,
          serie: m.serial_number ?? null,
          fornecedorId: m.fornecedor_id ?? null,
          compraData: m.compra_data ?? null,
          compraNota: m.compra_nota ?? null,
          compraValor: m.compra_valor == null ? null : Number(m.compra_valor),
          atributos: m.atributos ?? {},
          noMapa: m.map_x != null,
        }),
      ),
      conjuntos: (cj.data ?? []).map((c: Qualquer): ConjuntoDoInventario => {
        const cs = ((c.m4_inventario_contagens ?? []) as { contado_em: string; bate: boolean }[]).sort((a, b) => b.contado_em.localeCompare(a.contado_em));
        return {
          id: c.id,
          item: itemDe(c.care_products ?? {}),
          areaId: c.area_id ?? null,
          fornecedorId: c.fornecedor_id ?? null,
          medida: c.medida,
          quantidades: c.quantidades ?? {},
          compraData: c.compra_data ?? null,
          compraNota: c.compra_nota ?? null,
          compraValor: c.compra_valor == null ? null : Number(c.compra_valor),
          observacao: c.observacao ?? null,
          ultimaContagem: cs[0] ? { em: cs[0].contado_em, bate: cs[0].bate } : null,
        };
      }),
    };
  });

async function conferirArea(sb: Qualquer, d: Dono, areaId: string | null) {
  if (!areaId) return;
  if (!d.unidadeId) throw new Error("A empresa ainda não tem áreas cadastradas.");
  const { data: a, error } = await sb.from("m4_unidade_areas").select("id").eq("id", areaId).eq("unidade_id", d.unidadeId).eq("ativa", true).maybeSingle();
  if (error) throw new Error(error.message);
  if (!a) throw new Error("Essa área não é desta unidade.");
}

async function itemComControle(sb: Qualquer, productId: string): Promise<{ controle: Controle | null }> {
  const cats = await lerCats(sb);
  const { data: pcs, error } = await sb.from("care_product_categorias").select("categoria, principal").eq("product_id", productId);
  if (error) throw new Error(error.message);
  const principal = (pcs ?? []).find((c: Qualquer) => c.principal)?.categoria ?? (pcs ?? [])[0]?.categoria ?? null;
  return { controle: controleDa(principal, cats) };
}

const camposPecaZ = z.object({
  areaId: z.string().uuid().nullable(),
  situacao: z.enum(["ok", "manutencao", "parado", "interdicao_solicitada"]).default("ok"),
  serie: texto,
  fornecedorId: z.string().uuid().nullable(),
  compraData: data,
  compraNota: texto,
  compraValor: z.number().min(0).max(100_000_000).nullable(),
  atributos: atributosZ.default({}),
});

/** Peça nova (número = maior do dono + 1, nunca reaproveitado) ou corrigida. */
export const salvarPeca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => donoZ.merge(camposPecaZ).extend({ id: z.string().uuid().nullable(), productId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data: d, context }): Promise<{ id: string; numero: number }> => {
    await exigirAdminDoDono(context.supabase, context.userId, d);
    const sb = await admin();
    const { careUnitId } = await conferirDono(sb, d);
    await conferirArea(sb, d, d.areaId);
    const campos = {
      area_id: d.areaId,
      status: d.situacao,
      serial_number: d.serie,
      fornecedor_id: d.fornecedorId,
      compra_data: d.compraData,
      compra_nota: d.compraNota,
      compra_valor: d.compraValor,
      atributos: d.atributos,
      updated_at: new Date().toISOString(),
    };
    if (d.id) {
      const { data: r, error } = await doDono(sb.from("care_machines").update(campos).eq("id", d.id), d, "m4_unidade_id").select("id, seq_number").maybeSingle();
      if (error) throw new Error("Não consegui salvar a peça: " + error.message);
      if (!r) throw new Error("Essa peça não é deste inventário.");
      return { id: r.id, numero: r.seq_number };
    }
    if (!d.productId) throw new Error("Escolha o item do catálogo.");
    const { controle } = await itemComControle(sb, d.productId);
    if (controle !== "peca") throw new Error("Esse item é contado por quantidade: acrescente como conjunto.");
    const { data: nums, error: e1 } = careUnitId
      ? await sb.from("care_machines").select("seq_number").eq("unit_id", careUnitId)
      : await doDono(sb.from("care_machines").select("seq_number"), d, "m4_unidade_id");
    if (e1) throw new Error(e1.message);
    const numero = proximoNumeroDePeca((nums ?? []).map((n: Qualquer) => n.seq_number));
    const { data: r, error } = await sb
      .from("care_machines")
      .insert({ ...campos, product_id: d.productId, unit_id: careUnitId, m4_unidade_id: d.unidadeId, empresa_id: d.empresaId, seq_number: numero, created_by: context.userId })
      .select("id, seq_number")
      .single();
    if (error) throw new Error("Não consegui acrescentar a peça: " + error.message);
    return { id: r.id, numero: r.seq_number };
  });

export const salvarConjunto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    donoZ
      .extend({
        id: z.string().uuid().nullable(),
        productId: z.string().uuid().nullable(),
        areaId: z.string().uuid().nullable(),
        fornecedorId: z.string().uuid().nullable(),
        medida: z.enum(["pecas", "pares", "m2", "kits"]),
        quantidades: quantidadesZ,
        compraData: data,
        compraNota: texto,
        compraValor: z.number().min(0).max(100_000_000).nullable(),
        observacao: texto,
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }): Promise<{ id: string }> => {
    await exigirAdminDoDono(context.supabase, context.userId, d);
    const erro = erroDasQuantidades(d.quantidades);
    if (erro) throw new Error(erro);
    const sb = await admin();
    await conferirDono(sb, d);
    await conferirArea(sb, d, d.areaId);
    const campos = {
      area_id: d.areaId,
      fornecedor_id: d.fornecedorId,
      medida: d.medida,
      compra_data: d.compraData,
      compra_nota: d.compraNota,
      compra_valor: d.compraValor,
      observacao: d.observacao,
      atualizado_em: new Date().toISOString(),
    };
    if (d.id) {
      // a quantidade de um conjunto que já existe só muda por CONTAGEM (fica no histórico)
      const { data: r, error } = await doDono(sb.from("m4_inventario_conjuntos").update(campos).eq("id", d.id).eq("ativo", true), d, "unidade_id").select("id").maybeSingle();
      if (error) throw new Error("Não consegui salvar: " + error.message);
      if (!r) throw new Error("Esse conjunto não é deste inventário.");
      return { id: r.id };
    }
    if (!d.productId) throw new Error("Escolha o item do catálogo.");
    const { controle } = await itemComControle(sb, d.productId);
    if (controle !== "quantidade") throw new Error("Esse item é controlado por peça: acrescente como peça, com número.");
    const { data: r, error } = await sb
      .from("m4_inventario_conjuntos")
      .insert({ ...campos, empresa_id: d.empresaId, unidade_id: d.unidadeId, product_id: d.productId, quantidades: d.quantidades, criado_por: context.userId })
      .select("id")
      .single();
    if (error) throw new Error("Não consegui acrescentar: " + error.message);
    return { id: r.id };
  });

/** Contagem: grava o histórico, atualiza a quantidade e, se não bater, abre apontamento (sem baixa automática). */
export const contarConjunto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => donoZ.extend({ id: z.string().uuid(), contado: quantidadesZ }).parse(d))
  .handler(async ({ data: d, context }): Promise<{ bate: boolean; diferencas: string[] }> => {
    await exigirAdminDoDono(context.supabase, context.userId, d);
    const erro = erroDasQuantidades(d.contado);
    if (erro) throw new Error(erro);
    const sb = await admin();
    await conferirDono(sb, d);
    const { data: c, error } = await doDono(sb.from("m4_inventario_conjuntos").select("id, quantidades, medida, care_products(name)").eq("id", d.id).eq("ativo", true), d, "unidade_id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!c) throw new Error("Esse conjunto não é deste inventário.");
    const anterior = (c.quantidades ?? {}) as Quantidades;
    const cmp = compararContagem(anterior, d.contado);
    const textos = cmp.diferencas.map((x) => textoDaDiferenca(x, c.medida as Medida));
    let apontamentoId: string | null = null;
    if (!cmp.bate && d.unidadeId) {
      const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
      const ins = await sb
        .from("m4_apontamentos")
        .insert({
          unidade_id: d.unidadeId,
          assunto: `Contagem · ${c.care_products?.name ?? "item do inventário"}`,
          chave: `inventario.contagem.${c.id}.${Date.now()}`,
          modulos: ["zelo"],
          par: "contagem × inventário",
          fontes: [
            { nome: "Inventário", origem: "Configurações › Unidades › Inventário", valor: textos.map((t) => t.split(" → ")[0]).join("; ") },
            { nome: "Contagem", origem: `contada em ${hoje}`, valor: textos.join("; ") },
          ],
        })
        .select("id")
        .single();
      if (ins.error) throw new Error("Não consegui abrir o apontamento: " + ins.error.message);
      apontamentoId = ins.data.id;
    }
    const r1 = await sb.from("m4_inventario_contagens").insert({ conjunto_id: c.id, contado_por: context.userId, anterior, contado: d.contado, bate: cmp.bate, apontamento_id: apontamentoId });
    if (r1.error) throw new Error("Não consegui gravar a contagem: " + r1.error.message);
    const r2 = await sb.from("m4_inventario_conjuntos").update({ quantidades: d.contado, atualizado_em: new Date().toISOString() }).eq("id", c.id);
    if (r2.error) throw new Error("A contagem ficou no histórico, mas a quantidade não atualizou: " + r2.error.message);
    return { bate: cmp.bate, diferencas: textos };
  });

/** Tirar do inventário um conjunto (não apaga: fica inativo, com o histórico). */
export const tirarConjunto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => donoZ.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data: d, context }) => {
    await exigirAdminDoDono(context.supabase, context.userId, d);
    const sb = await admin();
    await conferirDono(sb, d);
    const { error } = await doDono(sb.from("m4_inventario_conjuntos").update({ ativo: false, atualizado_em: new Date().toISOString() }).eq("id", d.id), d, "unidade_id");
    if (error) throw new Error(error.message);
    return { ok: true };
  });
