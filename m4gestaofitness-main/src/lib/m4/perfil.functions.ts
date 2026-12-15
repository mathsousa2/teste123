import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Salvar o PRÓPRIO nome, e só o nome.
 *
 * 🔴 Existe por causa de uma regressão minha, de 08/09. Ao tirar o «Sr./Sra.»
 * da `/conta` — que é campo do M4 Finance e não do M4 — mantive a gravação
 * passando por `update_my_profile(_display_name, _gender)`, que EXIGE o gênero.
 * Quem não tem gênero gravado passou a não conseguir salvar o nome de jeito
 * nenhum, e a tela mandava pedir a um administrador.
 *
 * ⚠️ Eu tratei isso como caso raro («conta anterior ao onboarding») e escrevi
 * uma frase explicando. Estava errado: quem entra por CONVITE DO CARE nunca
 * passa pelo onboarding do Finance — medido, `care/invite.functions.ts` não
 * define `gender` em lugar nenhum. Não é caso raro, é uma população inteira. E
 * antes da minha mudança essas pessoas se viravam sozinhas: escolhiam Sr./Sra.
 * e salvavam. Eu tirei a saída delas.
 *
 * ⭐ Escreve direto em `profiles`, com a sessão de quem chamou, e isso não é
 * atalho: `setMinhaPreferenciaEmail` (finance/email.functions.ts:237) já faz
 * exatamente isso e funciona — logo existe policy que deixa a pessoa escrever
 * na própria linha. Nenhuma capacidade nova: quem já podia mudar o próprio nome
 * pelo RPC continua podendo, agora sem carregar um campo de outro módulo.
 *
 * ⚠️ `.eq("id", context.userId)` e nada mais: o id vem da SESSÃO, nunca da
 * entrada. Quem chama não escolhe de quem é o nome que vai mudar.
 */
export const updateMyDisplayName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ displayName: z.string().trim().min(1).max(80) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ display_name: data.displayName } as never)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
