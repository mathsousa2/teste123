import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile, type MyProfile } from "@/lib/finance/users.functions";

/**
 * Cache de identidade é cache de permissão: no pior caso, SESSAO_STALE_MS
 * de acesso depois de um papel revogado. Valor em um único lugar, nomeado —
 * mudar só aqui. Não aumentar sem decisão explícita.
 */
export const SESSAO_STALE_MS = 30_000;

export interface Sessao {
  user: User;
  profile: MyProfile;
}

/**
 * UMA entrada de cache para "quem é esta pessoa" (auth + perfil do Finance).
 * O beforeLoad do `_authenticated` semeia; `useMyProfile` e os beforeLoad de
 * rotas públicas leem. A validação continua indo ao servidor a cada busca
 * (`auth.getUser`, nunca `getSession`) — o que muda é ser uma vez por
 * navegação, não quatro.
 */
export const sessaoQueryOptions = () =>
  queryOptions({
    queryKey: ["sessao"],
    staleTime: SESSAO_STALE_MS,
    queryFn: async (): Promise<Sessao> => {
      const [u, profile] = await Promise.all([supabase.auth.getUser(), getMyProfile()]);
      if (u.error || !u.data.user) throw new Error("sem sessao");
      return { user: u.data.user, profile };
    },
  });

/**
 * Identidade mudou (logout, senha criada/trocada, onboarding concluído,
 * perfil editado, telefone verificado): invalida a entrada única e as
 * chaves antigas do mesmo dado, para nenhum consumidor ficar preso.
 */
export function invalidarIdentidade(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: ["sessao"] });
  void qc.invalidateQueries({ queryKey: ["myProfile"] });
  void qc.invalidateQueries({ queryKey: ["my-profile"] });
}
