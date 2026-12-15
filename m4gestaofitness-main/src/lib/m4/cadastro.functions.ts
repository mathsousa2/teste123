import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAIL_M4 } from "@/lib/modules/registry";
import {
  TIPOS_VINCULO,
  cpfValido,
  hashDoToken,
  linkDoConvite,
  soDigitos,
  textoDasUnidades,
  type CadastroPendente,
  type MinhaAtuacao,
  type UnidadeM4,
  type ColaboradorLinha,
  type DadosPessoas,
} from "@/lib/m4/cadastro";

/**
 * Pessoas e acessos no modelo novo (0187).
 *
 * - O pré-cadastro mora em `m4_cadastros`; o navegador só LÊ (policy de admin).
 *   Toda escrita passa por aqui, com `supabaseAdmin`, depois de conferir que
 *   quem pede administra o M4 (`has_role(admin)`, que já inclui `m4_admins`).
 * - O convite é um token nosso (32 bytes); no banco fica só o hash.
 * - O aceite é público: a pessoa confirma o CPF e cria e-mail e senha. A conta
 *   nasce aqui; perfil aprovado + vínculo + atuação nascem juntos em
 *   `m4_cadastro_ativar` (tudo ou nada).
 */

const DIAS_DE_VALIDADE = 7;

function origem(): string {
  return (
    process.env["SITE_URL"] ||
    process.env["PUBLIC_SITE_URL"] ||
    "https://m4gestaofitness.com.br"
  ).replace(/\/+$/, "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/**
 * Quem pode cadastrar: quem administra o M4 (tudo) ou quem tem «editar» em Equipe
 * pelo cargo (camada 2, `m4_pode`). Este último só nas unidades que cobre e só em
 * cargos ABAIXO do seu na hierarquia (`m4_cargos.superior`).
 */
interface Poder {
  admin: boolean;
  unidades: Set<string>;
  cargos: Set<string>;
}

async function poderDeEquipe(supabase: Qualquer, uid: string): Promise<Poder> {
  const { data: ehAdmin, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  if (error) throw new Error("Não consegui conferir sua permissão: " + error.message);
  const adm = await admin();
  const [{ data: unis, error: eu }, { data: cargos, error: ec }] = await Promise.all([
    adm.from("m4_unidades").select("id"),
    adm.from("m4_cargos").select("key, superior"),
  ]);
  if (eu || ec) throw new Error("Não consegui ler unidades e cargos.");
  if (ehAdmin === true) {
    return { admin: true, unidades: new Set((unis ?? []).map((u: Qualquer) => u.id)), cargos: new Set((cargos ?? []).map((c: Qualquer) => c.key)) };
  }
  const unidades = new Set<string>();
  const pode = await Promise.all(
    (unis ?? []).map((u: Qualquer) =>
      adm.rpc("m4_pode", { _uid: uid, _frentes: ["equipe"], _niveis: ["editar"], _unidade: u.id }).then((r: Qualquer) => [u.id, r.data === true] as const),
    ),
  );
  for (const [id, ok] of pode) if (ok) unidades.add(id);
  if (!unidades.size) throw new Error("Cadastrar colaborador é de quem tem «editar» no M4 Equipe.");

  const { data: meus } = await adm.from("m4_atuacoes").select("cargo").eq("user_id", uid);
  const filhos = new Map<string, string[]>();
  for (const c of cargos ?? []) if (c.superior) filhos.set(c.superior, [...(filhos.get(c.superior) ?? []), c.key]);
  const abaixo = new Set<string>();
  const fila = (meus ?? []).map((m: Qualquer) => m.cargo as string);
  while (fila.length) for (const f of filhos.get(fila.shift()!) ?? []) if (!abaixo.has(f)) { abaixo.add(f); fila.push(f); }
  return { admin: false, unidades, cargos: abaixo };
}

function novoToken(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Buffer.from(b).toString("base64url");
}

async function enviarEmail(o: {
  email: string;
  nome: string;
  quemConvidou: string;
  cargo: string;
  escopo: string;
  link: string;
}) {
  const { buildInviteEmail } = await import("@/lib/shared/inviteEmail");
  const built = buildInviteEmail(MAIL_M4, {
    inviteeName: o.nome,
    inviterName: o.quemConvidou,
    roleLabel: o.cargo,
    scopeLabel: o.escopo,
    scopeAll: !o.escopo,
    actionLink: o.link,
  });
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) throw new Error("RESEND_API_KEY não configurada.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_M4.from, to: [o.email], subject: built.subject, html: built.html, text: built.text }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`O e-mail não saiu (${res.status}): ${t}`);
  }
}

/** Lista de quem já está no modelo novo + convites em aberto + o catálogo do formulário. */
export const listarPessoas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DadosPessoas> => {
    const poder = await poderDeEquipe(context.supabase as Qualquer, context.userId);
    // Lê com a chave do servidor depois de conferir o poder: o recorte é feito aqui.
    const sb = await admin();
    const [emp, uni, car, atu, aun, vin, cad] = await Promise.all([
      sb.from("m4_empresas").select("id, nome, tipo").order("nome"),
      sb.from("m4_unidades").select("id, empresa_id, nome").order("nome"),
      sb.from("m4_cargos").select("key, nome, escopo, ordem").order("ordem"),
      sb.from("m4_atuacoes").select("id, user_id, empresa_id, cargo, todas_unidades"),
      sb.from("m4_atuacao_unidades").select("atuacao_id, unidade_id"),
      sb.from("m4_vinculos").select("user_id, empresa_id, contratante_unidade_id, tipo_vinculo, desde, ate"),
      sb.from("m4_cadastros")
        .select("id, status, origem, nome, cpf, pais, celular, email, contratante_empresa_id, contratante_unidade_id, tipo_vinculo, inicio, empresa_id, cargo, todas_unidades, unidades, expira_em, convite_por_email, criado_em, enviado_rh_em, whatsapp_status, whatsapp_erro")
        .in("status", ["convite_enviado", "aguardando_rh"])
        .order("criado_em", { ascending: false }),
    ]);
    const falha = [emp, uni, car, atu, aun, vin, cad].find((r) => r.error);
    if (falha) throw new Error("Não consegui ler as pessoas: " + falha.error.message);

    const ids = [...new Set<string>([...(atu.data ?? []).map((a: Qualquer) => a.user_id), ...(vin.data ?? []).map((v: Qualquer) => v.user_id)])];
    let perfis: Qualquer[] = [];
    if (ids.length) {
      const p = await (await admin()).from("profiles").select("id, display_name, email, phone, archived_at").in("id", ids);
      if (p.error) throw new Error("Não consegui ler os perfis: " + p.error.message);
      perfis = p.data ?? [];
    }

    const unidadesDe = new Map<string, string[]>();
    for (const r of aun.data ?? []) unidadesDe.set(r.atuacao_id, [...(unidadesDe.get(r.atuacao_id) ?? []), r.unidade_id]);

    const colaboradores: ColaboradorLinha[] = perfis
      .filter((p) => !p.archived_at)
      .map((p) => {
        const v = (vin.data ?? []).find((x: Qualquer) => x.user_id === p.id && !x.ate) ?? null;
        return {
          userId: p.id,
          nome: p.display_name ?? (p.email ?? "").split("@")[0] ?? "—",
          email: p.email ?? null,
          celular: p.phone ?? null,
          contratante: v ? { empresaId: v.empresa_id, unidadeId: v.contratante_unidade_id, tipo: v.tipo_vinculo } : null,
          atuacoes: (atu.data ?? [])
            .filter((a: Qualquer) => a.user_id === p.id)
            .map((a: Qualquer) => ({ empresaId: a.empresa_id, cargo: a.cargo, todas: a.todas_unidades, unidades: unidadesDe.get(a.id) ?? [] })),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    const pendentes: CadastroPendente[] = (cad.data ?? []).map((c: Qualquer) => ({
      id: c.id,
      status: c.status,
      origem: c.origem,
      nome: c.nome,
      cpf: c.cpf,
      pais: c.pais,
      inicio: c.inicio,
      enviadoRhEm: c.enviado_rh_em,
      whatsapp: c.whatsapp_status,
      whatsappErro: c.whatsapp_erro,
      celular: c.celular,
      email: c.email,
      contratante: { empresaId: c.contratante_empresa_id, unidadeId: c.contratante_unidade_id, tipo: c.tipo_vinculo },
      empresaId: c.empresa_id,
      cargo: c.cargo,
      todas: c.todas_unidades,
      unidades: c.unidades ?? [],
      expiraEm: c.expira_em,
      porEmail: c.convite_por_email,
      criadoEm: c.criado_em,
    }));

    // Quem não administra vê só o que toca as unidades que cobre.
    const toca = (ids: (string | null)[]) => poder.admin || ids.some((id) => !!id && poder.unidades.has(id));
    const unidades = (uni.data ?? [])
      .map((u: Qualquer) => ({ id: u.id, empresaId: u.empresa_id, nome: u.nome }))
      .filter((u: Qualquer) => poder.unidades.has(u.id));
    const todasDa = (empresaId: string) => (uni.data ?? []).filter((u: Qualquer) => u.empresa_id === empresaId).map((u: Qualquer) => u.id as string);
    return {
      empresas: (emp.data ?? []).filter((e: Qualquer) => unidades.some((u: Qualquer) => u.empresaId === e.id)),
      unidades,
      cargos: (car.data ?? []).filter((c: Qualquer) => poder.cargos.has(c.key)).map((c: Qualquer) => ({ key: c.key, nome: c.nome, escopo: c.escopo })),
      colaboradores: colaboradores.filter((p) =>
        toca([p.contratante?.unidadeId ?? null, ...p.atuacoes.flatMap((a) => (a.todas ? todasDa(a.empresaId) : a.unidades))]),
      ),
      pendentes: pendentes.filter((c) => toca([c.contratante.unidadeId, ...(c.todas ? todasDa(c.empresaId) : c.unidades)])),
      podeTudo: poder.admin,
    };
  });

const ENTRADA_CADASTRO = z.object({
  nome: z.string().trim().min(2, "Escreva o nome completo."),
  cpf: z.string().transform(soDigitos).refine(cpfValido, "CPF inválido."),
  pais: z.string().regex(/^[A-Z]{2}$/).default("BR"),
  celular: z.string().regex(/^\+[0-9]{8,15}$/, "Celular com DDI, só números.").nullable(),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").nullable(),
  contratanteEmpresaId: z.string().min(1),
  contratanteUnidadeId: z.string().uuid().nullable(),
  tipoVinculo: z.enum(TIPOS_VINCULO.map((t) => t.key) as [string, ...string[]]),
  inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  empresaId: z.string().min(1),
  cargo: z.string().min(1),
  todasUnidades: z.boolean(),
  unidades: z.array(z.string().uuid()),
}).refine((d) => d.celular || d.email, { message: "Informe o celular ou o e-mail — é por onde o convite chega." })
  .refine((d) => d.todasUnidades || d.unidades.length > 0, { message: "Marque ao menos uma unidade, ou «todas»." });

export type EntradaCadastro = z.input<typeof ENTRADA_CADASTRO>;

async function nomeDe(uid: string): Promise<string> {
  const { data } = await (await admin()).from("profiles").select("display_name, email").eq("id", uid).maybeSingle();
  return data?.display_name ?? (data?.email ?? "").split("@")[0] ?? "A M4";
}

/** Confere quem cadastra × unidades e cargo; devolve as unidades lidas. */
async function conferirEntrada(data: z.output<typeof ENTRADA_CADASTRO>, supabase: Qualquer, uid: string) {
  const poder = await poderDeEquipe(supabase, uid);
  const adm = await admin();
  if (!poder.cargos.has(data.cargo)) throw new Error("Você só cadastra em cargos abaixo do seu.");
  // A unidade de quem contrata tem de ser da empresa que contrata; as unidades onde atua, da empresa onde atua.
  const { data: unis, error: eu } = await adm.from("m4_unidades").select("id, empresa_id, nome");
  if (eu) throw new Error(eu.message);
  const daEmpresa = (id: string, emp: string) => (unis ?? []).some((u: Qualquer) => u.id === id && u.empresa_id === emp);
  if (data.contratanteUnidadeId && !daEmpresa(data.contratanteUnidadeId, data.contratanteEmpresaId)) {
    throw new Error("A unidade de quem contrata não é dessa empresa.");
  }
  if (data.unidades.some((u) => !daEmpresa(u, data.empresaId))) throw new Error("Há unidade marcada que não é da empresa onde a pessoa atua.");
  if (!poder.admin) {
    const alvo = [
      ...(data.contratanteUnidadeId ? [data.contratanteUnidadeId] : []),
      ...(data.todasUnidades ? (unis ?? []).filter((u: Qualquer) => u.empresa_id === data.empresaId).map((u: Qualquer) => u.id) : data.unidades),
    ];
    if (alvo.some((u: string) => !poder.unidades.has(u))) throw new Error("Há unidade fora das que você cobre no M4 Equipe.");
  }
  if (data.email) {
    const { data: ja } = await adm.from("profiles").select("id").ilike("email", data.email).maybeSingle();
    if (ja) throw new Error("Já existe uma conta com esse e-mail. Ajuste o acesso dela na lista, em vez de cadastrar de novo.");
  }
  return { adm, unis: (unis ?? []) as Qualquer[] };
}

const colunasDaEntrada = (data: z.output<typeof ENTRADA_CADASTRO>) => ({
  nome: data.nome,
  cpf: data.cpf,
  pais: data.pais,
  celular: data.celular,
  email: data.email,
  contratante_empresa_id: data.contratanteEmpresaId,
  contratante_unidade_id: data.contratanteUnidadeId,
  tipo_vinculo: data.tipoVinculo,
  inicio: data.inicio,
  empresa_id: data.empresaId,
  cargo: data.cargo,
  todas_unidades: data.todasUnidades,
  unidades: data.todasUnidades ? [] : data.unidades,
  convite_por_email: !!data.email,
});

function erroDeCpfAberto(error: { message: string }): never {
  if (String(error.message).includes("m4_cadastros_um_aberto_por_cpf")) {
    throw new Error("Já há um cadastro em aberto para esse CPF (convite ou ficha com o RH). Veja na lista do M4 Equipe.");
  }
  throw new Error(error.message);
}

/**
 * Manda o convite por TODOS os canais preenchidos (Gustavo, 09/12): e-mail, se houver, e
 * WhatsApp, se houver celular. Falha de um canal não derruba o outro; o do WhatsApp fica gravado.
 */
async function mandarConvite(o: {
  adm: Qualquer; id: string; uid: string; link: string; unis: Qualquer[];
  nome: string; email: string | null; celular: string | null; cargo: string; todas: boolean; unidades: string[];
}): Promise<{ emailFalhou: string | null; whatsapp: "enviado" | "falhou" | null; whatsappErro: string | null }> {
  const { data: cargo } = await o.adm.from("m4_cargos").select("nome").eq("key", o.cargo).maybeSingle();
  const cargoNome: string = cargo?.nome ?? o.cargo;
  const escopo = o.todas ? "" : o.unis.filter((u: Qualquer) => o.unidades.includes(u.id)).map((u: Qualquer) => u.nome).join(", ");
  const quem = await nomeDe(o.uid);
  let emailFalhou: string | null = null;
  if (o.email) {
    try {
      await enviarEmail({ email: o.email, nome: o.nome, quemConvidou: quem, cargo: cargoNome, escopo, link: o.link });
    } catch (e) {
      emailFalhou = e instanceof Error ? e.message : String(e);
    }
  }
  let whatsapp: "enviado" | "falhou" | null = null;
  let whatsappErro: string | null = null;
  if (o.celular) {
    const primeiro = o.nome.trim().split(/\s+/)[0] ?? "";
    const texto = `${primeiro}, este é o seu convite para acessar a M4 como ${cargoNome}${escopo ? ` (${escopo})` : ""}: ${o.link} No link você confirma o seu CPF e cria e-mail e senha. Vale por ${DIAS_DE_VALIDADE} dias.`;
    try {
      const { enviarConviteDeAcessoPeloWhatsApp } = await import("@/lib/assessor/deps.server");
      const r = await enviarConviteDeAcessoPeloWhatsApp(o.celular, quem, texto);
      whatsapp = r.ok ? "enviado" : "falhou";
      whatsappErro = r.ok ? null : (r.erro ?? "erro desconhecido");
    } catch (e) {
      whatsapp = "falhou";
      whatsappErro = e instanceof Error ? e.message : String(e);
    }
    await o.adm.from("m4_cadastros")
      .update({ whatsapp_status: whatsapp, whatsapp_erro: whatsappErro, whatsapp_em: new Date().toISOString() })
      .eq("id", o.id);
  }
  return { emailFalhou, whatsapp, whatsappErro };
}

/** Pelo M4 Equipe: cria o cadastro e já manda o convite (WhatsApp e e-mail, se preenchidos). */
export const criarCadastro = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: EntradaCadastro) => ENTRADA_CADASTRO.parse(d))
  .handler(async ({ data, context }) => {
    const { adm, unis } = await conferirEntrada(data, context.supabase as Qualquer, context.userId);
    const token = novoToken();
    const expira = new Date(Date.now() + DIAS_DE_VALIDADE * 864e5).toISOString();
    const { data: novo, error } = await adm.from("m4_cadastros").insert({
      ...colunasDaEntrada(data),
      origem: "equipe",
      token_hash: await hashDoToken(token),
      expira_em: expira,
      criado_por: context.userId,
    }).select("id").single();
    if (error) erroDeCpfAberto(error);
    const link = linkDoConvite(origem(), token);
    const envio = await mandarConvite({
      adm, id: novo.id, uid: context.userId, link, unis,
      nome: data.nome, email: data.email, celular: data.celular, cargo: data.cargo, todas: data.todasUnidades, unidades: data.unidades,
    });
    return { id: novo.id as string, link, expiraEm: expira, ...envio };
  });

/**
 * Pelas Configurações: abre a ficha e manda ao RH, SEM convite (sem token). O RH confere e
 * completa no M4 Equipe e convida de lá (`concluirCadastroRh`).
 */
export const abrirFichaParaRh = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: EntradaCadastro) => ENTRADA_CADASTRO.parse(d))
  .handler(async ({ data, context }) => {
    const { adm } = await conferirEntrada(data, context.supabase as Qualquer, context.userId);
    const agora = new Date().toISOString();
    const { data: novo, error } = await adm.from("m4_cadastros").insert({
      ...colunasDaEntrada(data),
      status: "aguardando_rh",
      origem: "configuracoes",
      enviado_rh_por: context.userId,
      enviado_rh_em: agora,
      criado_por: context.userId,
    }).select("id").single();
    if (error) erroDeCpfAberto(error);
    return { id: novo.id as string };
  });

