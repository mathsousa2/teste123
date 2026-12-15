import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SESSAO_STALE_MS } from "@/lib/shared/sessaoQuery";

/**
 * "Eu tenho crachá no Legal?" — leitura do PRÓPRIO papel em `legal_user_roles`.
 *
 * Não precisa de função de banco: a policy `legal_user_roles_ler_o_proprio`
 * (SELECT com `user_id = auth.uid()`) já permite a qualquer um ler o próprio
 * crachá. A defesa do dado continua sendo a RLS; esta pergunta existe para a
 * TELA explicar a ausência de acesso, não para proteger nada.
 *
 * ⚠️ O `.eq("user_id", userId)` é obrigatório, não é otimização: quem é
 * direção enxerga TODAS as linhas pela policy `legal_user_roles_direcao`.
 * Sem o filtro, "eu tenho crachá?" daria true para qualquer crachá que a
 * direção enxergasse.
 *
 * Cache curto pelo mesmo motivo do `sessaoQueryOptions`: cache de identidade
 * é cache de permissão — no pior caso, SESSAO_STALE_MS de acesso depois de
 * um papel revogado. Valor importado, não reescrito aqui.
 */
export const crachaLegalQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["cracha-legal", userId],
    staleTime: SESSAO_STALE_MS,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from("legal_user_roles")
        .select("role, unit_id")
        .eq("user_id", userId);
      if (error) {
        // ⭐ Falha de rede NÃO é ausência de crachá. Deixe a pessoa passar:
        // quem decide é a RLS — ela vê listas vazias, que é o comportamento
        // de hoje. Uma oscilação de rede não pode trancar ninguém fora.
        return true;
      }
      return (data ?? []).length > 0;
    },
  });
