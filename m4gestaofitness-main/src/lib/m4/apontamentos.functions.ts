import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  detalheCorrecao, ROTULO_ALVO, type Apontamento, type DadosApontamentos, type ItemHistorico, type ModuloApont,
} from "@/lib/m4/apontamentos";

/**
 * Apontamentos (0203, Gustavo 10/12/2026): uma tabela para todos os módulos; a aba é fixa no
 * M4 Contas e no M4 Acordo, e Correções mora dentro dela.
 *
 * 🔴 `m4_apontamentos` tem RLS sem policy: só o servidor lê, DEPOIS de conferir o papel. Quem
 * decide é `m4_apontamento_decidir`, que confere o papel de novo no corpo — esconder botão é
 * cortesia, não segurança.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Hoje quem vê e decide é a direção (admin ou diretor). «Quem decide pelo par» está pendente. */
async function ehDirecao(supabase: Qualquer, uid: string): Promise<boolean | null> {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
  if (error) return null;
  return (data ?? []).some((r: Qualquer) => r.role === "admin" || r.role === "diretor");
}

const hojeSP = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Aberto, ou «não corrigido» cujo «vale até» já passou (volta a valer). */
const estaAberto = (r: Qualquer, hoje: string) =>
  r.estado === "aberto" || (r.estado === "nao_corrigido" && r.vale_ate != null && r.vale_ate < hoje);

const modulo = z.enum(["contas", "acordo"]);

export const listarApontamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ modulo }).parse(i))
  .handler(async ({ data, context }): Promise<DadosApontamentos | null> => {
    const pode = await ehDirecao(context.supabase, context.userId);
    if (pode === null) return null;
    if (!pode) return { podeVer: false, abertos: [], historico: [] };

    const sb = await admin();
    const [ap, un, cor] = await Promise.all([
      sb.from("m4_apontamentos").select("*").contains("modulos", [data.modulo]).order("criado_em", { ascending: false }),
      sb.from("m4_unidades").select("id, nome, legal_unit_id"),
      sb.from("legal_correcoes")
        .select("id, alvo, extra_label, unit_id, antes, depois, aplicado_em, desfeito_em")
        .order("aplicado_em", { ascending: false }),
    ]);
    if (ap.error || un.error || cor.error) return null;

    const nomePorId = new Map<string, string>((un.data ?? []).map((u: Qualquer) => [u.id, u.nome]));
    const nomePorLegal = new Map<string, string>(
      (un.data ?? []).filter((u: Qualquer) => u.legal_unit_id).map((u: Qualquer) => [u.legal_unit_id, u.nome]),
    );
    const hoje = hojeSP();

    const paraApont = (r: Qualquer): Apontamento => ({
      id: r.id,
      unidade: nomePorId.get(r.unidade_id) ?? "Unidade",
      assunto: r.assunto,
      par: r.par,
      modulos: r.modulos,
      fontes: Array.isArray(r.fontes) ? r.fontes : [],
      podeCorrigir: r.correcao != null,
      reaberto: r.estado === "nao_corrigido",
      motivoAnterior: r.estado === "nao_corrigido" ? r.motivo : null,
      criadoEm: r.criado_em,
    });

    const abertos = (ap.data ?? []).filter((r: Qualquer) => estaAberto(r, hoje)).map(paraApont);

    const historico: ItemHistorico[] = [
      ...(ap.data ?? [])
        .filter((r: Qualquer) => !estaAberto(r, hoje))
        .map((r: Qualquer): ItemHistorico => ({
          id: r.id,
          quando: r.decidido_em ?? r.criado_em,
          unidade: nomePorId.get(r.unidade_id) ?? "Unidade",
          assunto: r.assunto,
          saida: r.estado === "corrigido" ? "Corrigido" : "Não corrigido",
          detalhe:
            r.estado === "corrigido"
              ? `${r.par}: o cadastro passou a dizer o que o contrato diz`
              : `${r.motivo ?? ""}${r.vale_ate ? ` · vale até ${r.vale_ate.split("-").reverse().join("/")}` : ""}`,
          origem: "apontamento",
        })),
      // Correções antigas (pedidas pelo Acordo e decididas no Contas, desde 08/2026) entram no mesmo histórico.
      ...(cor.data ?? []).map((c: Qualquer): ItemHistorico => ({
        id: c.id,
        quando: c.aplicado_em,
        unidade: nomePorLegal.get(c.unit_id) ?? c.unit_id,
        assunto: `${ROTULO_ALVO[c.alvo] ?? c.alvo}${c.extra_label ? ` · ${c.extra_label}` : ""}`,
        saida: c.desfeito_em ? "Corrigido e desfeito" : "Corrigido",
        detalhe: detalheCorrecao(c.alvo, c.antes, c.depois),
        origem: "correcao",
      })),
    ].sort((a, b) => (a.quando < b.quando ? 1 : -1));

    return { podeVer: true, abertos, historico };
  });

/** Número da aba: abertos (+ pedidos de correção pendentes, no Contas). `null` = não sei → não desenha. */
export const contarApontamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ modulo }).parse(i))
  .handler(async ({ data, context }): Promise<number | null> => {
    const pode = await ehDirecao(context.supabase, context.userId);
    if (!pode) return null;
    const sb = await admin();
    const ap = await sb.from("m4_apontamentos").select("estado, vale_ate").contains("modulos", [data.modulo]);
    if (ap.error) return null;
    const hoje = hojeSP();
    let n = (ap.data ?? []).filter((r: Qualquer) => estaAberto(r, hoje)).length;
    if (data.modulo === "acordo") {
      // Pedidos «Solicitar ao M4 Acordo» (0204) também esperam na aba do Acordo.
      const s = await sb.from("m4_solicitacoes_acordo").select("id", { count: "exact", head: true }).eq("estado", "aberta");
      if (s.error) return null;
      n += s.count ?? 0;
    }
    if (data.modulo === "contas") {
      const p = await context.supabase
        .from("legal_correcoes_pedidas")
        .select("id", { count: "exact", head: true })
        .eq("estado", "pendente");
      if (p.error) return null;
      n += p.count ?? 0;
    }
    return n;
  });

export const decidirApontamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        saida: z.enum(["corrigir", "nao_corrigir"]),
        motivo: z.string().trim().max(1000).nullable(),
        valeAte: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await (await admin()).rpc("m4_apontamento_decidir", {
      _uid: context.userId,
      _id: data.id,
      _saida: data.saida,
      _motivo: data.motivo,
      _vale_ate: data.valeAte,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export type { ModuloApont };
