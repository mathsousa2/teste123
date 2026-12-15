import { useQuery } from "@tanstack/react-query";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";

/**
 * Perfil da pessoa logada. Lê a entrada única ["sessao"] — que o beforeLoad
 * do `_authenticated` já buscou — em vez de disparar requisição própria.
 * Fora do `_authenticated` (Care, hub, /conta), a queryFn da entrada faz a
 * busca normalmente. A forma de retorno (data/isLoading/refetch com o
 * MyProfile em `data`) é a mesma de sempre.
 */
export function useMyProfile() {
  return useQuery({
    ...sessaoQueryOptions(),
    select: (s) => s.profile,
  });
}
