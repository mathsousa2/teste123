import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MODULES } from "@/lib/modules/registry";
import { montarLinkConvite } from "@/lib/auth/conviteToken";

/**
 * O ciclo do convite do M4 Acordo: convidar, listar, cancelar, reenviar, aceitar.
 *
 * Duas regras mandam aqui:
 *
 * 1. O QUE CIRCULA NUNCA É A URL DO SUPABASE. `/auth/v1/verify` consome o token
 *    no primeiro GET — pré-visualização de WhatsApp e varredura da Microsoft
 *    matam o convite antes da pessoa. Sai só um endereço nosso montado por
 *    `montarLinkConvite` com o `hashed_token`. `properties.action_link` NÃO é
 *    usado em lugar nenhum deste arquivo.
 *
 * 2. CRACHÁ NÃO NASCE AQUI. Nada neste arquivo escreve em `legal_user_roles`;
 *    quem cria o papel é a função de banco `legal_convite_aceitar()`.
 */

export const LEGAL_ROLES = [
  "admin",
  "diretor",
  "gerente_geral",
  "gerente",
  "advogado",
  "socio_investidor",
] as const;

export type LegalRole = (typeof LEGAL_ROLES)[number];

export const LEGAL_ROLE_LABEL: Record<LegalRole, string> = {
  admin: "Administrador",
  diretor: "Diretor",
  gerente_geral: "Gerente geral",
  gerente: "Gerente da unidade",
  advogado: "Advogado",
  socio_investidor: "Sócio investidor",
};

const ROLE = z.enum(LEGAL_ROLES);

/** Mesma regra do `check` do banco `legal_invites_unidades_ck`. */
export function erroDasUnidades(role: LegalRole, unitIds: string[]): string | null {
  if (role === "admin") {
    return unitIds.length
      ? "O administrador do M4 Acordo enxerga todas as unidades — não marque nenhuma."
      : null;
  }
  return unitIds.length ? null : "Escolha pelo menos uma unidade.";
}

function origem(): string {
  return (
    process.env["SITE_URL"] ||
    process.env["PUBLIC_SITE_URL"] ||
    "https://m4gestaofitness.com.br"
  ).replace(/\/+$/, "");
}

async function exigirDirecao(supabase: {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
}, uid: string) {
  const { data } = await supabase.rpc("legal_direcao", { _uid: uid });
  if (data !== true) throw new Error("Só a direção do M4 Acordo pode administrar acessos.");
}

/**
 * Gera o link NOSSO do convite. `invite` para quem não tem conta; se o GoTrue
 * recusar por e-mail já registrado, cai para `magiclink` — os dois tipos são
 * mantidos porque `montarLinkConvite` os distingue.
 */
async function gerarLinkDoConvite(email: string): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = supabaseAdmin as any;
  const redirectTo = `${origem()}/acordo/convite`;

  const gen = await admin.auth.admin.generateLink({ type: "invite", email, options: { redirectTo } });
  if (gen.error) {
    const msg = String(gen.error.message || "").toLowerCase();
    if (!(msg.includes("already") || msg.includes("registered") || msg.includes("exists"))) {
      throw new Error(gen.error.message);
    }
    const magic = await admin.auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo } });
    if (magic.error) throw new Error(magic.error.message);
    const th = magic.data?.properties?.hashed_token as string | undefined;
    if (!th) throw new Error("O provedor não devolveu o token do link — convite não enviado.");
    return montarLinkConvite(origem(), th, "magiclink", "/acordo/convite");
  }
  const th = gen.data?.properties?.hashed_token as string | undefined;
  if (!th) throw new Error("O provedor não devolveu o token do link — convite não enviado.");
  return montarLinkConvite(origem(), th, "invite", "/acordo/convite");
}

