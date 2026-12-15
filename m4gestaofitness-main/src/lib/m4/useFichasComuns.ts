import { useQuery } from "@tanstack/react-query";
import { FICHAS_VAZIAS, type FichasComuns } from "@/lib/m4/fichasComuns";
import { lerFichasComuns } from "@/lib/m4/fichasComuns.functions";

/** Bancos e sistemas do cadastro único, com cache de 10 min (mudam raramente). */
export function useFichasComuns(): FichasComuns {
  const q = useQuery({ queryKey: ["m4", "fichas-comuns"], queryFn: () => lerFichasComuns(), staleTime: 10 * 60_000 });
  return q.data ?? FICHAS_VAZIAS;
}
