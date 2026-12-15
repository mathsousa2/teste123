import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Estado da CONTA da pessoa logada (não do módulo): ela já criou uma senha?
 * Quem chega por magic link de convite tem sessão mas pode não ter senha —
 * é isso que a tela de aceite precisa saber para pedir (ou não) uma senha.
 */
export const meuAcesso = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (context.supabase as any).rpc("eu_tenho_senha");
    return { temSenha: data === true };
  });