/** O RH conclui a ficha que veio das Configurações (pode corrigir tudo) e convida. */
export const concluirCadastroRh = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; entrada: EntradaCadastro }) =>
    z.object({ id: z.string().uuid(), entrada: ENTRADA_CADASTRO }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirPoderSobreCadastro(context.supabase as Qualquer, context.userId, data.id);
    const { adm, unis } = await conferirEntrada(data.entrada, context.supabase as Qualquer, context.userId);
    const token = novoToken();
    const expira = new Date(Date.now() + DIAS_DE_VALIDADE * 864e5).toISOString();
    const { data: c, error } = await adm.from("m4_cadastros")
      .update({ ...colunasDaEntrada(data.entrada), status: "convite_enviado", token_hash: await hashDoToken(token), expira_em: expira })
      .eq("id", data.id).eq("status", "aguardando_rh")
      .select("id").maybeSingle();
    if (error) erroDeCpfAberto(error);
    if (!c) throw new Error("Essa ficha já foi concluída ou cancelada.");
    const link = linkDoConvite(origem(), token);
    const e = data.entrada;
    const envio = await mandarConvite({
      adm, id: data.id, uid: context.userId, link, unis,
      nome: e.nome, email: e.email, celular: e.celular, cargo: e.cargo, todas: e.todasUnidades, unidades: e.unidades,
    });
    return { id: data.id, link, expiraEm: expira, ...envio };
  });

