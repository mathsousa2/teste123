import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const exportFullBackup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Backup INTEIRO (todas as unidades, perfis e papéis de todos os clientes): só quem administra o M4.
    const { exigirAdminM4 } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminM4(context.supabase, context.userId);

    const [units, entries, extras, adjustments, profiles, roles] = await Promise.all([
      context.supabase.from("units").select("*"),
      context.supabase.from("monthly_entries").select("*"),
      context.supabase.from("extras").select("*"),
      context.supabase.from("lease_adjustments").select("*"),
      context.supabase.from("profiles").select("*"),
      context.supabase.from("user_roles").select("*"),
    ]);
    for (const r of [units, entries, extras, adjustments, profiles, roles]) {
      if (r.error) throw new Error(r.error.message);
    }
    return {
      generated_at: new Date().toISOString(),
      app: "M4 Contas",
      version: 2,
      tables: {
        units: units.data ?? [],
        monthly_entries: entries.data ?? [],
        extras: extras.data ?? [],
        lease_adjustments: adjustments.data ?? [],
        profiles: profiles.data ?? [],
        user_roles: roles.data ?? [],
      },
    };
  });
