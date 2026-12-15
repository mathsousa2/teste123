import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ROLE = z.enum(["admin", "manager", "socio_investidor", "viewer"]);
export type TeamRole = z.infer<typeof ROLE>;

export const listMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Papéis de TODOS (lidos com a chave do servidor) só para quem administra a plataforma M4:
    // `user_roles` é global, sem cliente dono. Erro da consulta nunca vale como permissão.
    const { data: isAdmin, error: rErr } = await context.supabase
      .rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (rErr) throw new Error("Não consegui conferir sua permissão: " + rErr.message);
    const { data: profiles, error } = await context.supabase
      .from("profiles").select("id, display_name, created_at").order("created_at");
    if (error) throw new Error(error.message);

    let allRoles: { user_id: string; role: string }[] = [];
    if (isAdmin === true) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.from("user_roles").select("user_id, role");
      allRoles = (data ?? []) as { user_id: string; role: string }[];
    } else {
      const { data: roles } = await context.supabase.from("user_roles").select("user_id, role");
      allRoles = (roles ?? []) as { user_id: string; role: string }[];
    }
    const roleMap: Record<string, string[]> = {};
    allRoles.forEach((r) => {
      (roleMap[r.user_id] ??= []).push(r.role);
    });
    return {
      isAdmin: isAdmin === true,
      members: (profiles ?? []).map((p) => ({
        id: p.id,
        display_name: p.display_name,
        created_at: p.created_at,
        roles: roleMap[p.id] ?? [],
      })),
    };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ userId: z.string().uuid(), role: ROLE }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // `user_roles` é papel GLOBAL da plataforma (sem cliente dono): só quem administra o M4.
    const { exigirAdminM4 } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminM4(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error } = await supabaseAdmin
      .from("user_roles").insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
