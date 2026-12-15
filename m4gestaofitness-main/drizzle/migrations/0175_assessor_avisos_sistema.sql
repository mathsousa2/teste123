-- «Master» (07/12): dono que não recebe os avisos do sistema (estado dos modelos na Meta e afins).
alter table public.assessor_numeros add column if not exists avisos_sistema boolean not null default true;
