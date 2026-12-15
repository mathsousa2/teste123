import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * M4 Equipe › Envios ao eSocial (D-93). O contador (cargo «contador» no cliente) e o Diretor veem as admissões a
 * enviar e marcam «Enviada» com o recibo (`m4_registrar_esocial`, com a sessão da pessoa — o banco confere).
 * Prazo: a admissão vai ao eSocial até o dia anterior ao início do trabalho.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}
const um = (r: { data: Qualquer; error: Qualquer }, o: string) => {
  if (r.error) throw new Error(`Não consegui ler ${o}: ${r.error.message}`);
  return r.data;
};

export type EnvioEsocial = {
  vinculoId: string; cliente: string; nome: string; unidade: string | null; cargo: string | null; matricula: number | null;
  desde: string | null; prazo: string | null; status: "pendente" | "enviado"; recibo: string | null; enviadoEm: string | null;
};

export const listarEnviosEsocial = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ envios: EnvioEsocial[]; podeVer: boolean }> => {
    const sb = context.supabase as Qualquer;
    const db = await admin();
    const at = um(await db.from("m4_atuacoes").select("empresa_id, cargo").eq("user_id", context.userId).in("cargo", ["contador", "diretor"]), "as suas funções") as Qualquer[];
    const candidatas = [...new Set(at.map((a) => a.empresa_id as string))];
    const empresas: string[] = [];
    for (const e of candidatas) {
      const [c, d] = await Promise.all([
        sb.rpc("m4_contador_do_cliente", { _uid: context.userId, _empresa: e }),
        sb.rpc("m4_admin_cliente", { _uid: context.userId, _empresa: e }),
      ]);
      if (c.data === true || d.data === true) empresas.push(e);
    }
    if (!empresas.length) return { envios: [], podeVer: false };
    const vs = um(await db.from("m4_vinculos")
      .select("id, empresa_id, parte_id, contratante_unidade_id, cargo_trabalho_id, matricula, desde, esocial_status, esocial_recibo, esocial_enviado_em")
      .in("empresa_id", empresas).in("esocial_status", ["pendente", "enviado"]).neq("situacao", "desligado")
      .order("desde", { ascending: true }), "os vínculos") as Qualquer[];
    const ids = (k: string) => [...new Set(vs.map((v) => v[k]).filter(Boolean))];
    const [ents, unis, cgs, emps] = await Promise.all([
      ids("parte_id").length ? db.from("entidades_juridicas").select("id, nome").in("id", ids("parte_id")) : { data: [], error: null },
      ids("contratante_unidade_id").length ? db.from("m4_unidades").select("id, nome").in("id", ids("contratante_unidade_id")) : { data: [], error: null },
      ids("cargo_trabalho_id").length ? db.from("m4_cargos_trabalho").select("id, nome").in("id", ids("cargo_trabalho_id")) : { data: [], error: null },
      db.from("m4_empresas").select("id, nome").in("id", empresas),
    ]);
    const mapa = (r: Qualquer, o: string) => new Map(((um(r, o) ?? []) as Qualquer[]).map((x) => [x.id, x.nome as string]));
    const [nE, nU, nC, nEmp] = [mapa(ents, "as pessoas"), mapa(unis, "as unidades"), mapa(cgs, "os cargos"), mapa(emps, "os clientes")];
    const diaAntes = (d: string | null) => {
      if (!d) return null;
      const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - 1);
      return x.toISOString().slice(0, 10);
    };
    return {
      podeVer: true,
      envios: vs.map((v) => ({
        vinculoId: v.id, cliente: nEmp.get(v.empresa_id) ?? v.empresa_id, nome: nE.get(v.parte_id) ?? "—",
        unidade: nU.get(v.contratante_unidade_id) ?? null, cargo: nC.get(v.cargo_trabalho_id) ?? null, matricula: v.matricula,
        desde: v.desde, prazo: diaAntes(v.desde), status: v.esocial_status, recibo: v.esocial_recibo, enviadoEm: v.esocial_enviado_em,
      })),
    };
  });

export const registrarEnvioEsocial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    vinculoId: z.string().uuid(), recibo: z.string().trim().min(5).max(60), enviadoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as Qualquer).rpc("m4_registrar_esocial", { _vinculo: data.vinculoId, _recibo: data.recibo, _enviado_em: data.enviadoEm });
    if (r.error) throw new Error(r.error.message);
    return { ok: true as const };
  });
