import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { erroDaEmpresa, type CategoriaEmpresa, type Empresa, type EmpresasCadastro } from "@/lib/m4/empresas";

/**
 * Configurações › Empresas (0243) — o cadastro único: cada empresa uma vez, com as categorias e o que aponta para ela.
 * A tabela-mãe é `entidades_juridicas` (a mesma que a unidade e o Contas já usam). Só quem administra o M4: RLS só-admin
 * e a escrita vai pela chave do servidor depois de `has_role admin`. Nada se apaga: tirar categoria = ativo false.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

function falhou(nome: string, r: { error: Qualquer }) {
  if (r.error) throw new Error(`Não consegui ler ${nome}: ${r.error.message}`);
}

export const lerEmpresas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EmpresasCadastro> => {
    // O cadastro de empresas é comum a todos os clientes; o que aponta para cada empresa (unidade, marca, conexão
    // bancária…) é dado de cliente e só aparece para quem administra o cliente dono.
    const meus = await (await acesso()).exigirAlgumCliente(context.supabase);
    const daPlataforma = meus.includes("m4");
    const sb = await admin();
    const [cats, ents, liga, unis, conx, contas, contra, franquias, plat, agr, fin] = await Promise.all([
      sb.from("m4_empresa_categorias").select("slug, nome, campos, ordem, ativo").order("ordem"),
      // Pessoa física (titular PF de um cliente, 0263) não é empresa: fica fora desta lista (vai para Pessoas, Parte B).
      sb.from("entidades_juridicas").select("id, nome, razao_social, cnpj, documento, site, logo, cor, ativo").neq("documento", "cpf").order("nome"),
      sb.from("m4_entidade_categorias").select("entidade_id, categoria, valores").eq("ativo", true),
      sb.from("m4_unidades").select("nome, entidade_id").not("entidade_id", "is", null).in("empresa_id", meus),
      sb.from("banco_conexoes").select("id, entidade_id, banco, ativa"),
      sb.from("banco_contas").select("conexao_id, agencia, numero").eq("ativa", true),
      sb.from("banco_contrapartes").select("entidade_id, tipo").not("entidade_id", "is", null),
      // A marca (0262): a ficha comum tem a empresa titular; a relação é da franquia de cada cliente meu.
      sb.from("m4_franquias").select("empresa_id, marca_id, relacao").in("empresa_id", meus),
      sb.from("m4_empresas").select("id, nome, entidade_id").in("id", meus),
      sb.from("m4_agregadores").select("nome, entidade_id").not("entidade_id", "is", null),
      sb.from("financiamentos").select("banco"),
    ]);
    falhou("as categorias", cats);
    falhou("as empresas", ents);
    falhou("as categorias das empresas", liga);
    falhou("as unidades", unis);
    falhou("as conexões bancárias", conx);
    falhou("as contas", contas);
    falhou("as contrapartes", contra);
    falhou("as franquias", franquias);
    const idsMarca = [...new Set((franquias.data ?? []).map((f: Qualquer) => f.marca_id as string))];
    const fichas = await sb.from("m4_marca_fichas").select("id, nome, entidade_id").not("entidade_id", "is", null).in("id", idsMarca.length ? idsMarca : ["__nenhuma_marca__"]);
    falhou("as marcas", fichas);
    // Uma ligação por franquia (cliente × marca) cuja ficha aponta para uma empresa.
    const marcas = {
      data: (franquias.data ?? []).flatMap((f: Qualquer) => {
        const m = (fichas.data ?? []).find((x: Qualquer) => x.id === f.marca_id);
        return m ? [{ empresa_id: f.empresa_id, nome: m.nome as string, entidade_id: m.entidade_id, relacao: f.relacao }] : [];
      }),
    };
    falhou("as empresas da plataforma", plat);
    falhou("os agregadores", agr);
    falhou("os financiamentos", fin);

    const categorias: CategoriaEmpresa[] = (cats.data ?? [])
      .filter((c: Qualquer) => c.ativo !== false)
      .map((c: Qualquer) => ({ slug: c.slug, nome: c.nome, campos: Array.isArray(c.campos) ? c.campos : [] }));
    const nomeEmpresaPlat = new Map((plat.data ?? []).map((p: Qualquer) => [p.id, p.nome]));
    // Conexões bancárias, contrapartes e financiamentos ainda não têm cliente na linha: só quem administra a
    // plataforma vê essas ligações (fase 1 do multi-cliente; antes era só o admin do M4).
    const conexoesAtivas = daPlataforma ? (conx.data ?? []).filter((c: Qualquer) => c.ativa) : [];
    const contrapartes = daPlataforma ? (contra.data ?? []) : [];
    const financiamentos = daPlataforma ? (fin.data ?? []) : [];

    const empresas: Empresa[] = (ents.data ?? []).map((e: Qualquer) => {
      const minhas = (liga.data ?? []).filter((l: Qualquer) => l.entidade_id === e.id);
      const ligacoes: string[] = [];
      for (const u of unis.data ?? []) if (u.entidade_id === e.id) ligacoes.push(`Unidade ${u.nome}`);
      for (const c of conexoesAtivas.filter((c: Qualquer) => c.entidade_id === e.id)) {
        const cs = (contas.data ?? []).filter((x: Qualquer) => x.conexao_id === c.id);
        ligacoes.push(`Conexão bancária ${c.banco}` + (cs.length ? ` · ${cs.map((x: Qualquer) => `Ag. ${x.agencia}`).join(", ")}` : ""));
      }
      for (const c of contrapartes) if (c.entidade_id === e.id) ligacoes.push(`Reconhecida no extrato do Contas (${c.tipo})`);
      for (const m of marcas.data) {
        const txt = `Marca ${m.nome ?? nomeEmpresaPlat.get(m.empresa_id) ?? m.empresa_id} (${m.relacao})`;
        if (m.entidade_id === e.id && !ligacoes.includes(txt)) ligacoes.push(txt);
      }
      for (const p of plat.data ?? []) if (p.entidade_id === e.id) ligacoes.push(`Empresa da plataforma: ${p.nome}`);
      for (const a of agr.data ?? []) if (a.entidade_id === e.id) ligacoes.push(`Agregador ${a.nome} nas unidades`);
      // Até a etapa 3, banco de conexão e de financiamento ainda é texto: conta-se pelo nome, e a tela diz que é por nome.
      if (minhas.some((m: Qualquer) => m.categoria === "financeira")) {
        const porNome = (x: Qualquer) => (x.banco ?? "").trim().toLowerCase() === e.nome.trim().toLowerCase();
        const nConx = conexoesAtivas.filter(porNome).length;
        const nFin = financiamentos.filter(porNome).length;
        if (nConx) ligacoes.push(`${nConx} ${nConx === 1 ? "conexão bancária diz" : "conexões bancárias dizem"} «${e.nome}» (por nome)`);
        if (nFin) ligacoes.push(`${nFin} ${nFin === 1 ? "financiamento diz" : "financiamentos dizem"} «${e.nome}» (por nome)`);
      }
      return {
        id: e.id,
        nome: e.nome,
        razaoSocial: e.razao_social,
        cnpj: e.cnpj,
        documento: e.documento,
        site: e.site,
        logo: e.logo,
        cor: e.cor,
        ativo: e.ativo !== false,
        categorias: minhas.map((m: Qualquer) => ({ slug: m.categoria, valores: m.valores ?? {} })),
        ligacoes,
      };
    });
    return { categorias, empresas };
  });

const textoOpc = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .transform((s) => (s && s.trim() ? s.trim() : null));

export const salvarEmpresa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid().nullable(),
      nome: z.string().trim().min(1).max(120),
      razaoSocial: textoOpc(200),
      documento: z.enum(["cnpj", "exterior", "a_cadastrar"]),
      cnpj: textoOpc(20),
      site: textoOpc(200),
      categorias: z.array(z.object({ slug: z.string().max(40), valores: z.record(z.string(), z.string().max(300)) })).max(20),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const cnpj = data.documento === "cnpj" ? (data.cnpj ?? "").replace(/\D/g, "") : null;
    const erro = erroDaEmpresa({ nome: data.nome, documento: data.documento, cnpj });
    if (erro) throw new Error(erro);
    const sb = await admin();

    if (cnpj) {
      const dono = await sb.from("entidades_juridicas").select("id, nome").eq("cnpj", cnpj).maybeSingle();
      if (dono.error) throw new Error(dono.error.message);
      if (dono.data && dono.data.id !== data.id) throw new Error(`Este CNPJ já está cadastrado em «${dono.data.nome}».`);
    }
    const linha = { nome: data.nome, razao_social: data.razaoSocial, documento: data.documento, cnpj, site: data.site, atualizado_em: new Date().toISOString() };
    let id = data.id;
    if (id) {
      const r = await sb.from("entidades_juridicas").update(linha).eq("id", id);
      if (r.error) throw new Error(r.error.message);
    } else {
      const r = await sb.from("entidades_juridicas").insert(linha).select("id").single();
      if (r.error) throw new Error(r.error.message);
      id = r.data.id as string;
    }

    // Categorias: as marcadas ficam ativas (com os valores); as que saíram ficam inativas — nada se apaga.
    const atuais = await sb.from("m4_entidade_categorias").select("categoria").eq("entidade_id", id);
    if (atuais.error) throw new Error(atuais.error.message);
    const agora = new Date().toISOString();
    if (data.categorias.length) {
      const r = await sb.from("m4_entidade_categorias").upsert(
        data.categorias.map((c) => ({ entidade_id: id, categoria: c.slug, valores: c.valores, ativo: true, atualizado_em: agora })),
        { onConflict: "entidade_id,categoria" },
      );
      if (r.error) throw new Error(r.error.message);
    }
    const sairam = (atuais.data ?? []).map((c: Qualquer) => c.categoria).filter((s: string) => !data.categorias.some((c) => c.slug === s));
    if (sairam.length) {
      const r = await sb.from("m4_entidade_categorias").update({ ativo: false, atualizado_em: agora }).eq("entidade_id", id).in("categoria", sairam);
      if (r.error) throw new Error(r.error.message);
    }
    return { ok: true as const, id };
  });
