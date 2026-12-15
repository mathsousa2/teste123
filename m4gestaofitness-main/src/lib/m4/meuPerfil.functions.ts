import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizePhoneBR } from "@/lib/care/phone";
import { cpfValido, soDigitos } from "@/lib/m4/cadastro";
import { mascararCpf } from "@/lib/m4/clientes";
import { CAMPOS_PESSOA, dadosVazios, validarDadosPessoais, type DadosPessoais } from "@/lib/m4/pessoa";

/**
 * Meu perfil completo (mockup aprovado 09/12/2026): foto, «Como aparece», telefone (WhatsApp) e a
 * ficha cadastral SÓ LEITURA, que vem do cadastro do RH (`m4_cadastros` ativo) — sem cadastro, cai
 * no cargo da atuação e diz que o cadastro ainda não foi feito. Matrícula e jornada não existem em
 * tabela nenhuma: a tela diz isso, não inventa. Nascimento, documentos, endereço e contato de emergência
 * são «Meus dados pessoais» (`m4_pessoas`, 0264), editados pela própria pessoa — ver `lerMeusDados`.
 * 🔴 O id vem SEMPRE da sessão; quem chama não escolhe de quem é o perfil.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface MinhaFicha {
  nome: string | null;
  telefone: string | null;
  telefoneVerificado: boolean;
  fotoPath: string | null;
  fotoUrl: string | null;
  /** null = o RH ainda não fez o cadastro no modelo novo. */
  cadastro: {
    nomeCompleto: string;
    cpf: string | null;
    admissao: string | null;
    vinculo: string | null;
  } | null;
  funcoes: { cargo: string; empresa: string; unidades: string }[];
}

export const lerMeuPerfil = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MinhaFicha> => {
    const uid = context.userId;
    const sb = await admin();
    const [prof, cad, atu, aun, cargos, emps, unis] = await Promise.all([
      sb.from("profiles").select("display_name, phone, phone_verified_at, foto_path").eq("id", uid).maybeSingle(),
      sb.from("m4_cadastros").select("nome, cpf, inicio, tipo_vinculo, aceito_em").eq("user_id", uid).eq("status", "ativo").order("aceito_em", { ascending: false }).limit(1),
      sb.from("m4_atuacoes").select("id, empresa_id, cargo, todas_unidades").eq("user_id", uid),
      sb.from("m4_atuacao_unidades").select("atuacao_id, unidade_id"),
      sb.from("m4_cargos").select("key, nome"),
      sb.from("m4_empresas").select("id, nome"),
      sb.from("m4_unidades").select("id, nome"),
    ]);
    const falha = [prof, cad, atu, aun, cargos, emps, unis].find((r) => r.error);
    if (falha) throw new Error("Não consegui ler o seu perfil: " + falha.error.message);

    const p = prof.data ?? {};
    let fotoUrl: string | null = null;
    if (p.foto_path) {
      const { data } = await sb.storage.from("perfis-fotos").createSignedUrl(p.foto_path, 60 * 60);
      fotoUrl = data?.signedUrl ?? null;
    }
    const nomeCargo = new Map((cargos.data ?? []).map((c: Qualquer) => [c.key, c.nome]));
    const nomeEmp = new Map((emps.data ?? []).map((e: Qualquer) => [e.id, e.nome]));
    const nomeUni = new Map((unis.data ?? []).map((u: Qualquer) => [u.id, u.nome]));
    const c = cad.data?.[0];
    return {
      nome: p.display_name ?? null,
      telefone: p.phone ?? null,
      telefoneVerificado: !!p.phone_verified_at,
      fotoPath: p.foto_path ?? null,
      fotoUrl,
      cadastro: c ? { nomeCompleto: c.nome, cpf: c.cpf ?? null, admissao: c.inicio ?? null, vinculo: c.tipo_vinculo ?? null } : null,
      funcoes: (atu.data ?? []).map((a: Qualquer) => {
        const us = (aun.data ?? []).filter((r: Qualquer) => r.atuacao_id === a.id).map((r: Qualquer) => nomeUni.get(r.unidade_id)).filter(Boolean);
        return {
          cargo: (nomeCargo.get(a.cargo) as string) ?? a.cargo,
          empresa: (nomeEmp.get(a.empresa_id) as string) ?? a.empresa_id,
          unidades: a.todas_unidades ? "Todas as unidades" : us.join(", ") || "—",
        };
      }),
    };
  });

export const salvarMeuPerfil = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        nome: z.string().trim().min(1, "Informe como você quer aparecer.").max(80),
        telefone: z.string().trim().max(32),
        /** undefined = não mexe; null = tira; texto = caminho já enviado ao storage. */
        fotoPath: z.string().max(200).nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const fone = data.telefone ? normalizePhoneBR(data.telefone) : null;
    if (data.telefone && !fone) throw new Error("Telefone inválido. Use DDD + número (10 ou 11 dígitos).");
    if (data.fotoPath && !data.fotoPath.startsWith(`${uid}/`)) throw new Error("Foto fora da sua pasta.");
    const mudar: Record<string, unknown> = { display_name: data.nome, phone: fone };
    if (data.fotoPath !== undefined) mudar.foto_path = data.fotoPath;
    // Com a sessão de quem chamou: a policy de profiles já deixa a pessoa escrever na própria linha;
    // os gatilhos de profiles zeram a verificação se o número mudou.
    const { error } = await context.supabase.from("profiles").update(mudar as never).eq("id", uid);
    if (error) throw new Error(error.message);
    return { ok: true, telefone: fone };
  });

