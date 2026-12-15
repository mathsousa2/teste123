import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CaixaDoMesResposta } from "./caixa.server";

export type { CaixaDoMesResposta } from "./caixa.server";

/**
 * O QUE A ABA «CAIXA» PRECISA ALÉM DO EXTRATO — numa leitura só.
 *
 * ⭐ O corpo mora em `caixa.server.ts` (`lerCaixaDoMes`, leva 4 de 15/09/2026): o fechamento do
 * mês grava o snapshot do caixa com a MESMA leitura, sem passar por server fn. Aqui fica só a
 * casca — validação e o `supabase` do contexto. O porquê de cada consulta está lá.
 */
const alvo = z.object({
  unitId: z.string().min(1),
  ano: z.number().int().min(2020).max(2100),
  /** 0 a 11 — o mês do JavaScript, o mesmo de `getRetratoDoMes` e do `usePeriod`. */
  mes: z.number().int().min(0).max(11),
});

export const getCaixaDoMes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => alvo.parse(i))
  .handler(async ({ data, context }): Promise<CaixaDoMesResposta> => {
    const { lerCaixaDoMes } = await import("./caixa.server");
    return lerCaixaDoMes(context.supabase, data.unitId, data.ano, data.mes);
  });
