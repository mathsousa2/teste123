import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { montarLinkConvite } from "@/lib/auth/conviteToken";

const CareRole = z.enum(["gerente_geral", "gerente_unidade", "lider", "tecnico", "professor", "estagiario"]);

const CreateInput = z.object({
  email: z.string().trim().email().max(255),
  display_name: z.string().trim().min(1).max(120),
  role: CareRole,
  unit_ids: z.array(z.string().uuid()).default([]),
});

// Membro de outro cliente: admin da plataforma e «gerente geral» só passam no MESMO cliente (D-34).
const acessoCliente = () => import("@/lib/m4/acessoCliente.server");

export const createCareInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Ask DB if this user can create the role, and whether it needs authorization
    const [canRes, needsAuthRes] = await Promise.all([
      supabase.rpc("care_can_create_role" as any, {
        _creator: userId, _target: data.role, _unit_ids: data.unit_ids,
      }),
      supabase.rpc("care_role_needs_authorization" as any, {
        _creator: userId, _target: data.role,
      }),
    ]);
    if (canRes.error) throw new Error(canRes.error.message);
    if (!canRes.data) throw new Error("Você não tem permissão para criar esse papel.");
    const needsAuth = !!needsAuthRes.data;

    if (data.role !== "gerente_geral" && data.unit_ids.length === 0) {
      throw new Error("Selecione ao menos uma unidade.");
    }

    const insert = await (supabase as any)
      .from("care_invites")
      .insert({
        email: data.email,
        display_name: data.display_name,
        role: data.role,
        unit_ids: data.role === "gerente_geral" ? [] : data.unit_ids,
        invited_by: userId,
        requires_authorization: needsAuth,
        status: needsAuth ? "pending_auth" : "pending_auth",
        authorized_by: needsAuth ? null : userId,
        authorized_at: needsAuth ? null : new Date().toISOString(),
      })
      .select("id, status, requires_authorization")
      .single();
    if (insert.error) throw new Error(insert.error.message);

    let envio: EnvioConvite | null = null;
    if (!needsAuth) {
      // Manda PRIMEIRO; só vira "sent" se o e-mail realmente saiu.
      envio = await sendInviteEmail(data.email, insert.data.id);
      if (envio.ok) {
        await (supabase as any).rpc("care_mark_invite_sent", { _invite_id: insert.data.id });
      }
    }

    return {
      id: insert.data.id,
      requires_authorization: needsAuth,
      enviado: envio?.ok ?? null,
      erro_envio: envio?.error ?? null,
    };
  });

export const authorizeCareInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ invite_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const r = await (supabase as any).rpc("care_authorize_invite_only", { _invite_id: data.invite_id });
    if (r.error) throw new Error(r.error.message);
    const row = Array.isArray(r.data) ? r.data[0] : r.data;
    if (!row?.email) throw new Error("Convite inválido");
    const envio = await sendInviteEmail(row.email, row.id);
    if (envio.ok) {
      await (supabase as any).rpc("care_mark_invite_sent", { _invite_id: row.id });
    }
    return { ok: envio.ok, erro_envio: envio.error ?? null };
  });


export const denyCareInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ invite_id: z.string().uuid(), reason: z.string().trim().max(300).optional() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as any).rpc("care_deny_invite", {
      _invite_id: data.invite_id, _reason: data.reason ?? "",
    });
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

export const cancelCareInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ invite_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as any).rpc("care_cancel_invite", { _invite_id: data.invite_id });
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

const ROLE_RANK: Record<string, number> = {
  admin: 100, gerente_geral: 80, gerente_unidade: 60, lider: 40, tecnico: 20, professor: 20, estagiario: 20,
};

