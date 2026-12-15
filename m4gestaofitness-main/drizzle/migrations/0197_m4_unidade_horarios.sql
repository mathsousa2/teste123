-- 0197 — Horário de funcionamento vira DADO (Gustavo 10/12: «horario de funcionamento da unidade assim como
-- a unidade e seus dados tem que virar dado para o banco porque através do horario de funcionamento
-- montaremos a escala dos funcionários em Equipe»).
-- Antes: m4_unidades.horario, texto livre (0193). Fica como está — não se apaga; a tela deixa de editá-lo.
-- Agora: versões datadas (um horário vale a partir de uma data; mudar = versão nova, a antiga fica para as
-- escalas passadas) e, em cada versão, faixas por dia da semana (0 = domingo … 6 = sábado). Dia sem faixa =
-- fechado. 24 horas = 00:00 a 24:00. Mais de uma faixa no mesmo dia é permitido (ex.: fecha no almoço).
-- Carga inicial: os textos de 0193 traduzidos — Aricanduva e Rio das Pedras 24 h todos os dias; Taipas
-- seg–sex 06:00–22:00, sáb e dom 09:00–15:00. «desde» das versões iniciais = null (data não informada).

create table public.m4_unidade_horario_versoes (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  desde date,
  criado_em timestamptz not null default now(),
  criado_por uuid
);
comment on table public.m4_unidade_horario_versoes is 'Horário de funcionamento da unidade, por versão. Vale a mais recente com desde <= hoje (null = desde sempre).';

create table public.m4_unidade_horarios (
  versao_id uuid not null references public.m4_unidade_horario_versoes(id),
  dia smallint not null check (dia between 0 and 6),
  abre time not null,
  fecha time not null,
  check (fecha > abre),
  primary key (versao_id, dia, abre)
);
comment on table public.m4_unidade_horarios is 'Faixa de funcionamento num dia da semana (0 = domingo). Dia sem faixa = fechado. 24 h = 00:00–24:00.';

alter table public.m4_unidade_horario_versoes enable row level security;
alter table public.m4_unidade_horarios enable row level security;
create policy m4_unidade_horario_versoes_ler on public.m4_unidade_horario_versoes for select using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_unidade_horarios_ler on public.m4_unidade_horarios for select using (has_role(auth.uid(), 'admin'::app_role));

with v as (
  insert into public.m4_unidade_horario_versoes (unidade_id, desde)
  select id, null from public.m4_unidades where legal_unit_id in ('ari', 'rdp', 'tai')
  returning id, unidade_id
)
insert into public.m4_unidade_horarios (versao_id, dia, abre, fecha)
select v.id, d.dia, f.abre, f.fecha
from v
join public.m4_unidades u on u.id = v.unidade_id
cross join generate_series(0, 6) as d(dia)
cross join lateral (
  select case
           when u.legal_unit_id in ('ari', 'rdp') then time '00:00'
           when d.dia between 1 and 5 then time '06:00'
           else time '09:00'
         end as abre,
         case
           when u.legal_unit_id in ('ari', 'rdp') then time '24:00'
           when d.dia between 1 and 5 then time '22:00'
           else time '15:00'
         end as fecha
) f;
