// Grava o gasto de cada chamada à IA em `assessor_uso_ia` (0167).
// Melhor esforço: sem a tabela, ou com o banco fora, só fica no log.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { linhaDeUso, type UsoDaChamada } from "./uso";

export async function registrarUsoIa(
  telefone: string | null,
  rodada: number,
  modelo: string,
  usage: UsoDaChamada | null | undefined,
): Promise<void> {
  const l = linhaDeUso(modelo, usage);
  try {
    const { error } = await (supabaseAdmin as any).from("assessor_uso_ia").insert({
      telefone,
      modelo: l.modelo,
      rodada,
      entrada: l.entrada,
      cache_escrita: l.cacheEscrita,
      cache_leitura: l.cacheLeitura,
      saida: l.saida,
      custo_usd: l.custoUsd,
    });
    if (error) console.error("[assessor] uso da IA não gravado", error.message);
  } catch (e) {
    console.error("[assessor] uso da IA não gravado", String(e));
  }
}
