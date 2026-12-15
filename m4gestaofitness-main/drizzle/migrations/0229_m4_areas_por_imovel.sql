-- 0229 — Áreas por IMÓVEL (Gustavo 11/12: «podíamos adicionar áreas no imóvel né? … aqui abriria os imóveis para
-- adicionar áreas»; «de acordo com a categoria não precisa ter as mesmas áreas … no caso do estacionamento as áreas
-- que ele pode ter são diferentes»).
-- 1. m4_unidade_andares.imovel_id e m4_unidade_elevadores.imovel_id: o andar e o elevador são de um imóvel da unidade.
--    Os andares que já existem (4 ativos, em Aricanduva, Rio das Pedras e Taipas — medido antes) vão para o imóvel
--    PRINCIPAL da unidade (mesmo_endereco_da_unidade, ativo; as três têm um). Elevadores: nenhum ainda.
--    O índice «um andar por nível» passa a ser por imóvel (dois imóveis podem ter cada um o seu Térreo).
-- 2. m4_area_tipos.usos: as categorias de imóvel (m4_unidade_imoveis.uso) onde o tipo entra. Academia e Outro:
--    todos. Estacionamento: estacionamento, estacionamento externo, área externa, banheiros único misto e PNE,
--    depósito, DML. Depósito: depósito, DML, armários, banheiros único misto e PNE, copa para funcionários,
--    administração, área externa, estacionamentos. (Proposta minha, para ele corrigir: é DADO, muda por update.)
-- Nada se apaga. Reversível: colunas novas; o índice antigo é recriado se preciso (os dados não mudam de nível).

alter table public.m4_unidade_andares add column imovel_id uuid references public.m4_unidade_imoveis(id);
alter table public.m4_unidade_elevadores add column imovel_id uuid references public.m4_unidade_imoveis(id);

update public.m4_unidade_andares a
   set imovel_id = i.id
  from public.m4_unidade_imoveis i
 where i.unidade_id = a.unidade_id and i.mesmo_endereco_da_unidade and i.situacao = 'ativo' and a.imovel_id is null;

drop index public.m4_unidade_andares_um_por_nivel;
create unique index m4_unidade_andares_um_por_nivel on public.m4_unidade_andares
  (unidade_id, coalesce(imovel_id, '00000000-0000-0000-0000-000000000000'::uuid), nivel) where ativo;

alter table public.m4_area_tipos add column usos text[] not null default '{academia,outro}';
comment on column public.m4_area_tipos.usos is 'Categorias de imóvel (m4_unidade_imoveis.uso) onde o tipo de área entra.';
update public.m4_area_tipos set usos = usos || '{estacionamento}'::text[]
 where slug in ('estacionamento', 'estacionamento_externo', 'area_externa', 'banheiro_misto', 'banheiro_pne', 'deposito', 'dml');
update public.m4_area_tipos set usos = usos || '{deposito}'::text[]
 where slug in ('deposito', 'dml', 'armarios', 'banheiro_misto', 'banheiro_pne', 'copa_funcionarios', 'administracao', 'area_externa', 'estacionamento', 'estacionamento_externo');
