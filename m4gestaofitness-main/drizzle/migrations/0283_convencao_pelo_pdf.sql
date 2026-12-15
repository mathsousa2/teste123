-- 0283 · Convenção coletiva na ficha da academia, pelo PDF (D-56, 14/12/2026).
-- Só ACRESCENTA: 5 colunas em m4_convencoes (todas podem ficar vazias), 2 gatilhos e 1 depósito privado de arquivos.
-- Nada é apagado nem alterado no que já existe (as tabelas da 0282 estão vazias).
--
-- O fluxo: alguém sobe o PDF da convenção na ficha da academia → o servidor lê o PDF com a IA e devolve uma
-- PROPOSTA → a pessoa corrige e salva (a convenção nasce «a conferir») → uma pessoa aperta «Conferida».
-- Conferir é ato de pessoa: o gatilho grava quem conferiu a partir da sessão (auth.uid()) e recusa sem sessão,
-- e qualquer mudança no que foi conferido (dados da convenção ou cláusulas) devolve a convenção para «a conferir».

alter table public.m4_convencoes
  add column if not exists arquivo_pdf   text check (arquivo_pdf is null or arquivo_pdf ~ '^[a-z0-9_]+/convencao-[0-9]+\.pdf$'),
  add column if not exists lida_pela_ia  jsonb,
  add column if not exists lida_em       timestamptz,
  add column if not exists conferida_por uuid references auth.users (id),
  add column if not exists conferida_em  timestamptz;

do $$ begin
  alter table public.m4_convencoes add constraint m4_convencoes_conferencia_inteira
    check ((conferida_por is null) = (conferida_em is null));
exception when duplicate_object then null; end $$;

comment on column public.m4_convencoes.arquivo_pdf  is 'Caminho do PDF no depósito privado convencoes-coletivas (cliente/convencao-<ms>.pdf).';
comment on column public.m4_convencoes.lida_pela_ia is 'O que a IA leu do PDF, como veio — para comparar com o que a pessoa salvou. Nunca é usado em conta.';
comment on column public.m4_convencoes.conferida_por is 'Quem conferiu com o PDF (pessoa, pela sessão). Vazio = a conferir.';

-- ───────────── conferência: só pessoa, e cai quando o conferido muda ─────────────
create or replace function public.m4_convencao_conferencia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'm4_convencoes' then
    if tg_op = 'INSERT' then
      -- toda convenção nasce «a conferir»
      new.conferida_por := null;
      new.conferida_em := null;
      return new;
    end if;
    if (new.nome, new.sindicato_laboral, new.sindicato_patronal, new.registro_mte, new.data_base_mes, new.vigente_desde, new.arquivo_pdf)
       is distinct from
       (old.nome, old.sindicato_laboral, old.sindicato_patronal, old.registro_mte, old.data_base_mes, old.vigente_desde, old.arquivo_pdf) then
      new.conferida_por := null;
      new.conferida_em := null;
    elsif new.conferida_em is not null and old.conferida_em is null then
      if auth.uid() is null then
        raise exception 'Conferir é ato de pessoa: precisa de uma sessão.' using errcode = '42501';
      end if;
      new.conferida_por := auth.uid();
      new.conferida_em := now();
    elsif new.conferida_em is not null and (new.conferida_em, new.conferida_por) is distinct from (old.conferida_em, old.conferida_por) then
      raise exception 'A conferência não se reescreve.' using errcode = '42501';
    end if;
    return new;
  end if;
  -- cláusula nova ou corrigida: a convenção volta a «a conferir»
  update public.m4_convencoes set conferida_por = null, conferida_em = null
   where id = new.convencao_id and conferida_em is not null;
  return new;
end $$;
revoke all on function public.m4_convencao_conferencia() from public, anon, authenticated;
grant execute on function public.m4_convencao_conferencia() to service_role;

drop trigger if exists m4_convencoes_conferencia on public.m4_convencoes;
create trigger m4_convencoes_conferencia before insert or update on public.m4_convencoes
  for each row execute function public.m4_convencao_conferencia();
drop trigger if exists m4_convencao_clausulas_conferencia on public.m4_convencao_clausulas;
create trigger m4_convencao_clausulas_conferencia after insert or update on public.m4_convencao_clausulas
  for each row execute function public.m4_convencao_conferencia();

-- ───────────── depósito do PDF (privado; só o servidor assina envio e leitura) ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('convencoes-coletivas', 'convencoes-coletivas', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;
-- sem policy em storage.objects para este depósito: só o servidor (service_role) assina envio e leitura.
