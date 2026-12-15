-- 0242 — A forma da planta liga à ESCADA ou ao ELEVADOR já cadastrados no prédio (Gustavo 11/12: «não estou falando de
-- cadastrar nova área dentro da planta… aqui [Áreas] eu tenho escada, aqui [Plantas] não»).
-- 1. Desfaz o 0241: o tipo de área «escada» sai do «Acrescentar área» (escada é do prédio, 0230, não área do andar).
--    Medido antes: nenhuma área usa o tipo escada. Não se apaga a linha (nada se apaga); ativo = false.
-- 2. m4_unidade_area_formas ganha escada_id (0230) e elevador_id (0228); a forma liga a UMA coisa só: área, escada ou elevador.
-- Reverter: drop das duas colunas (nenhum dado de antes depende delas) e ativo = true no tipo escada.
update public.m4_area_tipos set ativo = false where slug = 'escada';

alter table public.m4_unidade_area_formas
  add column escada_id uuid references public.m4_unidade_escadas(id),
  add column elevador_id uuid references public.m4_unidade_elevadores(id),
  add constraint m4_unidade_area_formas_liga_uma check (num_nonnulls(area_id, escada_id, elevador_id) <= 1);
comment on column public.m4_unidade_area_formas.escada_id is 'Forma da planta que é a escada do prédio (0230) neste andar/mezanino.';
comment on column public.m4_unidade_area_formas.elevador_id is 'Forma da planta que é o elevador/plataforma do prédio (0228) neste andar.';
