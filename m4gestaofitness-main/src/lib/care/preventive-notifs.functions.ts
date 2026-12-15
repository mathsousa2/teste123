import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Recalcula (upsert/apaga) o card único "preventiva_resumo" por unidade
 * atendida pelo técnico logado. Fonte única de verdade — reaproveita a mesma
 * regra "vencida" do PreventivaView (dias desde a última manutenção >
 * limite_days por rule_key de care_maintenance_rules).
 */
export const refreshPreventivaResumoNotifs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase as any;
    try {
      await sb.rpc("care_refresh_preventiva_notifs", { p_user_id: context.userId });
    } catch {
      // best-effort — notificação nunca deve quebrar a UI
    }
    return { ok: true };
  });