/** Reenviar/cancelar: quem não administra só mexe em convite das unidades que cobre. */
async function exigirPoderSobreCadastro(supabase: Qualquer, uid: string, id: string) {
  const poder = await poderDeEquipe(supabase, uid);
  if (poder.admin) return;
  const adm = await admin();
  const { data: c } = await adm.from("m4_cadastros").select("contratante_unidade_id, empresa_id, todas_unidades, unidades").eq("id", id).maybeSingle();
  if (!c) throw new Error("Convite não encontrado.");
  let alvo: string[] = [...(c.contratante_unidade_id ? [c.contratante_unidade_id] : []), ...(c.unidades ?? [])];
  if (c.todas_unidades) {
    const { data: u } = await adm.from("m4_unidades").select("id").eq("empresa_id", c.empresa_id);
    alvo = [...alvo, ...(u ?? []).map((x: Qualquer) => x.id)];
  }
  if (!alvo.some((u) => poder.unidades.has(u))) throw new Error("Esse convite é de unidade que você não cobre.");
}

/** Gera um link novo (o antigo deixa de valer) e reenvia o e-mail, se houver. */
export const reenviarConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirPoderSobreCadastro(context.supabase as Qualquer, context.userId, data.id);
    const adm = await admin();
    const token = novoToken();
    const expira = new Date(Date.now() + DIAS_DE_VALIDADE * 864e5).toISOString();
    const { data: c, error } = await adm.from("m4_cadastros")
      .update({ token_hash: await hashDoToken(token), expira_em: expira })
      .eq("id", data.id).eq("status", "convite_enviado")
      .select("nome, email, celular, cargo, todas_unidades, unidades").maybeSingle();
    if (error) throw new Error(error.message);
    if (!c) throw new Error("Esse convite já foi aceito ou cancelado.");
    const link = linkDoConvite(origem(), token);
    const { data: unis } = await adm.from("m4_unidades").select("id, nome");
    const envio = await mandarConvite({
      adm, id: data.id, uid: context.userId, link, unis: unis ?? [],
      nome: c.nome, email: c.email, celular: c.celular, cargo: c.cargo, todas: c.todas_unidades, unidades: c.unidades ?? [],
    });
    return { link, expiraEm: expira, ...envio };
  });