/** Envia pelo Resend com a identidade da ficha do módulo. Sem HTML à mão. */
async function enviarEmailDoConvite(o: {
  email: string;
  inviteeName: string;
  inviterName: string;
  inviterEmail: string | null;
  role: LegalRole;
  unitNames: string[];
  actionLink: string;
}) {
  const { buildInviteEmail } = await import("@/lib/shared/inviteEmail");
  const mail = MODULES.legal.mail!;
  const escopo = o.unitNames.join(", ");
  const built = buildInviteEmail(mail, {
    inviteeName: o.inviteeName,
    inviterName: o.inviterName,
    roleLabel: LEGAL_ROLE_LABEL[o.role],
    scopeLabel: escopo,
    scopeAll: !escopo,
    actionLink: o.actionLink,
    subject: escopo ? `${mail.subjectPrefix} — ${escopo}` : mail.subjectPrefix,
  });

  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) throw new Error("RESEND_API_KEY não configurada.");
  const body: Record<string, unknown> = {
    from: mail.from,
    to: [o.email],
    subject: built.subject,
    html: built.html,
    text: built.text,
  };
  if (o.inviterEmail) body.reply_to = o.inviterEmail;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Resend falhou (${res.status}): ${t}`);
  }
}

export interface CrachaLegal {
  userId: string;
  nome: string | null;
  email: string | null;
  role: LegalRole;
  /** Vazio = admin, que enxerga todas. */
  unitIds: string[];
  unitNames: string[];
  /** A mais antiga das linhas do grupo. */
  criadoEm: string;
}

export interface ConvitePendente {
  id: string;
  email: string;
  displayName: string | null;
  role: LegalRole;
  unitIds: string[];
  unitNames: string[];
  criadoEm: string;
  convidadoPor: string | null;
}

/** Quem tem crachá e quais convites estão pendentes. Só leitura, sessão. */
export const listarAcessoLegal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirDirecao(context.supabase as never, context.userId);

    const [papeisRes, convitesRes] = await Promise.all([
      context.supabase
        .from("legal_user_roles")
        .select("user_id, role, unit_id, created_at")
        .order("created_at", { ascending: true }),
      context.supabase
        .from("legal_invites")
        .select("id, email, display_name, role, unit_ids, criado_em, convidado_por")
        .eq("status", "pendente")
        .order("criado_em", { ascending: false }),
    ]);
    if (papeisRes.error) throw new Error(papeisRes.error.message);
    if (convitesRes.error) throw new Error(convitesRes.error.message);

    const papeis = papeisRes.data ?? [];
    const convites = (convitesRes.data ?? []) as Array<{
      id: string;
      email: string;
      display_name: string | null;
      role: string;
      unit_ids: string[] | null;
      criado_em: string;
      convidado_por: string;
    }>;

    const unitIds = [
      ...new Set(
        [
          ...papeis.map((p) => p.unit_id),
          ...convites.flatMap((c) => c.unit_ids ?? []),
        ].filter((u): u is string => !!u),
      ),
    ];
    const nomeUnidade = new Map<string, string>();
    if (unitIds.length) {
      const { data: us } = await context.supabase.from("units").select("id, name").in("id", unitIds);
      for (const u of us ?? []) nomeUnidade.set(u.id, u.name);
    }

    // Perfis pelo CLIENTE DA SESSÃO. Se a RLS não devolver a linha, o nome sai
    // vazio — nada de trocar pelo cliente administrativo por conta própria.
    const perfilIds = [
      ...new Set([...papeis.map((p) => p.user_id), ...convites.map((c) => c.convidado_por)].filter(Boolean)),
    ] as string[];
    const perfil = new Map<string, { display_name: string | null; email: string | null }>();
    if (perfilIds.length) {
      const { data: ps } = await context.supabase
        .from("profiles").select("id, display_name, email").in("id", perfilIds);
      for (const p of ps ?? []) perfil.set(p.id, { display_name: p.display_name, email: p.email });
    }

    const nomes = (ids: string[]) =>
      ids.map((id) => nomeUnidade.get(id) ?? id).sort((a, b) => a.localeCompare(b, "pt-BR"));

    // `legal_user_roles` tem uma linha POR UNIDADE — sem agrupar por
    // (user_id, role) a mesma pessoa apareceria uma vez por unidade.
    const grupos = new Map<string, CrachaLegal>();
    for (const p of papeis) {
      const chave = `${p.user_id}|${p.role}`;
      const atual = grupos.get(chave);
      if (atual) {
        if (p.unit_id) atual.unitIds.push(p.unit_id);
        if (p.created_at < atual.criadoEm) atual.criadoEm = p.created_at;
        continue;
      }
      grupos.set(chave, {
        userId: p.user_id,
        nome: perfil.get(p.user_id)?.display_name ?? null,
        email: perfil.get(p.user_id)?.email ?? null,
        role: p.role as LegalRole,
        unitIds: p.unit_id ? [p.unit_id] : [],
        unitNames: [],
        criadoEm: p.created_at,
      });
    }
    const cracha: CrachaLegal[] = [...grupos.values()].map((c) => ({
      ...c,
      unitNames: nomes(c.unitIds),
    }));

    const pendentes: ConvitePendente[] = convites.map((c) => ({
      id: c.id,
      email: c.email,
      displayName: c.display_name,
      role: c.role as LegalRole,
      unitIds: c.unit_ids ?? [],
      unitNames: nomes(c.unit_ids ?? []),
      criadoEm: c.criado_em,
      convidadoPor: perfil.get(c.convidado_por)?.display_name ?? null,
    }));

    return { cracha, pendentes };
  });

export const convidarParaLegal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      email: z.string().trim().toLowerCase().email().max(255),
      displayName: z.string().trim().min(1).max(120).optional(),
      role: ROLE,
      unitIds: z.array(z.string().trim().min(1)).default([]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // A mesma regra do `check` do banco, dita antes para a pessoa não descobrir
    // pelo erro de restrição.
    const erroUnidades = erroDasUnidades(data.role, data.unitIds);
    if (erroUnidades) throw new Error(erroUnidades);

    // Quem autoriza é a policy `legal_invites_convidar`, não um if daqui.
    const { data: inserido, error } = await context.supabase
      .from("legal_invites")
      .insert({
        email: data.email,
        display_name: data.displayName ?? null,
        role: data.role,
        unit_ids: data.unitIds,
        convidado_por: context.userId,
      } as never)
      .select("id, email, display_name, role, unit_ids")
      .single();
    if (error) {
      if (String(error.message).includes("legal_invites_um_pendente")) {
        throw new Error("já existe um convite pendente para este e-mail");
      }
      throw new Error(error.message);
    }

    const aviso = await enviarConvite(context, inserido);
    return { ok: true as const, conviteId: inserido.id, aviso };
  });

type LinhaConvite = {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
  unit_ids: string[] | null;
};

/**
 * Gera link e envia. Devolve `null` quando saiu, ou o aviso quando o convite
 * ficou gravado e o e-mail não saiu — o convite NÃO é apagado.
 */
async function enviarConvite(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  context: { supabase: any; userId: string },
  linha: LinhaConvite,
): Promise<string | null> {
  try {
    const ids = linha.unit_ids ?? [];
    const [{ data: eu }, unidades] = await Promise.all([
      context.supabase.from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle(),
      ids.length
        ? context.supabase.from("units").select("name").in("id", ids)
        : Promise.resolve({ data: [] }),
    ]);
    const unitNames = (((unidades as { data?: Array<{ name: string }> | null })?.data ?? [])
      .map((u) => u.name))
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
    const actionLink = await gerarLinkDoConvite(linha.email);
    await enviarEmailDoConvite({
      email: linha.email,
      inviteeName: linha.display_name || linha.email.split("@")[0] || "você",
      inviterName: eu?.display_name || "A equipe M4",
      inviterEmail: eu?.email ?? null,
      role: linha.role as LegalRole,
      unitNames,
      actionLink,
    });
    return null;
  } catch (e) {
    console.error("[legal/convite] envio falhou:", e instanceof Error ? e.message : e);
    return "o convite foi registrado, mas o e-mail não saiu — use Reenviar";
  }
}

export const cancelarConviteLegal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      conviteId: z.string().uuid(),
      motivo: z.string().trim().max(1000).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: ok, error } = await context.supabase.rpc("legal_convite_cancelar", {
      _id: data.conviteId,
      _motivo: data.motivo ?? undefined,
    });
    if (error) throw new Error(error.message);
    if (ok !== true) throw new Error("este convite não estava pendente — nada foi cancelado");
    return { ok: true as const };
  });

export const reenviarConviteLegal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ conviteId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: linha, error } = await context.supabase
      .from("legal_invites")
      .select("id, email, display_name, role, unit_ids, status")
      .eq("id", data.conviteId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) throw new Error("convite não encontrado");
    if (linha.status !== "pendente") throw new Error("este convite não está mais pendente");

    // Não cria convite novo: só gera link novo para a MESMA linha.
    const aviso = await enviarConvite(context, linha as LinhaConvite);
    if (aviso) throw new Error("o e-mail não saiu — tente novamente em instantes");
    return { ok: true as const };
  });

/**
 * O aceite. A RPC `legal_convite_aceitar()` é quem cria o crachá; aqui só a
 * chamamos e devolvemos o que a tela precisa mostrar.
 */
export const aceitarConviteLegal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("legal_convite_aceitar");
    if (error) return { ok: false as const, motivo: error.message, info: null };

    const [{ data: eu }, { data: papeis }] = await Promise.all([
      context.supabase.from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle(),
      context.supabase.from("legal_user_roles").select("role, unit_id").eq("user_id", context.userId),
    ]);
    const papel = (papeis ?? [])[0];
    // Um crachá POR UNIDADE: os chips são a lista toda. "Todas as unidades" só
    // para o admin, que é o único sem unidade.
    const ids = (papeis ?? []).map((p) => p.unit_id).filter((u): u is string => !!u);
    let unitNames: string[] = [];
    if (ids.length) {
      const { data: us } = await context.supabase.from("units").select("name").in("id", ids);
      unitNames = (us ?? []).map((u) => u.name).sort((a, b) => a.localeCompare(b, "pt-BR"));
    }
    return {
      ok: true as const,
      motivo: null,
      info: {
        email: eu?.email ?? "",
        display_name: eu?.display_name ?? (eu?.email ?? "").split("@")[0] ?? "você",
        roleLabel: papel ? LEGAL_ROLE_LABEL[papel.role as LegalRole] : "Acesso ao M4 Acordo",
        chips: papel?.role === "admin" || !unitNames.length ? ["Todas as unidades"] : unitNames,
      },
    };
  });
