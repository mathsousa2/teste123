import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RetratoDoMesResposta } from "./retratoDoMes.server";

export type { LinhaDoExtrato, RetratoDoMesResposta } from "./retratoDoMes.server";

/**
 * O MÊS INTEIRO, LIDO E CONTADO — a leitura que as duas telas consomem.
 *
 * ⭐ O corpo mora em `retratoDoMes.server.ts` (`lerRetratoDoMes`, leva 4 de 15/09/2026): o
 * fechamento do mês grava o snapshot do caixa com a MESMA cadeia, sem passar por server fn. Aqui
 * fica só a casca — validação e o `supabase` do contexto.
 */
export const getRetratoDoMes = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      ano: z.number().int(),
      mes: z.number().int().min(0).max(11),
    }).parse(i),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }): Promise<RetratoDoMesResposta> => {
    const { lerRetratoDoMes } = await import("./retratoDoMes.server");
    return lerRetratoDoMes(context.supabase, data.unitId, data.ano, data.mes);
  });
