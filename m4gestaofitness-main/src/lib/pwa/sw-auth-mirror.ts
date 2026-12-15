// Espelha a sessão do Supabase (tokens + creds do projeto) num store do IndexedDB
// que o Service Worker consegue ler. Sem isso o SW não tem como fazer chamadas
// autenticadas quando acorda em background.
//
// Chaves:
//   - m4-auth  -> { access_token, refresh_token, expires_at, supabaseUrl, anonKey }
//
// Não usamos localStorage porque o SW não tem acesso a ele.

import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";

export const AUTH_MIRROR_KEY = "m4-auth";

type AuthMirror = {
  access_token: string | null;
  refresh_token: string | null;
  expires_at: number | null; // epoch seconds
  supabaseUrl: string;
  anonKey: string;
};

function resolveCreds(): { supabaseUrl: string; anonKey: string } | null {
  const url =
    (import.meta as any)?.env?.VITE_SUPABASE_URL ||
    (typeof process !== "undefined" ? (process as any).env?.SUPABASE_URL : "");
  const key =
    (import.meta as any)?.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    (typeof process !== "undefined" ? (process as any).env?.SUPABASE_PUBLISHABLE_KEY : "");
  if (!url || !key) return null;
  return { supabaseUrl: url, anonKey: key };
}

async function writeMirror(patch: Partial<AuthMirror>) {
  const creds = resolveCreds();
  if (!creds) return;
  const prev = ((await get(AUTH_MIRROR_KEY)) as AuthMirror | undefined) ?? null;
  const next: AuthMirror = {
    access_token: prev?.access_token ?? null,
    refresh_token: prev?.refresh_token ?? null,
    expires_at: prev?.expires_at ?? null,
    supabaseUrl: creds.supabaseUrl,
    anonKey: creds.anonKey,
    ...patch,
  };
  await set(AUTH_MIRROR_KEY, next);
}

let installed = false;

export function installAuthMirror(): void {
  if (installed) return;
  if (typeof window === "undefined") return;
  installed = true;

  // Boot: escreve o snapshot atual (mesmo se sem sessão, guarda url/anon).
  void (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const s = data?.session ?? null;
      await writeMirror({
        access_token: s?.access_token ?? null,
        refresh_token: s?.refresh_token ?? null,
        expires_at: s?.expires_at ?? null,
      });
    } catch {
      // sem sessão / storage offline — só garante creds
      await writeMirror({});
    }
  })();

  // Escuta mudanças (login, refresh, logout) e mantém o espelho fresco.
  supabase.auth.onAuthStateChange((_event, session) => {
    void writeMirror({
      access_token: session?.access_token ?? null,
      refresh_token: session?.refresh_token ?? null,
      expires_at: session?.expires_at ?? null,
    });
  });
}
