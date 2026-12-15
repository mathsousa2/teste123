// Plano vigente de amortização por unidade.
//
// Um plano ativo por unidade. Definir um novo NUNCA sobrescreve o anterior:
// o antigo é encerrado (`ativo = false`, `encerrado_em = now()`) e o novo é
// inserido. Leitura para quem tem papel no Finance e acesso à unidade;
// escrita só para manager/admin (garantido pela RLS da tabela).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { ESTRATEGIA_PADRAO, REINVESTIR_PADRAO } from "@/lib/finance/amortizacaoSim";

export type ModoPlano = "valor_fixo" | "teto_saida" | "escalonado";
export type EstrategiaPlano = "maior_desconto" | "mais_distante" | "maior_taxa" | "menor_saldo";

export interface PlanoVigente {
  id: string;
  unit_id: string;
  modo: ModoPlano;
  valor_mensal: number;
  teto_mensal: number;
  faixas: Json;
  aportes: Json;
  estrategia: EstrategiaPlano;
  reinvestir: boolean;
  /** o título resgatado volta ao orçamento — escolha independente da parcela */
  reinvestir_capitalizacao: boolean;
  created_at: string;
  definido_por: string | null;
  definido_por_nome: string | null;
}

const planoInput = z.object({
  unitId: z.string().min(1),
  modo: z.enum(["valor_fixo", "teto_saida", "escalonado"]),
  valorMensal: z.number().finite().min(0).default(0),
  tetoMensal: z.number().finite().min(0).default(0),
  faixas: z.array(z.unknown()).default([]),
  aportes: z.array(z.unknown()).default([]),
  // Sem critério explícito vale o padrão do negócio: quitar mais rápido.
  estrategia: z
    .enum(["maior_desconto", "mais_distante", "maior_taxa", "menor_saldo"])
    .default(ESTRATEGIA_PADRAO),
  reinvestir: z.boolean().default(REINVESTIR_PADRAO),
  reinvestirCapitalizacao: z.boolean().default(REINVESTIR_PADRAO),
});

export const getPlanoVigente = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<PlanoVigente | null> => {
    if (!data.unitId) return null;
    const { data: row, error } = await context.supabase
      .from("financiamento_planos")
      .select("*")
      .eq("unit_id", data.unitId)
      .eq("ativo", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;

    let nome: string | null = null;
    if (row.definido_por) {
      const { data: p } = await context.supabase
        .from("profiles")
        .select("display_name")
        .eq("id", row.definido_por)
        .maybeSingle();
      nome = p?.display_name ?? null;
    }
    return {
      id: row.id,
      unit_id: row.unit_id,
      modo: row.modo as ModoPlano,
      valor_mensal: Number(row.valor_mensal) || 0,
      teto_mensal: Number(row.teto_mensal) || 0,
      faixas: row.faixas,
      aportes: row.aportes,
      estrategia: row.estrategia as EstrategiaPlano,
      reinvestir: !!row.reinvestir,
      // Plano antigo (sem a coluna preenchida) vale para os dois, como antes.
      reinvestir_capitalizacao: row.reinvestir_capitalizacao ?? !!row.reinvestir,
      created_at: row.created_at,
      definido_por: row.definido_por,
      definido_por_nome: nome,
    };
  });

export const definirPlanoVigente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => planoInput.parse(i))
  .handler(async ({ data, context }) => {
    // Encerra o plano ativo anterior (fica guardado no histórico).
    const { error: eUp } = await context.supabase
      .from("financiamento_planos")
      .update({ ativo: false, encerrado_em: new Date().toISOString() })
      .eq("unit_id", data.unitId)
      .eq("ativo", true);
    if (eUp) throw new Error(eUp.message);

    const { error } = await context.supabase.from("financiamento_planos").insert({
      unit_id: data.unitId,
      modo: data.modo,
      valor_mensal: data.valorMensal,
      teto_mensal: data.tetoMensal,
      faixas: data.faixas as Json,
      aportes: data.aportes as Json,
      estrategia: data.estrategia,
      reinvestir: data.reinvestir,
      reinvestir_capitalizacao: data.reinvestirCapitalizacao,
      ativo: true,
      definido_por: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