/** Cancelar não apaga: o cadastro fica com status «cancelado». */
export const cancelarConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirPoderSobreCadastro(context.supabase as Qualquer, context.userId, data.id);
    const { data: c, error } = await (await admin()).from("m4_cadastros")
      .update({ status: "cancelado", cancelado_em: new Date().toISOString(), token_hash: null })
      .eq("id", data.id).in("status", ["convite_enviado", "aguardando_rh"]).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!c) throw new Error("Esse convite já foi aceito ou cancelado.");
    return { ok: true as const };
  });

async function cadastroDoToken(token: string): Promise<Qualquer | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const { data, error } = await (await admin()).from("m4_cadastros")
    .select("id, nome, cpf, celular, email, empresa_id, cargo, todas_unidades, unidades, status, expira_em")
    .eq("token_hash", await hashDoToken(token)).maybeSingle();
  if (error) throw new Error("Não consegui ler o convite agora. Tente de novo em instantes.");
  return data ?? null;
}

/** Página pública: o que o convite oferece. Não revela CPF, celular nem e-mail. */
export const lerConviteM4 = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => z.object({ token: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => {
    const c = await cadastroDoToken(data.token);
    if (!c || c.status !== "convite_enviado") return { estado: "invalido" as const };
    if (new Date(c.expira_em) < new Date()) return { estado: "vencido" as const };
    const adm = await admin();
    const [{ data: emp }, { data: cargo }, { data: unis }] = await Promise.all([
      adm.from("m4_empresas").select("nome").eq("id", c.empresa_id).maybeSingle(),
      adm.from("m4_cargos").select("nome").eq("key", c.cargo).maybeSingle(),
      adm.from("m4_unidades").select("id, nome").eq("empresa_id", c.empresa_id),
    ]);
    return {
      estado: "ok" as const,
      primeiroNome: String(c.nome).split(/\s+/)[0],
      empresa: emp?.nome ?? c.empresa_id,
      cargo: cargo?.nome ?? c.cargo,
      unidades: c.todas_unidades ? ["Todas as unidades"] : (unis ?? []).filter((u: Qualquer) => (c.unidades ?? []).includes(u.id)).map((u: Qualquer) => u.nome),
      temEmail: !!c.email,
    };
  });

const ENTRADA_ACEITE = z.object({
  token: z.string().max(100),
  cpf: z.string().transform(soDigitos),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  senha: z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72),
});

