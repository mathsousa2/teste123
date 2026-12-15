-- 0170 · Gastos pessoais do Matheus IV (06/12/2026).
--
-- A pessoa conta o que gastou («gastei 20 em sorvete», «uber 32,50») e o
-- Matheus IV anota; no dia 1 entrega o relatório do mês anterior (planilha +
-- gráfico) pelo WhatsApp e no app.
--
--   1) assessor_despesas: um gasto por linha, do telefone de quem falou.
--      «Apagar o último gasto» NÃO apaga a linha: vira estado 'apagada'
--      (regra do repositório: não se apaga dado do banco).
--      Compra PARCELADA (06/12, decisão padrão revisável): N linhas, uma por
--      mês, ligadas por parcela_grupo (uuid) + parcela_num/parcela_total; a 1ª
--      no mês da compra, as outras no mesmo dia dos meses seguintes (31 → último
--      dia); a sobra de centavo vai na 1ª, a soma bate o total. Os três campos
--      vêm juntos ou nenhum (à vista). Total do mês = só a parcela do mês.
--      Categoria «Assinaturas» (streaming, academia, IAs) e `marca`: o app/
--      estabelecimento reconhecido («uber», «ifood», «spotify»), minúsculo e sem
--      acento, para o logo na lista (nenhum logo no banco).
--   2) o CHECK de assessor_avisos aceita 'gastos_mes' — a chave do aviso é o
--      mês ("AAAA-MM"), e o reivindicar de sempre garante que sai uma vez só.
--   3) o balde PRIVADO assessor-relatorios: <telefone>/<AAAA-MM>/gastos-<mes>.xlsx|png.
--      Sem policy em storage.objects: só o service_role sobe e assina o link.
--
-- Cada pessoa vê SÓ os próprios gastos: RLS ligado, nenhuma policy de leitura
-- (nem a do admin, que as outras tabelas do assessor têm) — só o servidor lê,
-- sempre filtrando pelo telefone de quem está falando.
--
-- Reversível: tabela e balde novos (drop/delete se for desfazer); o CHECK
-- volta à lista anterior tirando 'gastos_mes'.
-- Renumerada 0166 → 0170 ao juntar os ramos (06/12): vem depois da 0168 (iPhone)
-- e da 0169 (Google). É a única que recria o CHECK de assessor_avisos.tipo.

create table if not exists public.assessor_despesas (
  id             uuid primary key default gen_random_uuid(),
  telefone       text not null,
  valor_centavos integer not null check (valor_centavos > 0 and valor_centavos <= 100000000),
  descricao      text not null check (btrim(descricao) <> '' and char_length(descricao) <= 200),
  categoria      text not null check (categoria in ('Alimentação', 'Transporte', 'Casa', 'Saúde', 'Lazer', 'Compras', 'Educação', 'Assinaturas', 'Outros')),
  data           date not null,
  forma          text check (forma is null or char_length(forma) <= 40),
  frase          text check (frase is null or char_length(frase) <= 500),
  estado         text not null default 'ativa' check (estado in ('ativa', 'apagada')),
  criada_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  apagada_em     timestamptz,
  marca          text check (marca is null or (char_length(marca) <= 60 and marca ~ '^[a-z0-9]+$')),
  parcela_grupo  uuid,
  parcela_num    smallint,
  parcela_total  smallint,
  constraint assessor_despesas_parcela_check check (
    (parcela_grupo is null and parcela_num is null and parcela_total is null)
    or (parcela_grupo is not null and parcela_num is not null and parcela_total is not null
        and parcela_total between 2 and 48 and parcela_num between 1 and parcela_total)
  )
);
create index if not exists assessor_despesas_por_grupo on public.assessor_despesas (telefone, parcela_grupo) where parcela_grupo is not null;
create index if not exists assessor_despesas_por_mes
  on public.assessor_despesas (telefone, data) where estado = 'ativa';

alter table public.assessor_despesas enable row level security;
revoke all on table public.assessor_despesas from public, anon, authenticated;
grant select, insert, update on table public.assessor_despesas to service_role;

alter table public.assessor_avisos drop constraint if exists assessor_avisos_tipo_check;
alter table public.assessor_avisos
  add constraint assessor_avisos_tipo_check
  check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana', 'tarefa', 'recado', 'notas', 'convite', 'externo', 'conciliacao', 'gastos_mes'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assessor-relatorios', 'assessor-relatorios', false, 5242880,
        array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/png'])
on conflict (id) do nothing;
