-- ════════════════════════════════════════════════════════════════════════
-- 0069 — Théo: a agenda de contatos de fora de CADA pessoa, e a conciliação
-- com o cadastro do M4.
--
-- Decisão (08/10/2026, Gustavo): todo cartão de contato que a pessoa manda ao
-- Théo fica guardado; quando um contato de fora é também alguém do M4 (mesmo
-- telefone ou e-mail), o Théo pergunta e, com «sim», junta os dois — vale o
-- cadastro do M4. E: «tudo que estamos fazendo também tem que ser replicável
-- para outras pessoas que tiverem acesso ao Théo» — por isso a chave por
-- pessoa e a unicidade por DONO do contato.
--
-- O que muda, tudo ACRESCENTANDO (banco.md §4.3):
--   1) `assessor_externos`:
--      · `email` — do cartão (só o e-mail; foto, endereço e aniversário não);
--      · `esquecido_em` — «esquece o contato do X»: sai das buscas, não se apaga;
--      · `vinculado_a` / `vinculado_em` — juntado a um cadastro do M4:
--        'perfil:<uuid>' (profiles) ou 'numero:<telefone>' (lista do Théo);
--      · `nao_e` — os cadastros do M4 que o dono disse que NÃO são esta pessoa
--        (não se pergunta de novo);
--      · único por (criado_por, telefone): cada pessoa tem a sua agenda.
--   2) `assessor_numeros.pode_externos` — a chave do painel: contatos e
--      reuniões com quem é de fora (o dono sempre pode).
--   3) o CHECK de `assessor_avisos` aceita 'conciliacao' (a pergunta da rotina).
--
-- ⚠️ A unicidade ANTIGA (`assessor_externos_telefone_key`, só telefone) fica
-- até o merge: o código no ar grava com `onConflict: telefone`. Sai na 0071,
-- DEPOIS do merge (banco.md §4.3 — a lição da 0062).
-- Reversível: as colunas e a constraint nova saem com `drop`; o CHECK volta à
-- lista da 0067.
-- ════════════════════════════════════════════════════════════════════════

-- 1) A agenda de contatos de fora de cada pessoa
alter table public.assessor_externos
  add column if not exists email        text check (email is null or (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  add column if not exists esquecido_em timestamptz,
  add column if not exists vinculado_a  text check (vinculado_a is null or vinculado_a ~ '^(perfil:[0-9a-f-]{36}|numero:[0-9]{10,15})$'),
  add column if not exists vinculado_em timestamptz,
  add column if not exists nao_e        text[] not null default '{}';

alter table public.assessor_externos
  add constraint assessor_externos_dono_telefone_key unique (criado_por, telefone);

-- 2) A chave por pessoa
alter table public.assessor_numeros
  add column if not exists pode_externos boolean not null default false;

-- 3) O tipo de aviso novo
alter table public.assessor_avisos drop constraint if exists assessor_avisos_tipo_check;
alter table public.assessor_avisos
  add constraint assessor_avisos_tipo_check
  check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana', 'tarefa', 'recado', 'notas', 'convite', 'externo', 'conciliacao'));