export const listCareMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const rolesRes = await (supabase as any)
      .from("care_user_roles")
      .select("user_id, role, unit_id");
    if (rolesRes.error) throw new Error(rolesRes.error.message);
    const rows = (rolesRes.data ?? []) as Array<{ user_id: string; role: string; unit_id: string | null }>;
    const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
    if (userIds.length === 0) return { members: [] as any[], self: userId };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pRes = await (supabaseAdmin as any)
      .from("profiles")
      .select("id, email, display_name, phone, phone_verified_at")
      .in("id", userIds);
    if (pRes.error) throw new Error(pRes.error.message);
    const byId: Record<string, { email: string | null; display_name: string | null; phone: string | null; phone_verified_at: string | null }> = {};
    for (const p of pRes.data ?? []) byId[p.id] = { email: p.email, display_name: p.display_name, phone: (p as any).phone ?? null, phone_verified_at: (p as any).phone_verified_at ?? null };
    const groups: Record<string, {
      user_id: string; email: string | null; display_name: string | null; phone: string | null; phone_verified_at: string | null;
      roles: Array<{ role: string; unit_id: string | null }>;
    }> = {};
    for (const r of rows) {
      if (!groups[r.user_id]) {
        groups[r.user_id] = {
          user_id: r.user_id,
          email: byId[r.user_id]?.email ?? null,
          display_name: byId[r.user_id]?.display_name ?? null,
          phone: byId[r.user_id]?.phone ?? null,
          phone_verified_at: byId[r.user_id]?.phone_verified_at ?? null,
          roles: [],
        };
      }
      groups[r.user_id].roles.push({ role: r.role, unit_id: r.unit_id });
    }
    return { members: Object.values(groups), self: userId };
  });

// Editar telefone de um membro. Permissões:
// - próprio usuário sempre pode;
// - admin de app / gerente_geral pode em qualquer um;
// - gerente_unidade / lider pode em membros que compartilhem ao menos uma unidade sob seu gerenciamento.
export const updateCareMemberPhone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      phone: z.string().trim().max(32).nullable(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.user_id !== userId) {
      const [appRolesRes, callerRolesRes, targetRolesRes] = await Promise.all([
        (supabaseAdmin as any).from("user_roles").select("role").eq("user_id", userId),
        (supabaseAdmin as any).from("care_user_roles").select("role, unit_id").eq("user_id", userId),
        (supabaseAdmin as any).from("care_user_roles").select("unit_id").eq("user_id", data.user_id),
      ]);
      const isAppAdmin = ((appRolesRes.data ?? []) as any[]).some((r) => r.role === "admin");
      const callerRoles = (callerRolesRes.data ?? []) as Array<{ role: string; unit_id: string | null }>;
      const isGG = callerRoles.some((r) => r.role === "gerente_geral");
      if (!isAppAdmin && !isGG) {
        const managedUnits = new Set(
          callerRoles
            .filter((r) => r.role === "gerente_unidade" || r.role === "lider")
            .map((r) => r.unit_id)
            .filter(Boolean) as string[],
        );
        const targetUnits = ((targetRolesRes.data ?? []) as Array<{ unit_id: string | null }>)
          .map((r) => r.unit_id)
          .filter(Boolean) as string[];
        const shares = targetUnits.some((u) => managedUnits.has(u));
        if (!shares) throw new Error("Você não pode editar o telefone deste membro.");
      } else {
        await (await acessoCliente()).exigirMembroDoMeuCliente(context.supabase, userId, data.user_id);
      }
    }

    const upd = await (supabaseAdmin as any)
      .from("profiles")
      .update({ phone: data.phone })
      .eq("id", data.user_id);
    if (upd.error) throw new Error(upd.error.message);
    return { ok: true };
  });

// Marca/desmarca phone_verified_at manualmente. Permissão: mesma regra de
// updateCareMemberPhone (admin/GG, ou gerente_unidade/lider com unidade em
// comum com o alvo). O trigger BEFORE UPDATE só zera phone_verified_at quando
// phone muda; atualizar apenas phone_verified_at não é afetado.
export const adminSetPhoneVerified = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      verified: z.boolean(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [appRolesRes, callerRolesRes, targetRolesRes] = await Promise.all([
      (supabaseAdmin as any).from("user_roles").select("role").eq("user_id", userId),
      (supabaseAdmin as any).from("care_user_roles").select("role, unit_id").eq("user_id", userId),
      (supabaseAdmin as any).from("care_user_roles").select("unit_id").eq("user_id", data.user_id),
    ]);
    const isAppAdmin = ((appRolesRes.data ?? []) as any[]).some((r) => r.role === "admin");
    const callerRoles = (callerRolesRes.data ?? []) as Array<{ role: string; unit_id: string | null }>;
    const isGG = callerRoles.some((r) => r.role === "gerente_geral");
    if (data.user_id === userId) {
      if (!isAppAdmin && !isGG) {
        throw new Error("Você não pode verificar o próprio telefone.");
      }
    } else if (!isAppAdmin && !isGG) {
      const managedUnits = new Set(
        callerRoles
          .filter((r) => r.role === "gerente_unidade" || r.role === "lider")
          .map((r) => r.unit_id)
          .filter(Boolean) as string[],
      );
      const targetUnits = ((targetRolesRes.data ?? []) as Array<{ unit_id: string | null }>)
        .map((r) => r.unit_id)
        .filter(Boolean) as string[];
      const shares = targetUnits.some((u) => managedUnits.has(u));
      if (!shares) throw new Error("Você não pode alterar a verificação deste membro.");
    } else if (data.user_id !== userId) {
      await (await acessoCliente()).exigirMembroDoMeuCliente(context.supabase, userId, data.user_id);
    }

    const upd = await (supabaseAdmin as any)
      .from("profiles")
      .update({ phone_verified_at: data.verified ? new Date().toISOString() : null })
      .eq("id", data.user_id);
    if (upd.error) throw new Error(upd.error.message);
    return { ok: true as const };
  });


