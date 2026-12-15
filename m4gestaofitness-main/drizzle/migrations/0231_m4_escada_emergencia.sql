-- 0231 — Escada de emergência (Gustavo 11/12: «seria importante também em escada marcar se é escada de emergência»).
-- Marca simples na escada; as que já existem ficam «não» (false). Reversível: coluna nova.
alter table public.m4_unidade_escadas add column emergencia boolean not null default false;
