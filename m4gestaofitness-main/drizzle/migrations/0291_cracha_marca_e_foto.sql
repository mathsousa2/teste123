-- 0291 · Crachá digital (D-70 a D-75): a ficha da marca guarda o que o crachá precisa,
-- e a foto passa a morar na ficha da PESSOA (vale para quem não tem login — D-73).
-- Só acrescenta colunas; nada é apagado. Reversível: as colunas podem ser removidas.

alter table public.m4_marca_fichas
  add column if not exists logo_escuro text,
  add column if not exists fonte text,
  add column if not exists estilo_unidade text not null default 'tarja';

alter table public.m4_marca_fichas
  drop constraint if exists m4_marca_fichas_estilo_unidade_check;
alter table public.m4_marca_fichas
  add constraint m4_marca_fichas_estilo_unidade_check
  check (estilo_unidade in ('setas', 'tarja', 'rotulo'));

comment on column public.m4_marca_fichas.logo_escuro is 'Logo para fundo escuro (crachá, telas escuras). Caminho público ou do Storage.';
comment on column public.m4_marca_fichas.fonte is 'Fonte da marca para textos da marca (ex.: nome da unidade no crachá).';
comment on column public.m4_marca_fichas.estilo_unidade is 'Como o nome da unidade aparece no crachá: setas (»»), tarja (vermelha inclinada) ou rotulo («UNIDADE» + nome). D-74.';

alter table public.m4_pessoas
  add column if not exists foto_path text;
comment on column public.m4_pessoas.foto_path is 'Foto da pessoa (uma só: crachá, Meu perfil, listas). D-73.';

-- Gaviões: logo HD gerado do arquivo oficial de 25.426 px (D-75), fonte Teko (manual v2), tarja (D-74).
update public.m4_marca_fichas
   set logo_escuro = coalesce(logo_escuro, '/academias/gavioes-logo-escuro-hd.png'),
       fonte       = coalesce(fonte, 'Teko'),
       estilo_unidade = 'tarja'
 where id = 'gavioes';
