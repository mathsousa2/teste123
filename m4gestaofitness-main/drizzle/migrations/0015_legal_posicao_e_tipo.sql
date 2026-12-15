alter table public.legal_contratos
  add column if not exists posicao   text,
  add column if not exists tipo      text,
  add column if not exists descricao text;

alter table public.legal_contratos add constraint legal_contratos_posicao_ck
  check (posicao is null or posicao in ('primario','secundario','extra'));

alter table public.legal_contratos add constraint legal_contratos_tipo_ck
  check (tipo is null or tipo in ('academia','estacionamento','outro'));

-- «outro» sem descrição é uma linha que ninguém consegue ler depois
alter table public.legal_contratos add constraint legal_contratos_descricao_ck
  check (tipo is distinct from 'outro' or length(btrim(coalesce(descricao,''))) >= 3);

create unique index if not exists legal_contratos_posicao_uq
  on public.legal_contratos (unit_id, perfil, posicao)
  where posicao in ('primario','secundario') and status <> 'arquivado';

-- Regra do plano de 31/08: «a locação primária sempre será para a academia
-- caso o imóvel não seja próprio». MEDIDO: o prédio da academia da Rio das
-- Pedras É alugado. Logo o primário é a academia.
update public.legal_contratos set posicao = 'primario',   tipo = 'academia'
 where id = '72e1ec95-e9b4-4526-bdf6-11f694ee8b66';

update public.legal_contratos set posicao = 'secundario', tipo = 'estacionamento'
 where id = 'b7fe52fd-6aee-4278-a794-fd4aeadeb98b';