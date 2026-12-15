import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TIPOS_VINCULO } from "@/lib/equipe/admissao";

/**
 * M4 Equipe › Importar planilha (D-92). As unidades são só as que a pessoa pode admitir (`m4_unidades_que_admito`);
 * cada linha grava pelo `m4_admitir` com a sessão dela (o banco confere tudo de novo), como «quem já trabalha».
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

export type OpcoesImportacao = {
  clientes: { id: string; nome: string }[];
  empresaId: string | null;
  unidades: { id: string; nome: string; cnpj: string | null }[];
  cargos: { id: string; nome: string }[];
};

export const opcoesImportacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ empresaId: z.string().max(80).nullish() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<OpcoesImportacao> => {
    const r = await (context.supabase as Qualquer).rpc("m4_unidades_que_admito");
    if (r.error) throw new Error("Não consegui conferir em quais unidades você pode cadastrar: " + r.error.message);
    const ids = ((r.data ?? []) as unknown[]).map(String);
    if (!ids.length) return { clientes: [], empresaId: null, unidades: [], cargos: [] };
    const db = await admin();
    const un = await db.from("m4_unidades").select("id, nome, empresa_id, entidade_id, ordem").in("id", ids).order("ordem");
    if (un.error) throw new Error("Não consegui ler as unidades: " + un.error.message);
    const todas = (un.data ?? []) as Qualquer[];
    const emp = await db.from("m4_empresas").select("id, nome").in("id", [...new Set(todas.map((u) => u.empresa_id))]).order("nome");
    if (emp.error) throw new Error("Não consegui ler os clientes: " + emp.error.message);
    const clientes = ((emp.data ?? []) as Qualquer[]).map((e) => ({ id: e.id as string, nome: e.nome as string }));
    const empresaId = (data.empresaId && clientes.some((c) => c.id === data.empresaId) ? data.empresaId : null)
      ?? clientes.find((c) => c.id !== "m4")?.id ?? clientes[0]?.id ?? null;
    if (!empresaId) return { clientes, empresaId: null, unidades: [], cargos: [] };
    const doCliente = todas.filter((u) => u.empresa_id === empresaId);
    const entIds = doCliente.map((u) => u.entidade_id).filter(Boolean);
    const [en, cg] = await Promise.all([
      entIds.length ? db.from("entidades_juridicas").select("id, cnpj").in("id", entIds) : Promise.resolve({ data: [], error: null }),
      db.from("m4_cargos_trabalho").select("id, nome").eq("empresa_id", empresaId).eq("ativo", true).order("nome"),
    ]);
    if (en.error) throw new Error("Não consegui ler os CNPJs: " + en.error.message);
    if (cg.error) throw new Error("Não consegui ler os cargos: " + cg.error.message);
    const cnpj = new Map(((en.data ?? []) as Qualquer[]).map((e) => [e.id, e.cnpj as string | null]));
    return {
      clientes, empresaId,
      unidades: doCliente.map((u) => ({ id: u.id, nome: u.nome, cnpj: u.entidade_id ? (cnpj.get(u.entidade_id) ?? null) : null })),
      cargos: ((cg.data ?? []) as Qualquer[]).map((c) => ({ id: c.id, nome: c.nome })),
    };
  });

const Linha = z.object({
  linha: z.number().int(),
  unidade_id: z.string().uuid(),
  cargo_trabalho_id: z.string().uuid(),
  tipo_vinculo: z.enum(TIPOS_VINCULO.map((t) => t.valor) as [string, ...string[]]),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  matricula: z.number().int().positive(),
  cpf: z.string().regex(/^\d{11}$/),
  nome: z.string().trim().min(3).max(120),
  salario: z.number().nonnegative().nullable(),
  valor_hora: z.number().nonnegative().nullable(),
  carga_semanal_min: z.number().int().positive().max(10080).nullable(),
});
export type LinhaImportacao = z.infer<typeof Linha>;
export type ResultadoLinha = { linha: number; ok: boolean; matricula?: number; situacao?: string; faltam?: string[]; erro?: string };

export const importarColaboradores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ linhas: z.array(Linha).min(1).max(300) }).parse(d))
  .handler(async ({ data, context }): Promise<ResultadoLinha[]> => {
    const sb = context.supabase as Qualquer;
    const out: ResultadoLinha[] = [];
    for (const l of data.linhas) {
      const { linha, matricula, ...resto } = l;
      const r = await sb.rpc("m4_admitir", {
        _d: { ...resto, matricula: String(matricula), origem: "cadastro_existente", documentos: [], chaves_pix: [] },
      });
      if (r.error) out.push({ linha, ok: false, erro: r.error.message });
      else out.push({ linha, ok: true, matricula: r.data?.matricula, situacao: r.data?.situacao, faltam: r.data?.faltam ?? [] });
    }
    return out;
  });
