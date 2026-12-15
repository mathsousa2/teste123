import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FichasComuns } from "@/lib/m4/fichasComuns";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

/** Bancos e sistemas do cadastro único. Catálogo comum: qualquer pessoa com login lê (não há dado de cliente). */
export const lerFichasComuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<FichasComuns> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as Qualquer;
    const r = await sb
      .from("m4_entidade_categorias")
      .select("categoria, valores, entidades_juridicas!inner(id, nome, cor, logo, ativo)")
      .in("categoria", ["financeira", "sistema"])
      .eq("ativo", true);
    if (r.error) throw new Error("Não consegui ler os bancos e sistemas: " + r.error.message);
    const linhas = (r.data ?? []).filter((x: Qualquer) => x.entidades_juridicas?.ativo !== false);
    const bancos = linhas
      .filter((x: Qualquer) => x.categoria === "financeira" && x.valores?.compe)
      .map((x: Qualquer) => ({
        id: x.entidades_juridicas.id,
        cod: String(x.valores.compe),
        n: x.entidades_juridicas.nome,
        bg: x.entidades_juridicas.cor ?? "#0f2e3d",
        fg: x.valores.cor_texto ?? "#FFFFFF",
        logo: x.entidades_juridicas.logo || undefined,
      }))
      .sort((a: Qualquer, b: Qualquer) => a.n.localeCompare(b.n, "pt-BR"));
    const sistemas = linhas
      .filter((x: Qualquer) => x.categoria === "sistema")
      .map((x: Qualquer) => ({ id: x.entidades_juridicas.id, n: x.entidades_juridicas.nome, logo: x.entidades_juridicas.logo || undefined }))
      .sort((a: Qualquer, b: Qualquer) => a.n.localeCompare(b.n, "pt-BR"));
    return { bancos, sistemas };
  });
