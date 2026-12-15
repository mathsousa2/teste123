import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { soDigitos } from "@/lib/m4/cadastro";
import { candidatosDeId, erroDoDocumento, mascararCpf, primeiroIdLivre, slugDoCliente, type ClienteLinha, type DadosClientes } from "@/lib/m4/clientes";
import { formatarCnpj } from "@/lib/m4/unidades";

/**
 * Configurações › Empresas e marcas › Clientes. O cliente (`m4_empresas`, tipo 'academia') é um TITULAR — pessoa
 * física ou empresa, em `entidades_juridicas` — mais as academias dele (D-38); o nome do grupo é só apelido.
 * Criar cliente é só da plataforma (D-43: vender não está decidido). Ler: só os clientes que a pessoa administra
 * (D-34 — o admin da plataforma só vê um cliente se for Diretor nele ou estiver autorizado).
 * Escrita com a chave do servidor DEPOIS da conferência.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

const acesso = () => import("@/lib/m4/acessoCliente.server");

async function souAdminM4(supabase: Qualquer, uid: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  if (error) throw new Error("Não consegui conferir sua permissão: " + error.message);
  return data === true;
}

export const listarClientes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DadosClientes> => {
    const a = await acesso();
    const [meusTodos, podeCriar] = await Promise.all([a.meusClientesAdmin(context.supabase), souAdminM4(context.supabase, context.userId)]);
    const meus = meusTodos.filter((id) => id !== "m4");
    if (!meus.length) return { clientes: [], podeCriar };
    const sb = await admin();
    const [emp, uni] = await Promise.all([
      sb.from("m4_empresas").select("id, nome, entidade_id").in("id", meus).order("nome"),
      sb.from("m4_unidades").select("empresa_id").in("empresa_id", meus),
    ]);
    if (emp.error) throw new Error("Não consegui ler os clientes: " + emp.error.message);
    if (uni.error) throw new Error("Não consegui ler as academias: " + uni.error.message);
    const eids = [...new Set(((emp.data ?? []) as Qualquer[]).map((e) => e.entidade_id).filter(Boolean))] as string[];
    const ent = eids.length
      ? await sb.from("entidades_juridicas").select("id, nome, razao_social, documento, cpf, cnpj").in("id", eids)
      : { data: [], error: null };
    if (ent.error) throw new Error("Não consegui ler os titulares: " + ent.error.message);

    const clientes: ClienteLinha[] = ((emp.data ?? []) as Qualquer[]).map((e) => {
      const t = ((ent.data ?? []) as Qualquer[]).find((x) => x.id === e.entidade_id);
      const tipo = t?.documento === "cpf" ? "pf" : t?.documento === "cnpj" ? "pj" : null;
      return {
        id: e.id,
        nome: e.nome,
        titular: t
          ? {
              nome: (tipo === "pj" ? t.razao_social : null) || t.nome,
              tipo,
              // CPF é dado pessoal: só o miolo. CNPJ é público: inteiro.
              documento: tipo === "pf" ? mascararCpf(t.cpf) : tipo === "pj" ? formatarCnpj(t.cnpj) : "",
            }
          : null,
        academias: ((uni.data ?? []) as Qualquer[]).filter((u) => u.empresa_id === e.id).length,
      };
    });
    return { clientes, podeCriar };
  });

export const criarCliente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        titular: z
          .object({
            tipo: z.enum(["pf", "pj"]),
            documento: z.string().max(30).transform(soDigitos),
            nome: z.string().trim().min(2, "Nome do titular com 2 letras ou mais.").max(200),
          })
          .superRefine((t, ctx) => {
            const erro = erroDoDocumento(t.tipo, t.documento);
            if (erro) ctx.addIssue({ code: z.ZodIssueCode.custom, message: erro, path: ["documento"] });
          }),
        apelido: z
          .string()
          .trim()
          .max(120)
          .nullable()
          .optional()
          .transform((v) => (v ? v : null)),
        souDiretor: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const sb = await admin();
    const pf = d.titular.tipo === "pf";
    const col = pf ? "cpf" : "cnpj";

    // 1) O titular: o que já existe com este documento, ou um novo.
    const ja = await sb.from("entidades_juridicas").select("id, nome").eq(col, d.titular.documento).maybeSingle();
    if (ja.error) throw new Error("Não consegui procurar o titular: " + ja.error.message);
    let entidadeId: string;
    if (ja.data) {
      entidadeId = ja.data.id as string;
      // Um titular, um cliente: não abre um segundo cliente para o mesmo documento.
      const dono = await sb.from("m4_empresas").select("id").eq("entidade_id", entidadeId).limit(1);
      if (dono.error) throw new Error("Não consegui conferir o titular: " + dono.error.message);
      if ((dono.data ?? []).length) throw new Error(`Este ${pf ? "CPF" : "CNPJ"} já é titular de um cliente.`);
    } else {
      const linha = pf
        ? { nome: d.titular.nome, documento: "cpf", cpf: d.titular.documento }
        : { nome: d.titular.nome, documento: "cnpj", cnpj: d.titular.documento, razao_social: d.titular.nome };
      const r = await sb.from("entidades_juridicas").insert(linha).select("id").single();
      if (r.error) throw new Error("Não consegui cadastrar o titular: " + r.error.message);
      entidadeId = r.data.id as string;
    }

    // 2) O id: do apelido (ou do nome do titular); não pode colidir com cliente nem com marca (o endereço /<id>/).
    const base = slugDoCliente(d.apelido ?? d.titular.nome);
    const cands = candidatosDeId(base);
    const [ce, cm] = await Promise.all([
      sb.from("m4_empresas").select("id").in("id", cands),
      sb.from("m4_marca_fichas").select("id").in("id", cands),
    ]);
    if (ce.error || cm.error) throw new Error("Não consegui conferir o endereço do cliente: " + (ce.error ?? cm.error).message);
    const ocupados = [...((ce.data ?? []) as Qualquer[]), ...((cm.data ?? []) as Qualquer[])].map((x) => x.id as string);
    const id = primeiroIdLivre(base, ocupados);
    if (!id) throw new Error("Não achei um endereço livre para este cliente; use outro apelido.");

    // 3) O cliente.
    const r = await sb.from("m4_empresas").insert({ id, nome: d.apelido ?? d.titular.nome, tipo: "academia", entidade_id: entidadeId });
    if (r.error) throw new Error(r.error.code === "23505" ? "Outro cliente acabou de usar este endereço; tente de novo." : "Não consegui criar o cliente: " + r.error.message);

    // 4) Quem criou vira Diretor (senão, pela D-34, nem enxerga o cliente que acabou de criar).
    if (d.souDiretor) {
      const at = await sb.from("m4_atuacoes").insert({
        user_id: context.userId,
        empresa_id: id,
        cargo: "diretor",
        todas_unidades: true,
        criado_por: context.userId,
      });
      if (at.error) throw new Error(`O cliente foi criado (${id}), mas não consegui pôr você como Diretor: ${at.error.message}`);
    }
    return { id };
  });

/**
 * Editar o titular e o apelido de um cliente que já existe (D-45, 14/12/2026: o cliente que se chamava «Gaviões» é o
 * franqueado; o titular provisório é a pessoa física dele, até a reunião com o contador). Quem administra o cliente
 * edita. O documento é digitado na tela (CPF nunca passa pela conversa). O id do cliente não muda.
 */
