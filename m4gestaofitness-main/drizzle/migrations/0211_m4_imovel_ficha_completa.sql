-- 0211 — Ficha do imóvel (Gustavo 10/12, mockups aprovados; «pode começar a construir»).
-- 1. CATEGORIA + COMPLEMENTO: a categoria (`uso`) é o principal; `complemento_nome` (opcional) só distingue dois
--    da mesma categoria. `nome` passa a ser DERIVADO pelo servidor («Academia», «Estacionamento · Fundos») e segue
--    sendo o rótulo no Contas; o índice único (unidade_id, lower(nome)) já impede dois iguais. Sem categoria padrão.
-- 2. ENDEREÇO PRINCIPAL: `mesmo_endereco_da_unidade` = este é o imóvel PRINCIPAL; o endereço dele continua morando
--    em m4_unidades (que site, apontamentos 0203 e Estudo de ponto já leem) e é editado pela ficha do imóvel.
--    No máximo um principal ativo por unidade.
-- 3. CAMPOS NOVOS: regime, status, matrícula + cartório, áreas (terreno/construída/útil), vagas e `origens`
--    (de onde veio cada campo: digitado / lido / conferido, para o preenchimento pelo Acordo). `area_m2` (todas
--    nulas, medido 10/12) vira `area_construida_m2`.
-- Dado: os 5 imóveis existentes tinham nome = categoria em maiúsculas → nome vira «Academia»/«Estacionamento»
-- e o rótulo das locações/IPTUs ligados no Contas acompanha (só texto; nada usa o rótulo como chave — medido).
-- Reversível: colunas novas nulas; nomes antigos eram a categoria em maiúsculas.

alter table public.m4_unidade_imoveis
  add column complemento_nome text check (complemento_nome is null or char_length(btrim(complemento_nome)) between 1 and 60),
  add column regime text check (regime is null or regime in ('aluguel','bts','proprio','comodato','sublocacao')),
  add column status text check (status is null or status in ('em_estudo','negociacao','obra','operando','encerrado')),
  add column matricula text check (matricula is null or char_length(btrim(matricula)) between 1 and 120),
  add column cartorio text check (cartorio is null or char_length(btrim(cartorio)) between 1 and 120),
  add column area_terreno_m2 numeric check (area_terreno_m2 is null or area_terreno_m2 > 0),
  add column area_util_m2 numeric check (area_util_m2 is null or area_util_m2 > 0),
  add column vagas integer check (vagas is null or vagas >= 0),
  add column origens jsonb not null default '{}'::jsonb;

alter table public.m4_unidade_imoveis rename column area_m2 to area_construida_m2;
alter table public.m4_unidade_imoveis alter column uso drop default;

comment on column public.m4_unidade_imoveis.mesmo_endereco_da_unidade is 'true = imóvel PRINCIPAL da unidade: o endereço dele é o de m4_unidades (editado pela ficha do imóvel). No máximo um ativo por unidade.';
comment on column public.m4_unidade_imoveis.nome is 'Derivado: categoria + « · » + complemento_nome. Rótulo no Contas.';
comment on column public.m4_unidade_imoveis.origens is 'Por campo: {"campo": {"fonte": "digitado"|"lido"|"conferido", "contrato_id": uuid, "documento": text}}. Campo sem entrada = digitado ou vazio.';

create unique index m4_unidade_imoveis_um_principal on public.m4_unidade_imoveis (unidade_id)
  where mesmo_endereco_da_unidade and situacao = 'ativo';

update public.m4_unidade_imoveis
   set nome = case uso when 'academia' then 'Academia' when 'estacionamento' then 'Estacionamento'
                       when 'deposito' then 'Depósito' else 'Outro' end
 where upper(btrim(nome)) = upper(case uso when 'academia' then 'Academia' when 'estacionamento' then 'Estacionamento'
                                           when 'deposito' then 'Depósito' else 'Outro' end);

update public.extras e
   set label = i.nome,
       meta = case when e.kind = 'iptu' then coalesce(e.meta, '{}'::jsonb) || jsonb_build_object('identificacao', i.nome) else e.meta end
  from public.m4_unidade_imoveis i
 where e.imovel_id = i.id and e.label is distinct from i.nome;
