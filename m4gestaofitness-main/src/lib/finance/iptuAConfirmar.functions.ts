import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cadastroDoCarne, lerCarne, type Carne, type CampoCarne } from "./iptuAConfirmar";

/**
 * IPTU «a confirmar» (passo 7). Lista: carnês do M4 Acordo ligados a um imóvel cujo (imóvel, exercício) ainda
 * não tem IPTU no Contas, só das unidades a que a pessoa tem acesso. Confirmar: relê tudo do banco (nada vem do
 * navegador além da forma de pagamento) e grava pelo mesmo caminho do formulário de IPTUs (RLS da pessoa).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

export type IptuAConfirmar = Carne & {
  contratoId: string;
  unitId: string;
  unidade: string;
  imovelId: string;
  imovel: string;
  /** Há IPTU do mesmo exercício nesta unidade sem imóvel escolhido: pode ser este, cadastrado à mão. */
  semImovelNoAno: boolean;
};

const anoDe = (e: Qualquer): number => (typeof e.meta?.ano === "number" ? e.meta.ano : e.start_year);

async function montar(sb: Qualquer, legalUnits: string[], contratoId?: string): Promise<IptuAConfirmar[]> {
  const uni = await sb.from("m4_unidades").select("id, nome, legal_unit_id").in("legal_unit_id", legalUnits);
  if (uni.error) throw new Error("Não consegui ler as unidades: " + uni.error.message);
  const porId = new Map<string, Qualquer>((uni.data ?? []).map((u: Qualquer) => [u.id, u]));
  if (!porId.size) return [];
  let q = sb
    .from("legal_contratos")
    .select("id, unidade_id, imovel_id")
    .eq("perfil", "iptu")
    .neq("status", "arquivado")
    .not("imovel_id", "is", null)
    .in("unidade_id", [...porId.keys()]);
  if (contratoId) q = q.eq("id", contratoId);
  const con = await q;
  if (con.error) throw new Error("Não consegui ler os carnês do Acordo: " + con.error.message);
  const contratos = con.data ?? [];
  if (!contratos.length) return [];
  const [cam, imv, ext] = await Promise.all([
    sb.from("legal_campos").select("contrato_id, campo, valor_texto, valor_confirmado, valor_num, nao_encontrado, conferido_em").in("contrato_id", contratos.map((c: Qualquer) => c.id)),
    sb.from("m4_unidade_imoveis").select("id, nome").in("id", contratos.map((c: Qualquer) => c.imovel_id)),
    sb.from("extras").select("unit_id, imovel_id, start_year, meta").eq("kind", "iptu").in("unit_id", legalUnits),
  ]);
  const erro = cam.error ?? imv.error ?? ext.error;
  if (erro) throw new Error("Não consegui ler o que falta confirmar: " + erro.message);
  const nomeImv = new Map<string, string>((imv.data ?? []).map((i: Qualquer) => [i.id, i.nome]));
  const out: IptuAConfirmar[] = [];
  for (const c of contratos) {
    const campos: CampoCarne[] = (cam.data ?? [])
      .filter((f: Qualquer) => f.contrato_id === c.id && !f.nao_encontrado)
      .map((f: Qualquer) => ({ campo: f.campo, valor: f.valor_confirmado ?? f.valor_texto, valorNum: f.valor_num == null ? null : Number(f.valor_num), conferido: !!f.conferido_em }));
    const carne = lerCarne(campos);
    if (!carne) continue;
    const u = porId.get(c.unidade_id);
    const doAno = (ext.data ?? []).filter((e: Qualquer) => e.unit_id === u.legal_unit_id && anoDe(e) === carne.exercicio);
    if (doAno.some((e: Qualquer) => e.imovel_id === c.imovel_id)) continue; // já está no Contas
    out.push({
      ...carne,
      contratoId: c.id,
      unitId: u.legal_unit_id,
      unidade: u.nome,
      imovelId: c.imovel_id,
      imovel: nomeImv.get(c.imovel_id) ?? "Imóvel",
      semImovelNoAno: doAno.some((e: Qualquer) => !e.imovel_id),
    });
  }
  return out.sort((a, b) => a.unidade.localeCompare(b.unidade) || b.exercicio - a.exercicio);
}

async function unidadesComAcesso(context: Qualquer): Promise<string[]> {
  const sb = await admin();
  const u = await sb.from("m4_unidades").select("legal_unit_id").not("legal_unit_id", "is", null);
  if (u.error) throw new Error("Não consegui ler as unidades: " + u.error.message);
  const ids: string[] = (u.data ?? []).map((x: Qualquer) => x.legal_unit_id);
  const ok: string[] = [];
  for (const id of ids) {
    const r = await context.supabase.rpc("can_access_unit", { _user_id: context.userId, _unit_id: id });
    if (r.error) throw new Error("Não consegui conferir seu acesso: " + r.error.message);
    if (r.data === true) ok.push(id);
  }
  return ok;
}

export const listarIptusAConfirmar = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<IptuAConfirmar[]> => {
    const unidades = await unidadesComAcesso(context);
    if (!unidades.length) return [];
    return montar(await admin(), unidades);
  });

export const confirmarIptuDoCarne = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({ contratoId: z.string().uuid(), modo: z.enum(["avista", "parcelada"]), parcelas: z.number().int().min(1).max(10).optional() })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const unidades = await unidadesComAcesso(context);
    const [item] = await montar(await admin(), unidades, data.contratoId);
    if (!item) throw new Error("Este IPTU não está mais a confirmar (já está no Contas, ou o carnê mudou). Recarregue.");
    if (data.modo === "parcelada" && !data.parcelas) throw new Error("Informe em quantas parcelas.");
    const payload = cadastroDoCarne(
      item,
      { unitId: item.unitId, imovelId: item.imovelId, imovelNome: item.imovel, contratoId: item.contratoId },
      data.modo === "avista" ? { modo: "avista" } : { modo: "parcelada", parcelas: data.parcelas as number },
    );
    const { gravarExtra } = await import("./extras.server");
    return gravarExtra(context.supabase, payload as never, context.userId);
  });
