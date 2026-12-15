import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { NomeTabela } from "@/lib/folha/tabelas";

/**
 * Configurações › Tabelas da folha (T2). Leitura com a sessão da pessoa (RLS da 0281: conta aprovada lê).
 * «Marcar como conferida» é ATO DE PESSOA: o servidor confere que quem apertou administra a plataforma e só então
 * grava, com o id DELA, pela função m4_conferir_tabela_oficial (só o servidor a executa).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

export interface LinhaTela {
  id: string;
  tabela: NomeTabela;
  vigente_desde: string;
  vigente_ate: string | null;
  /** Os dados da linha, em JSON (a tela lê com JSON.parse). */
  dadosJson: string;
  fonte_ato: string;
  fonte_url: string;
  observacao: string | null;
  conferido_em: string | null;
  conferido_por_nome: string | null;
}

async function souAdmin(supabase: Qualquer, uid: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  if (error) throw new Error("Não consegui conferir sua permissão: " + error.message);
  return data === true;
}

export const listarTabelasOficiais = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ linhas: LinhaTela[]; podeConferir: boolean }> => {
    const sb = context.supabase as Qualquer;
    const { data, error } = await sb
      .from("m4_tabelas_oficiais")
      .select("id, tabela, vigente_desde, vigente_ate, dados, fonte_ato, fonte_url, observacao, conferido_em, conferido_por")
      .order("tabela")
      .order("vigente_desde", { ascending: false });
    if (error) throw new Error("Não consegui ler as tabelas: " + error.message);
    const linhas = (data ?? []) as Qualquer[];
    const ids = [...new Set(linhas.map((l) => l.conferido_por).filter(Boolean))] as string[];
    let nomes = new Map<string, string>();
    if (ids.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const p = await (supabaseAdmin as Qualquer).from("profiles").select("id, display_name").in("id", ids);
      if (p.error) throw new Error("Não consegui ler quem conferiu: " + p.error.message);
      nomes = new Map(((p.data ?? []) as Qualquer[]).map((x) => [x.id, x.display_name ?? "alguém sem nome"]));
    }
    return {
      linhas: linhas.map((l) => ({
        id: l.id,
        tabela: l.tabela,
        vigente_desde: l.vigente_desde,
        vigente_ate: l.vigente_ate,
        dadosJson: JSON.stringify(l.dados ?? {}),
        fonte_ato: l.fonte_ato,
        fonte_url: l.fonte_url,
        observacao: l.observacao,
        conferido_em: l.conferido_em,
        conferido_por_nome: l.conferido_por ? (nomes.get(l.conferido_por) ?? "alguém") : null,
      })),
      podeConferir: await souAdmin(sb, context.userId),
    };
  });

export const conferirTabelaOficial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<{ conferidoEm: string }> => {
    if (!(await souAdmin(context.supabase as Qualquer, context.userId))) throw new Error("Só quem administra a plataforma confere tabela oficial.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: em, error } = await (supabaseAdmin as Qualquer).rpc("m4_conferir_tabela_oficial", { _id: data.id, _quem: context.userId });
    if (error) throw new Error("Não consegui marcar como conferida: " + error.message);
    return { conferidoEm: em as string };
  });
