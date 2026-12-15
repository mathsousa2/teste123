alter table public.legal_documentos
  add column if not exists principal boolean not null default false;

-- O que hoje é papel 'contrato' é o principal da cadeia.
update public.legal_documentos set principal = true where papel = 'contrato';

drop index if exists public.legal_documentos_principal_uq;

create unique index legal_documentos_principal_uq
  on public.legal_documentos (contrato_id) where principal;