/** O aceite: confere o CPF, cria a conta e ativa o cadastro. */
export const aceitarConviteM4 = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof ENTRADA_ACEITE>) => ENTRADA_ACEITE.parse(d))
  .handler(async ({ data }) => {
    const c = await cadastroDoToken(data.token);
    if (!c || c.status !== "convite_enviado") return { ok: false as const, motivo: "Este convite não vale mais. Peça um novo a quem cadastrou você." };
    if (new Date(c.expira_em) < new Date()) return { ok: false as const, motivo: "Este convite venceu. Peça um novo a quem cadastrou você." };
    if (soDigitos(data.cpf) !== c.cpf) return { ok: false as const, motivo: "O CPF não confere com o do cadastro." };
    if (c.email && c.email.toLowerCase() !== data.email) {
      return { ok: false as const, motivo: "Use o e-mail que está no seu cadastro. Para trocar, fale com quem cadastrou você." };
    }

    const adm = await admin();
    const criado = await adm.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: { display_name: c.nome },
    });
    if (criado.error) {
      const m = String(criado.error.message || "").toLowerCase();
      if (m.includes("already") || m.includes("registered") || m.includes("exists")) {
        return { ok: false as const, motivo: "Já existe uma conta com esse e-mail. Use outro, ou peça a quem cadastrou você para ajustar o acesso dessa conta." };
      }
      if (m.includes("password")) return { ok: false as const, motivo: "Essa senha não foi aceita. Use uma mais longa, com letras e números." };
      throw new Error(criado.error.message);
    }
    const uid = criado.data.user.id as string;
    const { error } = await adm.rpc("m4_cadastro_ativar", { _cadastro: c.id, _uid: uid, _celular: null });
    if (error) {
      // A conta nasceu e a ativação falhou: a conta fica pendente (não entra em nada)
      // e o convite continua em aberto. Não se apaga usuário daqui.
      throw new Error("Sua conta foi criada, mas o acesso não foi liberado: " + error.message + ". Avise quem cadastrou você.");
    }
    return { ok: true as const, email: data.email };
  });