async function assertCallerAboveTarget(supabase: any, userId: string, targetUserId: string) {
  // Antes do papel: o membro tem de ser do MESMO cliente (o admin da plataforma não passa em cliente alheio).
  await (await acessoCliente()).exigirMembroDoMeuCliente(supabase, userId, targetUserId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [appRoles, mine, theirs] = await Promise.all([
    (supabaseAdmin as any).from("user_roles").select("role").eq("user_id", userId),
    (supabaseAdmin as any).from("care_user_roles").select("role").eq("user_id", userId),
    (supabaseAdmin as any).from("care_user_roles").select("role").eq("user_id", targetUserId),
  ]);
  const isAppAdmin = ((appRoles.data ?? []) as any[]).some((r) => r.role === "admin");
  if (isAppAdmin) return { isAppAdmin };
  const myRank = Math.max(0, ...((mine.data ?? []) as any[]).map((r) => ROLE_RANK[r.role] ?? 0));
  const theirRank = Math.max(0, ...((theirs.data ?? []) as any[]).map((r) => ROLE_RANK[r.role] ?? 0));
  if (theirRank >= myRank) {
    throw new Error("Você não pode editar alguém de papel igual ou superior ao seu.");
  }
  return { isAppAdmin };
}

async function assertLastGGGuard(callerId: string, targetUserId: string, willKeepGG: boolean) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const cur = await (supabaseAdmin as any)
    .from("care_user_roles").select("role").eq("user_id", targetUserId);
  if (cur.error) throw new Error(cur.error.message);
  const wasGG = ((cur.data ?? []) as any[]).some((r) => r.role === "gerente_geral");
  if (!wasGG || willKeepGG) return;
  const others = await (supabaseAdmin as any)
    .from("care_user_roles")
    .select("user_id", { count: "exact", head: true })
    .eq("role", "gerente_geral")
    .neq("user_id", targetUserId);
  if ((others.count ?? 0) > 0) return;
  // Sem outros GG — verificar se existe algum admin de app que cubra a operação.
  const admins = await (supabaseAdmin as any)
    .from("user_roles")
    .select("user_id", { count: "exact", head: true })
    .eq("role", "admin");
  if ((admins.count ?? 0) > 0) return;
  if (targetUserId === callerId) {
    throw new Error("Não é possível: isso deixaria a operação sem gerente geral nem admin. Promova alguém antes.");
  }
  throw new Error("Não é possível: isso deixaria a operação sem gerente geral nem admin. Promova alguém antes.");
}

const UpdateMemberInput = z.object({
  user_id: z.string().uuid(),
  role: CareRole,
  unit_ids: z.array(z.string().uuid()).default([]),
});

export const updateCareMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => UpdateMemberInput.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const canRes = await supabase.rpc("care_can_create_role" as any, {
      _creator: userId, _target: data.role, _unit_ids: data.unit_ids,
    });
    if (canRes.error) throw new Error(canRes.error.message);
    if (!canRes.data) throw new Error("Você não tem permissão para atribuir esse papel.");
    if (data.role !== "gerente_geral" && data.unit_ids.length === 0) {
      throw new Error("Selecione ao menos uma unidade.");
    }
    if (data.user_id !== userId) {
      await assertCallerAboveTarget(context.supabase, userId, data.user_id);
    }
    await assertLastGGGuard(userId, data.user_id, data.role === "gerente_geral");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const del = await (supabaseAdmin as any)
      .from("care_user_roles").delete().eq("user_id", data.user_id);
    if (del.error) throw new Error(del.error.message);
    const rows = data.role === "gerente_geral"
      ? [{ user_id: data.user_id, role: data.role, unit_id: null }]
      : data.unit_ids.map((u) => ({ user_id: data.user_id, role: data.role, unit_id: u }));
    const ins = await (supabaseAdmin as any).from("care_user_roles").insert(rows);
    if (ins.error) throw new Error(ins.error.message);
    return { ok: true };
  });

