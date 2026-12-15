import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * «Solicitar ao M4 Acordo» (0204, Gustavo 10/12/2026): qualquer setor pede um contrato de uma
 * unidade; o pedido cai no Acordo (aba Apontamentos) e fecha quando o Acordo liga um contrato.
 * 🔴 A tabela tem RLS sem policy: tudo passa por aqui, que confere quem pede e quem vê; quem
 * atende é conferido de novo no banco (`m4_solicitacao_atender`).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

async function papeis(supabase: Qualquer, uid: string): Promise<string[] | null> {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
  if (error) return null;
  return (data ?? []).map((r: Qualquer) => r.role as string);
}

export type SituacaoNoAcordo = {
  /** Contrato daquela subcategoria já guardado no Acordo para a unidade. */
  contratos: { id: string; titulo: string }[];
  /** Pedido aberto, se houver. */
  aberta: { id: string; pedidoEm: string; assunto: string } | null;
};

const tituloDe = (c: Qualquer) =>
  (c.identificador && String(c.identificador).trim()) || (c.titulo && String(c.titulo).trim()) || "Contrato sem título";

/** Para a ficha da unidade (Configurações, só admin): o que o Acordo tem e o que foi pedido. */
export const situacaoNoAcordo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unidadeId: z.string().uuid(), subcategoria: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }): Promise<SituacaoNoAcordo | null> => {
    const r = await papeis(context.supabase, context.userId);
    if (!r || !r.includes("admin")) return null;
    const sb = await admin();
    const [c, s] = await Promise.all([
      sb.from("legal_contratos").select("id, titulo, identificador").eq("unidade_id", data.unidadeId).eq("subcategoria", data.subcategoria),
      sb.from("m4_solicitacoes_acordo").select("id, pedido_em, assunto")
        .eq("unidade_id", data.unidadeId).eq("subcategoria", data.subcategoria).eq("estado", "aberta").maybeSingle(),
    ]);
    if (c.error || s.error) return null;
    return {
      contratos: (c.data ?? []).map((x: Qualquer) => ({ id: x.id, titulo: tituloDe(x) })),
      aberta: s.data ? { id: s.data.id, pedidoEm: s.data.pedido_em, assunto: s.data.assunto } : null,
    };
  });

export const solicitarAoAcordo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        subcategoria: z.string().min(1),
        assunto: z.string().trim().min(3).max(500),
        origem: z.enum(["configuracoes", "contas", "equipe", "zelo", "insumo", "acordo"]),
        /** De qual imóvel é o documento (0213); ao atender, o contrato é ligado a ele. */
        imovelId: z.string().uuid().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    // Hoje quem pede é quem tem papel no M4 (a ficha da unidade é de admin). Setores sem papel
    // global pedirão pelo próprio módulo quando o botão chegar lá.
    const r = await papeis(context.supabase, context.userId);
    if (r === null) throw new Error("Não consegui conferir sua permissão.");
    if (r.length === 0) throw new Error("Só quem tem acesso ao M4 pede contrato ao Acordo.");
    const sb = await admin();
    if (data.imovelId) {
      const im = await sb.from("m4_unidade_imoveis").select("id").eq("id", data.imovelId).eq("unidade_id", data.unidadeId).maybeSingle();
      if (im.error) throw new Error("Não consegui conferir o imóvel: " + im.error.message);
      if (!im.data) throw new Error("Este imóvel não é desta unidade.");
    }
    const { error } = await sb.from("m4_solicitacoes_acordo").insert({
      unidade_id: data.unidadeId,
      subcategoria: data.subcategoria,
      assunto: data.assunto,
      origem: data.origem,
      pedido_por: context.userId,
      imovel_id: data.imovelId ?? null,
    });
    if (error) {
      if (error.code === "23505") throw new Error("Já existe um pedido aberto para isto, esperando o Acordo.");
      throw new Error(error.message);
    }
    return { ok: true as const };
  });

export type SolicitacaoNaFila = {
  id: string;
  unidade: string;
  subcategoria: string;
  subcategoriaNome: string;
  assunto: string;
  pedidoPor: string;
  pedidoEm: string;
  /** Contratos da unidade que podem atender (os da mesma subcategoria primeiro). */
  candidatos: { id: string; titulo: string; mesmaSub: boolean }[];
  /** Para «Guardar contrato novo»: abre o Acordo na unidade. */
  legalUnitId: string | null;
};

/** Fila do Acordo: pedidos abertos. Hoje a direção vê (admin/diretor). */
export const listarSolicitacoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SolicitacaoNaFila[] | null> => {
    const r = await papeis(context.supabase, context.userId);
    if (!r) return null;
    if (!r.includes("admin") && !r.includes("diretor")) return [];
    const sb = await admin();
    const s = await sb.from("m4_solicitacoes_acordo").select("*").eq("estado", "aberta").order("pedido_em");
    if (s.error) return null;
    const linhas = s.data ?? [];
    if (linhas.length === 0) return [];
    const unidades = [...new Set(linhas.map((l: Qualquer) => l.unidade_id))];
    const [u, sub, c, p] = await Promise.all([
      sb.from("m4_unidades").select("id, nome, legal_unit_id").in("id", unidades),
      sb.from("m4_acordo_subcategorias").select("key, nome"),
      sb.from("legal_contratos").select("id, titulo, identificador, subcategoria, unidade_id").in("unidade_id", unidades),
      sb.from("profiles").select("id, display_name").in("id", [...new Set(linhas.map((l: Qualquer) => l.pedido_por))]),
    ]);
    if (u.error || sub.error || c.error || p.error) return null;
    const un = new Map<string, Qualquer>((u.data ?? []).map((x: Qualquer) => [x.id, x]));
    const sn = new Map<string, string>((sub.data ?? []).map((x: Qualquer) => [x.key, x.nome]));
    const pn = new Map<string, string>((p.data ?? []).map((x: Qualquer) => [x.id, x.display_name]));
    return linhas.map((l: Qualquer) => ({
      id: l.id,
      unidade: un.get(l.unidade_id)?.nome ?? "Unidade",
      subcategoria: l.subcategoria,
      subcategoriaNome: sn.get(l.subcategoria) ?? l.subcategoria,
      assunto: l.assunto,
      pedidoPor: pn.get(l.pedido_por)?.trim() || "alguém do M4",
      pedidoEm: l.pedido_em,
      legalUnitId: un.get(l.unidade_id)?.legal_unit_id ?? null,
      candidatos: (c.data ?? [])
        .filter((x: Qualquer) => x.unidade_id === l.unidade_id)
        .map((x: Qualquer) => ({ id: x.id, titulo: tituloDe(x), mesmaSub: x.subcategoria === l.subcategoria }))
        .sort((a: Qualquer, b: Qualquer) => Number(b.mesmaSub) - Number(a.mesmaSub)),
    }));
  });

export const atenderSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), contratoId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (await admin()).rpc("m4_solicitacao_atender", {
      _uid: context.userId,
      _id: data.id,
      _contrato_id: data.contratoId,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
