-- ---------------------------------------------------------------------------
-- 1. A devolução.
--
--    Repare no que NÃO está aqui: não há `contrato_id`. A unidade e o contrato
--    saem do documento, pela legal_unidade_do_documento que já existe. Guardar
--    o contrato aqui criaria um jeito de a linha discordar de si mesma — um
--    documento apontando para um contrato e a devolução para outro — e nenhum
--    `check` do Postgres consegue comparar duas tabelas.
--
--    Também não há coluna de "status": uma devolução está aberta enquanto
--    `resolvido_em` for nulo. Um estado a menos para mentir.
-- ---------------------------------------------------------------------------
create table public.legal_devolucoes (
  id            uuid primary key default gen_random_uuid(),
  documento_id  uuid not null references public.legal_documentos(id) on delete cascade,
  motivo        text not null,
  devolvido_em  timestamptz not null default now(),
  devolvido_por uuid not null references auth.users(id),
  resolvido_em  timestamptz,
  resolvido_por uuid references auth.users(id),
  -- Motivo é obrigatório de verdade: espaço em branco não conta, e dez
  -- caracteres é o mínimo para caber "ilegível" com alguma explicação. Sem
  -- isto, "devolver" vira um clique e a conversa acontece no WhatsApp.
  constraint legal_devolucoes_motivo_ck
    check (char_length(btrim(motivo)) between 10 and 1000),
  -- Resolvido é as duas colunas ou nenhuma. Meia resolução não existe.
  constraint legal_devolucoes_resolvido_ck
    check ((resolvido_em is null) = (resolvido_por is null))
);

-- Uma devolução ABERTA por documento. Índice parcial: fechadas não contam, então
-- o mesmo documento pode ser devolvido muitas vezes ao longo da vida, e o
-- histórico inteiro fica — é ele que responde "quais unidades mais erram".
create unique index legal_devolucoes_uma_aberta
  on public.legal_devolucoes (documento_id)
  where resolvido_em is null;

alter table public.legal_devolucoes enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Quem lê: quem já enxerga a unidade do documento.
-- ---------------------------------------------------------------------------
create policy legal_devolucoes_ler on public.legal_devolucoes
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(),
         public.legal_unidade_do_documento(documento_id)));

-- ---------------------------------------------------------------------------
-- 3. Quem devolve: quem confere. Devolver é o contrário de conferir, então é a
--    mesma gente — admin, diretor e gerente geral. O gerente que subiu não
--    devolve para si mesmo.
--
--    O `with check` trava três coisas de uma vez: a permissão, que ninguém
--    devolve em nome de outro (`devolvido_por = auth.uid()`), e que a linha
--    nasce ABERTA — não dá para inserir uma devolução já resolvida.
-- ---------------------------------------------------------------------------
create policy legal_devolucoes_devolver on public.legal_devolucoes
  for insert to authenticated
  with check (
        public.legal_pode_conferir(auth.uid(),
          public.legal_unidade_do_documento(documento_id))
    and devolvido_por = auth.uid()
    and resolvido_em is null
    and resolvido_por is null
  );

-- ---------------------------------------------------------------------------
-- 4. NÃO existe policy de update nem de delete nesta tabela, e a falta das duas
--    é a regra:
--
--    · sem update, porque policy é por LINHA e não por coluna — quem pudesse
--      resolver a devolução poderia junto reescrever o `motivo` que recebeu.
--      Quem resolve é a função abaixo, que só toca as duas colunas de resolução.
--    · sem delete, porque devolução é registro do que aconteceu. Some junto com
--      o documento, por cascata, e só assim.
-- ---------------------------------------------------------------------------
create or replace function public.legal_devolucao_resolver(_documento_id uuid)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare _n integer;
begin
  if not public.legal_pode_escrever(auth.uid(),
        public.legal_unidade_do_documento(_documento_id)) then
    raise exception 'sem permissao para resolver devolucao neste documento';
  end if;
  update public.legal_devolucoes
     set resolvido_em  = now(),
         resolvido_por = auth.uid()
   where documento_id = _documento_id
     and resolvido_em is null;
  get diagnostics _n = row_count;
  return _n;
end $$;