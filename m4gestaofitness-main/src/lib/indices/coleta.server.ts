/**
 * T1 · As dependências REAIS da rotina dos índices: rede (fetch com prazo) e banco (chave do servidor, que é a
 * única que escreve em `m4_indices` — migração 0280). A lógica está em `coleta.ts`.
 */
import type { DepsColeta } from "./coleta";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

export async function criarDepsColeta(): Promise<DepsColeta> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as Qualquer;
  return {
    buscar: async (url) => {
      const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const texto = await r.text();
      try {
        return JSON.parse(texto);
      } catch {
        throw new Error("a fonte não devolveu JSON (fora do ar?)");
      }
    },
    gravar: async (linhas) => {
      const agora = new Date().toISOString();
      const { error } = await sb.from("m4_indices").upsert(
        linhas.map((l) => ({ ...l, lido_em: agora })),
        { onConflict: "indice,mes" },
      );
      if (error) throw new Error(error.message);
    },
    registrar: async (r) => {
      const { error } = await sb.from("m4_indices_leituras").insert(r);
      if (error) throw new Error(error.message);
    },
  };
}