export const removeCareMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ user_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    if (data.user_id !== userId) {
      await assertCallerAboveTarget(context.supabase, userId, data.user_id);
    }
    await assertLastGGGuard(userId, data.user_id, false);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const del = await (supabaseAdmin as any)
      .from("care_user_roles").delete().eq("user_id", data.user_id);
    if (del.error) throw new Error(del.error.message);
    return { ok: true };
  });

export const resendCareInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ invite_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as any)
      .from("care_invites")
      .select("id, email, status, authorized_by")
      .eq("id", data.invite_id)
      .maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (!r.data) throw new Error("Convite não encontrado");
    // Reenvio vale também para o convite já autorizado cujo e-mail falhou.
    const podeReenviar =
      r.data.status === "sent" ||
      (r.data.status === "pending_auth" && !!r.data.authorized_by);
    if (!podeReenviar) {
      throw new Error("Só é possível reenviar convites já autorizados.");
    }
    const envio = await sendInviteEmail(r.data.email, r.data.id);
    if (envio.ok && r.data.status !== "sent") {
      await (context.supabase as any).rpc("care_mark_invite_sent", { _invite_id: r.data.id });
    }
    if (!envio.ok) throw new Error(envio.error ?? "Falha ao enviar o convite.");
    return { ok: true };
  });


const INVITE_TTL_DAYS = 14;
function inviteExpired(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  if (!Number.isFinite(t)) return false;
  return Date.now() - t > INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;
}

export const getCareInviteInfo = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ invite_id: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const inv = await (supabaseAdmin as any)
      .from("care_invites")
      .select("id, email, display_name, role, unit_ids, invited_by, status, created_at")
      .eq("id", data.invite_id)
      .maybeSingle();
    if (inv.error || !inv.data) return { valid: false as const };
    const row = inv.data;
    if (inviteExpired(row.created_at)) return { valid: false as const };
    if (!["pending_auth", "sent"].includes(row.status)) {
      return { valid: false as const };
    }
    const role = String(row.role || "");
    const isGG = role === "gerente_geral";
    const roleLabel = ROLE_LABEL[role] || role || "Membro";
    let inviter_name: string | null = null;
    if (row.invited_by) {
      const p = await (supabaseAdmin as any)
        .from("profiles").select("display_name").eq("id", row.invited_by).maybeSingle();
      inviter_name = p.data?.display_name ?? null;
    }
    let unit_names: string[] = [];
    const unitIds: string[] = Array.isArray(row.unit_ids) ? row.unit_ids : [];
    if (!isGG && unitIds.length > 0) {
      const u = await (supabaseAdmin as any)
        .from("care_units").select("id, name").in("id", unitIds);
      unit_names = ((u.data ?? []) as any[]).map((r) => r.name).filter(Boolean);
    }
    // Checa se o e-mail já tem conta para direcionar o fluxo (login vs criar).
    let account_exists = false;
    try {
      const chk = await (supabaseAdmin as any).rpc("care_email_has_account", { _email: row.email });
      if (!chk.error) account_exists = !!chk.data;
    } catch {
      account_exists = false;
    }
    return {
      valid: true as const,
      email: row.email as string,
      display_name: (row.display_name as string) || (row.email as string).split("@")[0],
      role,
      roleLabel,
      unit_names,
      inviter_name,
      isGG,
      status: row.status as string,
      account_exists,
    };
  });

