alter table public.legal_contratos drop constraint if exists legal_contratos_perfil_ck;
alter table public.legal_contratos add constraint legal_contratos_perfil_ck
  check (perfil in ('locacao','franquia','iptu'));