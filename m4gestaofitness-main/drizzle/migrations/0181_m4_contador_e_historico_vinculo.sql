-- 0181 — M4: entra o cargo Contador; vínculo passa a guardar HISTÓRICO. 09/12/2026.
-- Pedido do Gustavo (09/12): «Advogado e contador também serão contratados pela M4 (hoje são
-- contratados pelas academias, mas vamos migrar para a M4)».
--   · Contador: abaixo do Diretor financeiro, módulo Contas. Advogado segue abaixo do Diretor, Acordo.
--   · Migrar de contratante é MUDANÇA COM DATA: «era da academia até X, é da M4 desde X». A 0178 tinha
--     um vínculo por pessoa (user_id como chave) e a troca apagaria o anterior. Agora cada vínculo é
--     uma linha com desde/até, e só pode haver UM em aberto (até nulo) por pessoa.
-- Medido antes: m4_vinculos vazia (0 linhas), então trocar a chave não mexe em dado.
-- Reversível: drop index m4_vinculos_um_aberto; alter table m4_vinculos drop constraint m4_vinculos_pkey,
--   drop column id, add primary key (user_id); delete from m4_cargos where key = 'contador'.
set search_path = public, extensions;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem)
values ('contador', 'Contador', 'empresa', false, 'diretor_financeiro', array['finance'], 105);

alter table public.m4_vinculos drop constraint m4_vinculos_pkey;
alter table public.m4_vinculos add column id uuid not null default gen_random_uuid() primary key;
create unique index m4_vinculos_um_aberto on public.m4_vinculos (user_id) where ate is null;
create index m4_vinculos_user on public.m4_vinculos (user_id);
