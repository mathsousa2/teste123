// Helper que evita chamada de rede para pegar o usuário atual.
// supabase.auth.getUser() bate na rede (revalida o token) — falha offline mesmo
// com sessão válida em localStorage. supabase.auth.getSession() só lê o
// localStorage e funciona offline. Use este helper em todos os fluxos do
// técnico / QR / report / preventiva para que o app siga funcionando sem sinal.
//
// A forma do retorno espelha getUser() para permitir substituição drop-in:
//   const { data, error } = await getLocalUser();
//   const uid = data.user?.id;

import { supabase } from "@/integrations/supabase/client";

export type LocalUser = { id: string; email?: string | null } | null;

export async function getLocalUser(): Promise<{
  data: { user: LocalUser };
  error: null;
}> {
  try {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user ?? null;
    return { data: { user: u ? { id: u.id, email: u.email ?? null } : null }, error: null };
  } catch {
    return { data: { user: null }, error: null };
  }
}
