-- 0192 · Dois caminhos de cadastro (Gustavo, 09/12/2026):
--  «cadastro direto no equipe manda convite para o funcionario pelo wpp e email se tiver preenchido
--   -> cadastro pelo m4 configuracóes > abre a ficha / manda pra o rh finalizar o cadastro e convidar»
-- · status novo 'aguardando_rh': ficha aberta em Configurações, sem convite (sem token) até o RH concluir no M4 Equipe;
-- · origem do cadastro; quem mandou ao RH;
-- · registro do envio pelo WhatsApp (status/erro/quando), como já se guarda o do e-mail.
-- Aditiva. O índice «um aberto por CPF» passa a contar também a ficha que espera o RH (troca de índice, nenhum dado sai).

alter table public.m4_cadastros drop constraint m4_cadastros_status_check;
alter table public.m4_cadastros add constraint m4_cadastros_status_check
  check (status = any (array['aguardando_rh', 'convite_enviado', 'ativo', 'cancelado']));

alter table public.m4_cadastros add column if not exists origem text not null default 'equipe'
  check (origem in ('equipe', 'configuracoes'));
alter table public.m4_cadastros add column if not exists enviado_rh_por uuid;
alter table public.m4_cadastros add column if not exists enviado_rh_em timestamptz;
alter table public.m4_cadastros add column if not exists whatsapp_status text check (whatsapp_status in ('enviado', 'falhou'));
alter table public.m4_cadastros add column if not exists whatsapp_erro text;
alter table public.m4_cadastros add column if not exists whatsapp_em timestamptz;

create unique index if not exists m4_cadastros_um_aberto_por_cpf_v2 on public.m4_cadastros (cpf)
  where status in ('convite_enviado', 'aguardando_rh');
drop index if exists public.m4_cadastros_um_aberto_por_cpf;