// Cria a conta a partir de um convite valido, JA CONFIRMADA (email_confirm: true).
// O convite prova que o e-mail e da pessoa, entao nao exigimos "verifique seu e-mail".
export const createCareInviteAccount = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      invite_id: z.string().uuid(),
      password: z.string().min(6).max(200),
    }).parse(input)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const inv = await (supabaseAdmin as any)
      .from("care_invites")
      .select("id, email, display_name, status, created_at")
      .eq("id", data.invite_id)
      .maybeSingle();
    if (inv.error || !inv.data) throw new Error("Convite invalido.");
    if (inviteExpired(inv.data.created_at)) throw new Error("Convite expirado. Peça um novo ao seu gestor.");
    if (!["pending_auth", "sent"].includes(inv.data.status)) {
      throw new Error("Convite invalido ou expirado.");
    }
    const email = String(inv.data.email);
    const display_name = String(inv.data.display_name || email.split("@")[0]);

    // Se ja existe conta, avisamos o cliente para redirecionar ao login.
    const chk = await (supabaseAdmin as any).rpc("care_email_has_account", { _email: email });
    if (!chk.error && chk.data === true) {
      return { ok: true as const, already_exists: true as const, email };
    }

    const created = await (supabaseAdmin as any).auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { display_name },
    });
    if (created.error) {
      const msg = String(created.error.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        return { ok: true as const, already_exists: true as const, email };
      }
      throw new Error(created.error.message);
    }
    return { ok: true as const, already_exists: false as const, email };
  });


const ROLE_LABEL: Record<string, string> = {
  gerente_geral: "Gerente geral",
  gerente_unidade: "Gerente da unidade",
  lider: "Líder",
  tecnico: "Técnico",
  professor: "Professor",
  estagiario: "Estagiário",
};

/**
 * Campos de EXIBIÇÃO de um convite do Care — os mesmos que `getCareInviteInfo`
 * já mostra. Fica aqui para que a rota nova não duplique o mapa de rótulos nem
 * a busca de unidades/convidante.
 */
async function exibicaoDoConvite(row: {
  email: string;
  display_name?: string | null;
  role?: string | null;
  unit_ids?: string[] | null;
  invited_by?: string | null;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const role = String(row.role || "");
  const isGG = role === "gerente_geral";
  const roleLabel = ROLE_LABEL[role] || role || "Membro";

  let inviter_name: string | null = null;
  if (row.invited_by) {
    const p = await (supabaseAdmin as any)
      .from("profiles").select("display_name").eq("id", row.invited_by).maybeSingle();
    inviter_name = p.data?.display_name ?? null;
  }

  let unit_names: string[] = [];
  const unitIds: string[] = Array.isArray(row.unit_ids) ? row.unit_ids : [];
  if (!isGG && unitIds.length > 0) {
    const u = await (supabaseAdmin as any)
      .from("care_units").select("id, name").in("id", unitIds);
    unit_names = ((u.data ?? []) as any[]).map((r) => r.name).filter(Boolean);
  }

  return {
    email: row.email,
    display_name: String(row.display_name || row.email.split("@")[0]),
    role,
    roleLabel,
    unit_names,
    inviter_name,
    isGG,
  };
}

/**
 * O convite do Care lido pela SESSÃO — é o que a rota `/zelo/convite` usa
 * depois do `verifyOtp`. Diferente da `getCareInviteInfo` antiga (pública,
 * autorizada por "quem tem o id"), esta exige sessão e casa pelo e-mail.
 */
export const getCareConviteInfo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let email = (context.claims as any)?.email as string | undefined;
    if (!email) {
      const { data: u } = await (supabaseAdmin as any).auth.admin.getUserById(context.userId);
      email = u?.user?.email ?? undefined;
    }
    if (!email) return { valid: false as const };

    const inv = await (supabaseAdmin as any)
      .from("care_invites")
      .select("id, email, display_name, role, unit_ids, invited_by, status, created_at")
      .ilike("email", email)
      .eq("status", "sent")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (inv.error || !inv.data) return { valid: false as const };

    return { valid: true as const, ...(await exibicaoDoConvite(inv.data)) };
  });



export interface EnvioConvite {
  ok: boolean;
  resendId?: string;
  error?: string;
}

/**
 * Envia o convite do Care e REGISTRA o que aconteceu na própria linha de
 * `care_invites` (mesma semântica de `finance_emails`). Nunca lança: quem
 * decide a cara do erro é a UI.
 */
