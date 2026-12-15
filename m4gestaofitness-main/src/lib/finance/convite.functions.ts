import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { rotuloPapelFinance } from "./roles";

export interface FinanceConviteInfo {
  valid: boolean;
  email: string;
  display_name: string;
  inviter_name: string | null;
  roleLabel: string;
  unit_names: string[];
  /** Já tem senha própria (não precisa criar uma). */
  temSenha: boolean;
}

/**
 * Dados da tela de aceite do convite do Finance. Lidos da SESSÃO — o link do
 * convite já entra logado —, não de uma tabela de convites: no Finance o papel
 * e as unidades são concedidos na hora do convite.
 */
export const getFinanceConviteInfo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceConviteInfo> => {
    const { data: p } = await context.supabase
      .from("profiles")
      .select("display_name, email")
      .eq("id", context.userId)
      .maybeSingle();
    const { data: roles } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const list = (roles ?? []).map((r) => String(r.role));
    const role =
      list.find((r) => r === "admin") ??
      list.find((r) => r === "manager") ??
      list.find((r) => r === "socio_investidor") ??
      list.find((r) => r === "viewer") ??
      null;

    const { data: uu } = await context.supabase
      .from("user_units")
      .select("unit_id")
      .eq("user_id", context.userId);
    const ids = (uu ?? []).map((r) => r.unit_id as string);
    const { data: us } = ids.length
      ? await context.supabase.from("units").select("id, name").in("id", ids)
      : { data: [] as Array<{ id: string; name: string }> };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: temSenha } = await (context.supabase as any).rpc("eu_tenho_senha");

    // Quem convidou fica em `finance_emails`, que é área de admin — leitura
    // pontual pelo cliente de serviço, restrita ao próprio e-mail da sessão.
    let inviter_name: string | null = null;
    const email = (p?.email ?? "").toLowerCase();
    if (email) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const admin = supabaseAdmin as any;
      const { data: em } = await admin
        .from("finance_emails")
        .select("enviado_por, created_at")
        .eq("destinatario_email", email)
        .eq("tipo", "convite")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (em?.enviado_por) {
        const { data: inv } = await admin
          .from("profiles").select("display_name").eq("id", em.enviado_por).maybeSingle();
        inviter_name = inv?.display_name ?? null;
      }
    }

    return {
      valid: !!role,
      email: p?.email ?? "",
      display_name: p?.display_name || (p?.email ?? "").split("@")[0] || "",
      inviter_name,
      roleLabel: role ? rotuloPapelFinance(role) : "",
      unit_names: (us ?? []).map((u) => u.name),
      temSenha: temSenha === true,
    };
  });
