-- 0094 — «Trabalhe conosco»: candidaturas do site (11/11/2026).
-- Pedido do Gustavo: o currículo cai no e-mail (contato@) E fica guardado no
-- banco, para o M4 Human usar quando existir. Duas portas: uma academia
-- (unidades de public.units — só as abertas estão nesse cadastro) ou a equipe
-- M4 (atende todas as unidades ou mais de uma).
--
-- Quem escreve: SÓ o servidor (service_role), pela server fn
-- `enviarCandidatura` — que valida, limita por e-mail e grava. O navegador
-- (anon/authenticated) não lê nem escreve nada aqui: RLS ligado e SEM policy,
-- e as concessões que o ALTER DEFAULT PRIVILEGES dá às duas são revogadas
-- (banco.md §4.1 e §4.2).
--
-- LGPD: a pessoa consente em 12 meses de guarda (`expira_em`). ⚠️ NÃO há
-- exclusão automática nesta migration: apagar dado é decisão do Gustavo
-- (CLAUDE.md §9) — o expurgo fica para uma migration própria, quando ele
-- decidir como (rotina agendada ou tela no M4 Human).

create table if not exists public.m4_candidaturas (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  -- 'academia' = vaga de uma unidade específica; 'm4' = equipe M4
  porta text not null check (porta in ('academia', 'm4')),
  -- ids de public.units (vazio quando porta = 'm4'); validados na server fn
  unidades text[] not null default '{}',
  areas text[] not null default '{}',
  area_outros text,
  nome text not null check (char_length(nome) between 2 and 160),
  email text not null check (char_length(email) between 5 and 254),
  whatsapp text,
  linkedin text,
  mensagem text check (mensagem is null or char_length(mensagem) <= 2000),
  -- caminho no balde privado `candidaturas`
  curriculo_path text not null,
  curriculo_nome text not null,
  curriculo_bytes integer not null check (curriculo_bytes > 0 and curriculo_bytes <= 5242880),
  consentimento_em timestamptz not null,
  expira_em timestamptz not null default (now() + interval '12 months'),
  -- o que aconteceu com os dois e-mails (aviso ao contato@ e confirmação)
  aviso_status text,
  confirmacao_status text,
  constraint m4_candidaturas_unidades_conforme_porta check (
    (porta = 'academia' and cardinality(unidades) >= 1)
    or (porta = 'm4' and cardinality(unidades) = 0)
  )
);

create index if not exists m4_candidaturas_criado_em_idx on public.m4_candidaturas (criado_em desc);
create index if not exists m4_candidaturas_email_idx on public.m4_candidaturas (lower(email), criado_em desc);

alter table public.m4_candidaturas enable row level security;
revoke all on table public.m4_candidaturas from public, anon, authenticated;
grant all on table public.m4_candidaturas to service_role;

-- Balde PRIVADO para os PDFs. Sem policy em storage.objects para ele: só o
-- service_role (servidor) sobe e lê. Limite 5 MB, só PDF.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('candidaturas', 'candidaturas', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
