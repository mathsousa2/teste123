-- `perfil` vira PASTA na tela no prompt 54. Texto livre numa coluna é dado feio;
-- texto livre virando pasta é categoria fantasma na tela de alguém.
alter table public.legal_contratos
  add constraint legal_contratos_perfil_ck
  check (perfil in ('locacao','franquia'));