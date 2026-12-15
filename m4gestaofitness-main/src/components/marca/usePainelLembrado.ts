import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listarMeusPaineis } from "@/lib/m4/paineis.functions";
import { painelAtual, ultimoPainel, type Painel } from "@/lib/m4/paineis";

/**
 * A unidade escolhida no hub (Gustavo, 15/12/2026: «agora escolhemos a unidade pelo hub»). Os módulos que
 * chegam sem a unidade no endereço (menu, link antigo, endereço digitado) usam esta, em vez de mostrar uma tela
 * de escolher unidade. Mesma consulta e chave do hub: uma leitura só, em cache.
 * `undefined` = ainda lendo (não decide nada); `null` = não há painel (segue como antes).
 */
export function usePainelLembrado(): Painel | null | undefined {
  const ler = useServerFn(listarMeusPaineis);
  const { data, isError } = useQuery({ queryKey: ["m4", "meus-paineis"], queryFn: () => ler(), staleTime: 60_000, retry: false });
  if (isError) return null;
  if (!data) return undefined;
  return painelAtual(data.paineis, null, ultimoPainel());
}
