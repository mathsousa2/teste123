import { avisosDeRenovacao } from "@/lib/folha/convencaoRenovacao";
import { notificacoesParaCriar } from "@/lib/folha/convencaoSino";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

/** Grava no sino dos diretores os avisos de renovação de hoje. Devolve quantos criou. Erro de leitura = exceção (nunca «nada»). */
export async function avisarDiretoresDasConvencoes(hoje: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as Qualquer;
  const conv = await db.from("m4_convencoes").select("id, uf, nome, sindicato_laboral, vigente_desde, vigente_ate, data_base_mes").is("empresa_id", null);
  if (conv.error) throw new Error("convenções: " + conv.error.message);
  const avisos = avisosDeRenovacao(
    ((conv.data ?? []) as Qualquer[]).map((c) => ({ id: c.id, uf: c.uf, nome: c.nome, sindicatoLaboral: c.sindicato_laboral, desde: c.vigente_desde, ate: c.vigente_ate, dataBaseMes: c.data_base_mes })),
    hoje,
  );
  if (avisos.length === 0) return 0;
  const dir = await db.from("m4_atuacoes").select("user_id").like("cargo", "diretor%");
  if (dir.error) throw new Error("diretores: " + dir.error.message);
  const diretores = ((dir.data ?? []) as Qualquer[]).map((d) => d.user_id).filter(Boolean) as string[];
  if (diretores.length === 0) return 0;
  const ex = await db
    .from("legal_notificacoes")
    .select("user_id, tipo, alvo_id")
    .eq("alvo_tipo", "convencao")
    .in("alvo_id", avisos.map((a) => a.convencaoId));
  if (ex.error) throw new Error("sino: " + ex.error.message);
  const novas = notificacoesParaCriar(avisos, diretores, (ex.data ?? []) as Qualquer[]);
  if (novas.length === 0) return 0;
  const ins = await db.from("legal_notificacoes").insert(novas);
  if (ins.error) throw new Error("sino (gravar): " + ins.error.message);
  return novas.length;
}
