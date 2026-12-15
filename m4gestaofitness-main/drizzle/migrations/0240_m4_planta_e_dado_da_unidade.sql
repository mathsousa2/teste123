-- 0240 — A planta é dado da UNIDADE (Gustavo 11/12/2026: «a planta tem que vir do banco da unidade, não do zelo,
-- o banco da unidade que fornece informação»). Uma linha por andar ou mezanino da unidade; o Zelo passa a LER
-- daqui (e a gravar aqui as zonas e a rotação que ele edita). care_floorplans NÃO é apagada: fica como estava,
-- e deixa de ser lida. Volta: apontar a leitura de novo para care_floorplans (nada nela mudou).

-- 1) Aricanduva: o mapa tinha um andar «mezanino» que o cadastro de Áreas não tinha (Gustavo: «Criar o Mezanino 1»).
insert into public.m4_unidade_mezaninos (unidade_id, andar_id, numero)
select a.unidade_id, a.id, 1
from public.m4_unidade_andares a
join public.m4_unidades u on u.id = a.unidade_id
where u.nome = 'Aricanduva' and a.nivel = 0 and a.ativo
  and not exists (select 1 from public.m4_unidade_mezaninos m where m.andar_id = a.id and m.ativo);

-- 2) A planta da unidade
create table public.m4_unidade_plantas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  andar_id uuid not null references public.m4_unidade_andares(id),
  mezanino_id uuid references public.m4_unidade_mezaninos(id),
  largura numeric not null check (largura > 0),
  altura numeric not null check (altura > 0),
  escala numeric,
  paredes text,
  escadas text,
  desenho jsonb,
  zonas jsonb not null default '[]'::jsonb check (jsonb_typeof(zonas) = 'array'),
  rotacao_padrao smallint not null default 0 check (rotacao_padrao in (0, 90, 180, 270)),
  formato text,
  origem text not null default 'desenho',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
create unique index m4_unidade_plantas_lugar on public.m4_unidade_plantas (andar_id, coalesce(mezanino_id, '00000000-0000-0000-0000-000000000000'::uuid)) where ativo;
create index m4_unidade_plantas_unidade on public.m4_unidade_plantas (unidade_id);
alter table public.m4_unidade_plantas enable row level security;
create policy m4_unidade_plantas_le on public.m4_unidade_plantas for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role));

-- 3) Cópia do que o Zelo tinha (care_floorplans.data.floors), andar a andar, para o imóvel da academia no endereço
--    da unidade. terreo = nível 0; subsolo = -1; pisoN = N; mezanino = Mezanino 1 do térreo.
with fl as (
  select u.id as unidade_id, f.data->>'format' as formato, k as chave, f.data->'floors'->k as v
  from public.care_floorplans f
  join public.m4_unidades u on u.care_unit_id = f.unit_id
  cross join lateral jsonb_object_keys(f.data->'floors') k
), alvo as (
  select fl.*,
    case when chave = 'subsolo' then -1
         when chave ~ '^piso[0-9]+$' then substring(chave from 5)::int
         else 0 end as nivel
  from fl
)
insert into public.m4_unidade_plantas (unidade_id, andar_id, mezanino_id, largura, altura, escala, paredes, escadas, desenho, zonas, rotacao_padrao, formato, origem)
select a.unidade_id, an.id,
  case when a.chave = 'mezanino' then (select m.id from public.m4_unidade_mezaninos m where m.andar_id = an.id and m.ativo order by m.numero limit 1) end,
  (a.v->>'W')::numeric, (a.v->>'H')::numeric, nullif(a.v->>'scale','')::numeric,
  a.v->>'walls', a.v->>'stairs', a.v->'desenho', coalesce(a.v->'zones', '[]'::jsonb),
  coalesce(nullif(a.v->>'default_rotation','')::smallint, 0), a.formato, 'zelo (care_floorplans, 11/12/2026)'
from alvo a
join public.m4_unidade_andares an on an.unidade_id = a.unidade_id and an.nivel = a.nivel and an.ativo
join public.m4_unidade_imoveis i on i.id = an.imovel_id and i.mesmo_endereco_da_unidade and i.uso = 'academia'
where (a.v->>'W')::numeric > 0 and (a.v->>'H')::numeric > 0;