/**
 * A função da PRÓPRIA pessoa no modelo novo (Meu perfil › Minha função): empresa,
 * cargo, unidades e o nível de cada frente pelo padrão do cargo. Lê com a sessão
 * dela — as policies deixam cada um ler só as próprias atuações. `null` = falhou.
 */
export const minhaAtuacao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MinhaAtuacao[] | null> => {
    const sb = context.supabase as Qualquer;
    const atu = await sb.from("m4_atuacoes").select("id, empresa_id, cargo, todas_unidades").eq("user_id", context.userId);
    if (atu.error) return null;
    const lista = atu.data ?? [];
    if (!lista.length) return [];
    const [emp, uni, car, niv, aun] = await Promise.all([
      sb.from("m4_empresas").select("id, nome"),
      sb.from("m4_unidades").select("id, empresa_id, nome"),
      sb.from("m4_cargos").select("key, nome, escopo"),
      sb.from("m4_cargo_niveis").select("cargo, frente, nivel").in("cargo", lista.map((a: Qualquer) => a.cargo)),
      sb.from("m4_atuacao_unidades").select("atuacao_id, unidade_id").in("atuacao_id", lista.map((a: Qualquer) => a.id)),
    ]);
    if ([emp, uni, car, niv, aun].some((r) => r.error)) return null;
    return lista.map((a: Qualquer) => {
      const cargo = (car.data ?? []).find((c: Qualquer) => c.key === a.cargo);
      const ids = (aun.data ?? []).filter((x: Qualquer) => x.atuacao_id === a.id).map((x: Qualquer) => x.unidade_id);
      const unidades: UnidadeM4[] = (uni.data ?? []).map((u: Qualquer) => ({ id: u.id, empresaId: u.empresa_id, nome: u.nome }));
      return {
        empresa: (emp.data ?? []).find((e: Qualquer) => e.id === a.empresa_id)?.nome ?? a.empresa_id,
        cargo: cargo?.nome ?? a.cargo,
        unidades: textoDasUnidades(a.todas_unidades, ids, unidades.filter((u) => u.empresaId === a.empresa_id), cargo?.escopo === "empresa"),
        niveis: Object.fromEntries((niv.data ?? []).filter((n: Qualquer) => n.cargo === a.cargo).map((n: Qualquer) => [n.frente, n.nivel])),
      };
    });
  });