// ── Meus dados pessoais (0264, D-51) ─────────────────────────────────────────────────────
// A pessoa = `profiles.parte_id` do login da sessão. Nome civil e CPF moram em `entidades_juridicas` e só
// o RH troca; o CPF inteiro NUNCA volta ao navegador (só mascarado). Escrita com a chave do servidor
// DEPOIS da conferência — a 0264 não dá policy de escrita em `m4_pessoas` nem em `profiles.parte_id`.

export type MeusDados =
  | { pessoa: null }
  | { pessoa: { nomeCivil: string; cpfMascarado: string; dados: DadosPessoais; atualizadoEm: string | null } };

/** O `parte_id` do login da sessão; erro de consulta é erro (não vira «sem pessoa»). */
async function minhaParte(sb: Qualquer, uid: string): Promise<string | null> {
  const r = await sb.from("profiles").select("parte_id").eq("id", uid).maybeSingle();
  if (r.error) throw new Error("Não consegui ler o seu login: " + r.error.message);
  if (!r.data) throw new Error("Não achei o seu perfil.");
  return (r.data.parte_id as string | null) ?? null;
}

export const lerMeusDados = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MeusDados> => {
    const sb = await admin();
    const parte = await minhaParte(sb, context.userId);
    if (!parte) return { pessoa: null };
    const [ent, pes] = await Promise.all([
      sb.from("entidades_juridicas").select("nome, cpf, tipo").eq("id", parte).maybeSingle(),
      sb.from("m4_pessoas").select("*").eq("parte_id", parte).maybeSingle(),
    ]);
    if (ent.error) throw new Error("Não consegui ler o seu cadastro: " + ent.error.message);
    if (pes.error) throw new Error("Não consegui ler os seus dados pessoais: " + pes.error.message);
    if (!ent.data) throw new Error("O seu login aponta para um cadastro que não existe. Fale com o RH.");
    if (ent.data.tipo !== "pf") throw new Error("O seu login aponta para uma empresa, não para uma pessoa. Fale com o RH.");
    const dados = dadosVazios();
    // Só as colunas da ficha; o resto da linha (parte_id, atualizado_*) não vai para o formulário.
    if (pes.data) for (const c of CAMPOS_PESSOA) (dados as Record<string, unknown>)[c] = pes.data[c] ?? null;
    return {
      pessoa: {
        nomeCivil: ent.data.nome ?? "",
        cpfMascarado: mascararCpf(ent.data.cpf),
        dados,
        atualizadoEm: pes.data?.atualizado_em ?? null,
      },
    };
  });

/**
 * Quem ainda não tem pessoa informa CPF + nome civil. CPF já cadastrado: liga se estiver livre e o nome
 * conferir (sem a conferência, saber o CPF de alguém bastaria para tomar a ficha dele); ligado a OUTRO login,
 * recusa. CPF novo: cria a parte PF e liga.
 */
export const cadastrarMeuCpf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        cpf: z.string().max(20).transform(soDigitos).refine(cpfValido, "CPF inválido."),
        nome: z.string().trim().min(5, "Informe o nome civil completo.").max(200),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const sb = await admin();
    if (await minhaParte(sb, uid)) throw new Error("O seu login já tem CPF cadastrado. Para trocar, fale com o RH.");

    const ja = await sb.from("entidades_juridicas").select("id, nome, tipo").eq("cpf", data.cpf).limit(2);
    if (ja.error) throw new Error("Não consegui procurar o CPF: " + ja.error.message);
    const achados = (ja.data ?? []) as Qualquer[];
    if (achados.length > 1) throw new Error("Este CPF aparece mais de uma vez no cadastro. Fale com o RH.");

    // 14/12/2026: CPF que JÁ existe no M4 nunca se liga sozinho a um login (quem soubesse o CPF de outra pessoa
    // tomaria a ficha dela). A ligação passa por quem administra: o convite do Equipe ou o RH.
    if (achados[0]) throw new Error("Este CPF já está cadastrado no M4. Para ligar ao seu login, fale com quem administra (RH).");
    let parte: string;
    {
      const r = await sb.from("entidades_juridicas").insert({ nome: data.nome, documento: "cpf", tipo: "pf", cpf: data.cpf }).select("id").single();
      if (r.error) throw new Error("Não consegui cadastrar o CPF: " + r.error.message);
      parte = r.data.id as string;
    }

    // `is null` no filtro: se outra aba ligou nesse meio-tempo, não sobrescreve.
    const u = await sb.from("profiles").update({ parte_id: parte }).eq("id", uid).is("parte_id", null).select("id");
    if (u.error) {
      throw new Error(u.error.code === "23505" ? "Este CPF acabou de ser ligado a outro login. Fale com o RH." : "Não consegui ligar o CPF ao seu login: " + u.error.message);
    }
    if (!(u.data ?? []).length) throw new Error("O seu login já tem CPF cadastrado. Recarregue a página.");
    return { ok: true as const };
  });

export const salvarMeusDados = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => {
    const r = validarDadosPessoais(i);
    if (!r.ok) throw new Error(r.mensagem);
    return r.dados;
  })
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const sb = await admin();
    const parte = await minhaParte(sb, uid);
    if (!parte) throw new Error("Cadastre o seu CPF primeiro.");
    const ent = await sb.from("entidades_juridicas").select("tipo").eq("id", parte).maybeSingle();
    if (ent.error) throw new Error("Não consegui conferir o seu cadastro: " + ent.error.message);
    if (ent.data?.tipo !== "pf") throw new Error("O seu login não aponta para uma pessoa física. Fale com o RH.");
    const r = await sb
      .from("m4_pessoas")
      .upsert({ ...data, parte_id: parte, atualizado_em: new Date().toISOString(), atualizado_por: uid }, { onConflict: "parte_id" });
    if (r.error) throw new Error("Não consegui salvar os seus dados: " + r.error.message);
    return { ok: true as const };
  });
