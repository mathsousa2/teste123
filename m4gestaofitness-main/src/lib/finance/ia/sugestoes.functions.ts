// Sugestões contextuais do Orion para a interface (tela vazia do painel e do
// chat). Nenhum número é exposto aqui — só perguntas que têm resposta.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({
  unitId: z.string().nullable(),
  unitNome: z.string().nullable().optional(),
  year: z.number().int(),
});

export interface SugestoesOrion {
  sugestoes: string[];
  mensagem: string | null;
}

export const sugestoesOrion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => input.parse(i))
  .handler(async ({ data, context }): Promise<SugestoesOrion> => {
    const { montarSugestoes, papelDoUsuario } = await import("./sugestoes.server");
    const papel = await papelDoUsuario(context.supabase, context.userId);
    return montarSugestoes(context.supabase, {
      userId: context.userId,
      unitId: data.unitId,
      unitNome: data.unitNome ?? null,
      year: data.year,
      papel,
    });
  });