/**
 * M4 Equipe › convite só para o login (D-89): quem já está no Equipe (admitido ou cadastrado) recebe o link e cria
 * a senha. O acesso é o do cargo de trabalho (D-64); a conta, ao aceitar, se liga ao vínculo e à pessoa que já
 * existem (`m4_cadastro_ativar` com `vinculo_id`, 0298) — não nasce vínculo novo.
 */
export const convidarColaborador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      vinculoId: z.string().uuid(),
      celular: z.string().regex(/^\+[0-9]{8,15}$/, "Celular com DDI, só números.").nullable(),
      email: z.string().trim().toLowerCase().email("E-mail inválido.").nullable(),
    }).refine((x) => x.celular || x.email, { message: "Informe o celular ou o e-mail — é por onde o convite chega." }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase as Qualquer;
    const pode = await sb.rpc("m4_pode_anexar", { _vinculo: data.vinculoId });
    if (pode.error) throw new Error("Não consegui conferir sua permissão: " + pode.error.message);
    if (pode.data !== true) throw new Error("Convidar é de quem admite nesta unidade ou administra o cliente.");
    const adm = await admin();
    const { data: v, error: ev } = await adm.from("m4_vinculos")
      .select("id, user_id, parte_id, empresa_id, contratante_unidade_id, tipo_vinculo, desde, cargo_trabalho_id").eq("id", data.vinculoId).maybeSingle();
    if (ev || !v) throw new Error(ev?.message ?? "Vínculo não encontrado.");
    if (v.user_id) throw new Error("Esta pessoa já tem login no M4.");
    if (!v.contratante_unidade_id) throw new Error("O vínculo não tem unidade.");
    const { data: cargo } = v.cargo_trabalho_id
      ? await adm.from("m4_cargos_trabalho").select("acesso").eq("id", v.cargo_trabalho_id).maybeSingle()
      : { data: null };
    if (!cargo?.acesso) throw new Error("O cargo desta pessoa não dá acesso ao M4. Ajuste em Cargos, se ela precisar de login.");
    const poder = await poderDeEquipe(sb, context.userId);
    if (!poder.cargos.has(cargo.acesso)) throw new Error("Você só convida para cargos abaixo do seu.");
    const { data: ent } = await adm.from("entidades_juridicas").select("nome, cpf").eq("id", v.parte_id).maybeSingle();
    if (!ent?.cpf) throw new Error("A pessoa precisa ter CPF no cadastro para receber o convite.");
    if (data.email) {
      const { data: ja } = await adm.from("profiles").select("id").ilike("email", data.email).maybeSingle();
      if (ja) throw new Error("Já existe uma conta com esse e-mail.");
    }
    const { data: unis } = await adm.from("m4_unidades").select("id, empresa_id, nome");
    const token = novoToken();
    const expira = new Date(Date.now() + DIAS_DE_VALIDADE * 864e5).toISOString();
    const { data: novo, error } = await adm.from("m4_cadastros").insert({
      nome: ent.nome, cpf: ent.cpf, pais: "BR", celular: data.celular, email: data.email,
      contratante_empresa_id: v.empresa_id, contratante_unidade_id: v.contratante_unidade_id, tipo_vinculo: v.tipo_vinculo,
      inicio: v.desde, empresa_id: v.empresa_id, cargo: cargo.acesso, todas_unidades: false, unidades: [v.contratante_unidade_id],
      convite_por_email: !!data.email, origem: "equipe", vinculo_id: v.id,
      token_hash: await hashDoToken(token), expira_em: expira, criado_por: context.userId,
    }).select("id").single();
    if (error) erroDeCpfAberto(error);
    const link = linkDoConvite(origem(), token);
    const envio = await mandarConvite({
      adm, id: novo.id, uid: context.userId, link, unis: (unis ?? []) as Qualquer[],
      nome: ent.nome, email: data.email, celular: data.celular, cargo: cargo.acesso, todas: false, unidades: [v.contratante_unidade_id],
    });
    return { link, expiraEm: expira, ...envio };
  });