export const editarCliente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().min(1).max(40),
        titular: z
          .object({
            tipo: z.enum(["pf", "pj"]),
            documento: z.string().max(30).transform(soDigitos),
            nome: z.string().trim().min(2, "Nome do titular com 2 letras ou mais.").max(200),
          })
          .superRefine((t, ctx) => {
            const erro = erroDoDocumento(t.tipo, t.documento);
            if (erro) ctx.addIssue({ code: z.ZodIssueCode.custom, message: erro, path: ["documento"] });
          }),
        apelido: z.string().trim().max(120).nullable().optional().transform((v) => (v ? v : null)),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    if (d.id === "m4") throw new Error("A M4 se edita em Configurações › Empresa.");
    await (await acesso()).exigirAdminDoCliente(context.supabase, context.userId, d.id);
    const sb = await admin();
    const pf = d.titular.tipo === "pf";
    const col = pf ? "cpf" : "cnpj";
    const ja = await sb.from("entidades_juridicas").select("id").eq(col, d.titular.documento).maybeSingle();
    if (ja.error) throw new Error("Não consegui procurar o titular: " + ja.error.message);
    let entidadeId: string;
    if (ja.data) {
      entidadeId = ja.data.id as string;
      const dono = await sb.from("m4_empresas").select("id").eq("entidade_id", entidadeId).neq("id", d.id).limit(1);
      if (dono.error) throw new Error("Não consegui conferir o titular: " + dono.error.message);
      if ((dono.data ?? []).length) throw new Error(`Este ${pf ? "CPF" : "CNPJ"} já é titular de outro cliente.`);
    } else {
      const linha = pf
        ? { nome: d.titular.nome, documento: "cpf", cpf: d.titular.documento }
        : { nome: d.titular.nome, documento: "cnpj", cnpj: d.titular.documento, razao_social: d.titular.nome };
      const r = await sb.from("entidades_juridicas").insert(linha).select("id").single();
      if (r.error) throw new Error("Não consegui cadastrar o titular: " + r.error.message);
      entidadeId = r.data.id as string;
    }
    const u = await sb.from("m4_empresas").update({ entidade_id: entidadeId, nome: d.apelido ?? d.titular.nome }).eq("id", d.id);
    if (u.error) throw new Error("Não consegui salvar o cliente: " + u.error.message);
    return { ok: true as const };
  });
