-- 0301 · Na própria M4 (cliente «m4»), desativa os cargos de estacionamento que ela não usa (Gustavo 14/12: «pode
-- desativar na M4»): Manobrista, Auxiliar de manobrista e Auxiliar de estacionamento. Só desliga («em uso» = não);
-- nada é apagado e os outros clientes não mudam. Reverter: ativo = true.
update public.m4_cargos_trabalho set ativo = false
 where empresa_id = 'm4' and acesso in ('manobrista', 'auxiliar_manobrista', 'auxiliar_estacionamento') and ativo;
