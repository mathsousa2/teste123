import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const hasAnyCareRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<boolean> => {
    const { data, error } = await (context.supabase as any)
      .from("care_user_roles")
      .select("user_id")
      .eq("user_id", context.userId)
      .limit(1);
    if (error) return false;
    return Array.isArray(data) && data.length > 0;
  });

export type CareArea = "equipamentos" | "estrutura";

export const getCareAreas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CareArea[]> => {
    const uid = context.userId;
    // App admin vê tudo.
    const { data: adminRow } = await (context.supabase as any)
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .eq("role", "admin")
      .maybeSingle();
    if (adminRow) return ["equipamentos", "estrutura"];

    const { data, error } = await (context.supabase as any)
      .from("care_user_roles")
      .select("area")
      .eq("user_id", uid);
    if (error || !Array.isArray(data) || data.length === 0) return ["equipamentos"];

    const set = new Set<CareArea>();
    for (const row of data) {
      const a = (row as any).area as string | null;
      if (a === "ambas") { set.add("equipamentos"); set.add("estrutura"); }
      else if (a === "estrutura") set.add("estrutura");
      else set.add("equipamentos");
    }
    if (set.size === 0) set.add("equipamentos");
    return Array.from(set);
  });

export const acceptCareInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ accepted: number }> => {
    const userId = context.userId;
    const claimsEmail = (context.claims as any)?.email as string | undefined;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let email = claimsEmail;
    if (!email) {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(userId);
      email = u?.user?.email ?? undefined;
    }
    if (!email) return { accepted: 0 };

    const { data, error } = await supabaseAdmin.rpc("care_accept_invites_for_user", {
      p_user_id: userId,
      p_email: email,
    });

    if (error) {
      console.error("care_accept_invites_for_user failed:", error);
      return { accepted: 0 };
    }

    return { accepted: typeof data === "number" ? data : 0 };
  });
