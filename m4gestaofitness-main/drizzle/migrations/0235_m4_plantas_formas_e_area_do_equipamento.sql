-- 0235 — Plantas do imóvel (Gustavo 11/12: «dentro dessa planta 2D tenha um seletor de área que eu possa ir formando
-- formatos geométricos/retangulares/quadrados/ligando pontos da planta 2D e ligando a área que eu selecionei da
-- planta a uma área já criada do imóvel»; «construa junto» com o inventário).
-- Cada FORMA é um polígono num lugar do imóvel (andar ou mezanino), no quadro do mapa do Zelo (decímetros, y para
-- baixo), ligado (ou ainda não) a uma área. Nada se apaga (ativo = false).
-- E a área de cada equipamento: care_machines.area_id (nulo = «sem área»), preenchida à mão ou pela planta.
create table public.m4_unidade_area_formas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  andar_id uuid not null references public.m4_unidade_andares(id),
  mezanino_id uuid references public.m4_unidade_mezaninos(id),
  area_id uuid references public.m4_unidade_areas(id),
  pontos jsonb not null check (jsonb_typeof(pontos) = 'array' and jsonb_array_length(pontos) between 3 and 200),
  ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index m4_unidade_area_formas_lugar on public.m4_unidade_area_formas (unidade_id, andar_id) where ativo;

alter table public.m4_unidade_area_formas enable row level security;
create policy m4_unidade_area_formas_ler on public.m4_unidade_area_formas for select using (has_role(auth.uid(), 'admin'::app_role));

alter table public.care_machines add column area_id uuid references public.m4_unidade_areas(id);
create index care_machines_area on public.care_machines (area_id) where area_id is not null;
