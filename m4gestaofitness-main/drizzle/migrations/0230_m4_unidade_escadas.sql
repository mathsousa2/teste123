-- 0230 — Escadas do imóvel (Gustavo 11/12: «temos área de escada?» … «pode ligar o térreo no mezanino como pode ligar
-- o térreo no subsolo apenas e pode ter 2 [deixar nome da escada como opcional]»).
-- A escada não é área de um andar: liga DOIS lugares do imóvel, e cada ponta é um andar OU um mezanino.
-- Guarda sempre o andar da ponta (para mezanino, o andar dele) e, se a ponta é um mezanino, o mezanino.
-- Numerada por unidade («Escada 1»), nome opcional («Central»). Nada se apaga (ativo = false).
create table public.m4_unidade_escadas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  imovel_id uuid references public.m4_unidade_imoveis(id),
  numero smallint not null check (numero > 0),
  nome text check (nome is null or length(nome) between 1 and 40),
  de_andar_id uuid not null references public.m4_unidade_andares(id),
  de_mezanino_id uuid references public.m4_unidade_mezaninos(id),
  ate_andar_id uuid not null references public.m4_unidade_andares(id),
  ate_mezanino_id uuid references public.m4_unidade_mezaninos(id),
  ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint m4_unidade_escadas_pontas_diferentes
    check (not (de_andar_id = ate_andar_id and de_mezanino_id is not distinct from ate_mezanino_id))
);
create unique index m4_unidade_escadas_numero on public.m4_unidade_escadas (unidade_id, numero);
create index m4_unidade_escadas_unidade on public.m4_unidade_escadas (unidade_id) where ativo;

alter table public.m4_unidade_escadas enable row level security;
create policy m4_unidade_escadas_ler on public.m4_unidade_escadas for select using (has_role(auth.uid(), 'admin'::app_role));