async function sendInviteEmail(email: string, inviteId: string): Promise<EnvioConvite> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const gravarFalha = async (erro: string): Promise<EnvioConvite> => {
    await (supabaseAdmin as any)
      .from("care_invites")
      .update({ send_error: erro.slice(0, 500) })
      .eq("id", inviteId);
    return { ok: false, error: erro };
  };

  try {
    // A chave vem ANTES do generateLink: sem ela não adianta criar conta em
    // auth.users nem queimar token do Supabase.
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return await gravarFalha("RESEND_API_KEY não configurada.");

    const origin = (process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "https://m4gestaofitness.com.br").replace(/\/+$/, "");
    // O que circula NUNCA é a URL do Supabase: `/auth/v1/verify` morre no
    // primeiro GET (prévia de WhatsApp, varredura de antivírus) e o clique da
    // pessoa dá erro. Sai só um endereço nosso, montado com o `hashed_token`.
    const redirectTo = `${origin}/zelo/convite`;

    // 1) Generate the action link WITHOUT triggering Supabase's default email.
    let actionLink: string | null = null;
    const genInvite = await (supabaseAdmin as any).auth.admin.generateLink({
      type: "invite",
      email,
      options: { redirectTo, data: { care_invite_id: inviteId } },
    });
    if (genInvite.error) {
      const msg = String(genInvite.error.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        const genMagic = await (supabaseAdmin as any).auth.admin.generateLink({
          type: "magiclink",
          email,
          options: { redirectTo, data: { care_invite_id: inviteId } },
        });
        if (genMagic.error) return await gravarFalha(String(genMagic.error.message));
        const th = genMagic.data?.properties?.hashed_token as string | undefined;
        if (!th) return await gravarFalha("O provedor não devolveu o token do link — convite não enviado.");
        actionLink = montarLinkConvite(origin, th, "magiclink", "/zelo/convite");
      } else {
        return await gravarFalha(String(genInvite.error.message));
      }
    } else {
      const th = genInvite.data?.properties?.hashed_token as string | undefined;
      if (!th) return await gravarFalha("O provedor não devolveu o token do link — convite não enviado.");
      actionLink = montarLinkConvite(origin, th, "invite", "/zelo/convite");
    }
    if (!actionLink) return await gravarFalha("Falha ao gerar link de convite.");


    // 2) Fetch invite + inviter + units for personalization.
    const inv = await (supabaseAdmin as any)
      .from("care_invites")
      .select("display_name, role, unit_ids, invited_by")
      .eq("id", inviteId)
      .maybeSingle();
    if (inv.error) return await gravarFalha(String(inv.error.message));
    const inviteRow = inv.data ?? {};
    const inviteeName = inviteRow.display_name || email.split("@")[0] || "você";
    const role = String(inviteRow.role || "");
    const roleLabel = ROLE_LABEL[role] || role || "Membro";
    const isGG = role === "gerente_geral";
    const unitIds: string[] = Array.isArray(inviteRow.unit_ids) ? inviteRow.unit_ids : [];

    let inviterName = "A equipe";
    let inviterEmail: string | null = null;
    if (inviteRow.invited_by) {
      const p = await (supabaseAdmin as any)
        .from("profiles")
        .select("display_name, email")
        .eq("id", inviteRow.invited_by)
        .maybeSingle();
      if (p.data?.display_name) inviterName = p.data.display_name;
      if (p.data?.email) inviterEmail = p.data.email;
    }

    let scopeLabel = "todas as unidades";
    if (!isGG && unitIds.length > 0) {
      const u = await (supabaseAdmin as any)
        .from("care_units")
        .select("id, name")
        .in("id", unitIds);
      const names = ((u.data ?? []) as any[]).map((r) => r.name).filter(Boolean);
      if (names.length === 1) scopeLabel = names[0];
      else if (names.length > 1) scopeLabel = names.join(" e ");
    }

    // Construtor COMPARTILHADO: a identidade do Care vem da ficha do módulo.
    const { buildInviteEmail } = await import("@/lib/shared/inviteEmail");
    const { MODULES } = await import("@/lib/modules/registry");
    const mail = MODULES.care.mail!;
    const built = buildInviteEmail(mail, {
      inviteeName, inviterName, roleLabel, scopeLabel, scopeAll: isGG, actionLink,
      subject: `Você foi convidado para o M4 Zelo — ${scopeLabel}`,
    });
    const html = built.html;
    const subject = built.subject;

    // 3) Send via Resend REST API.
    const body: Record<string, unknown> = {
      from: mail.from,
      to: [email],
      subject,
      html,
      text: built.text,
    };
    if (inviterEmail) body.reply_to = inviterEmail;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return await gravarFalha(`Resend falhou (${res.status}): ${text}`);
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    await (supabaseAdmin as any)
      .from("care_invites")
      .update({ sent_at: new Date().toISOString(), resend_id: json?.id ?? null, send_error: null })
      .eq("id", inviteId);
    return { ok: true, resendId: json?.id };
  } catch (e) {
    return await gravarFalha(String((e as Error)?.message ?? e));
  }
}




