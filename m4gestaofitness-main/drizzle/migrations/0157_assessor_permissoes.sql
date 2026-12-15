-- 0157 · As permissões de cada pessoa no Matheus IV (04/12/2026).
--
-- Uma linha por pessoa e ação que ela MUDOU do padrão: «permitir» (faz sem
-- «sim»), «perguntar» (o «sim» de sempre) ou «nunca» (a ação some). Sem linha,
-- vale o padrão do código (`src/lib/assessor/permissoes.ts`), que sempre
-- pergunta. O código também confere quais modos cada ação aceita: «permitir»
-- só existe para marcar compromisso, e só dispensa o «sim» sem convidado.
--
-- Reversível: tabela nova, ninguém depende dela além do assessor; sem linhas,
-- o comportamento é exatamente o de antes.

create table if not exists public.assessor_permissoes (
  telefone       text not null
                   references public.assessor_numeros (telefone) on update cascade,
  chave          text not null,
  modo           text not null,
  atualizado_em  timestamptz not null default now(),
  -- Quem mudou: o e-mail de quem estava no painel, ou o telefone se foi pelo WhatsApp.
  atualizado_por text,
  primary key (telefone, chave)
);

alter table public.assessor_permissoes
  add constraint assessor_permissoes_chave_check
  check (chave in ('agenda_criar','agenda_remarcar','agenda_cancelar','recado','reuniao_externa','conciliar'));

alter table public.assessor_permissoes
  add constraint assessor_permissoes_modo_check
  check (modo in ('permitir','perguntar','nunca'));

alter table public.assessor_permissoes enable row level security;
revoke all on table public.assessor_permissoes from public, anon, authenticated;
grant select, insert, update, delete on table public.assessor_permissoes to service_role;

-- O painel (M4 → Conta → Matheus IV) é de quem administra, como as preferências.
create policy "assessor_permissoes admin" on public.assessor_permissoes
  for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select, insert, update, delete on table public.assessor_permissoes to authenticated;
