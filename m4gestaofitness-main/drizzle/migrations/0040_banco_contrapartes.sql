-- ════════════════════════════════════════════════════════════════════════
-- 0040 — quem está do outro lado de cada linha do extrato.
--
-- 🔴 O QUE ISTO DESTRAVA, medido em 09/09/2026 sobre 43 pagamentos, 3 unidades
--    e 12 meses: os repasses de Wellhub e TotalPass somam R$ 3.261.556,48 no
--    banco, e o DRE tem DOIS deles. **R$ 3.003.040,50 de receita que o banco
--    tem e o DRE não.**
--
--    A regra foi provada contra o único mês preenchido, maio/2026 de Rio das
--    Pedras, e bate ao centavo nas duas linhas:
--      DRE `gympass`   R$ 129.867,22  =  TED de 15/06/2026 do CNPJ 15664649000184
--      DRE `totalpass` R$ 128.648,76  =  PIX de 22/06/2026 do CNPJ 27059627000174
--
-- ⭐ POR QUE UMA TABELA E NÃO UMA LISTA EM CÓDIGO. O §2 do CLAUDE.md manda o
--    que varia por MÓDULO virar campo no `registry.ts`. Isto não varia por
--    módulo: é cadastro, cresce sozinho (medimos 66 CNPJs distintos só nos PIX
--    recebidos de um ano) e quem acrescenta é gente do financeiro, não quem
--    faz deploy. Cadastro é dado.
--
-- 🔴 E POR QUE PELO DOCUMENTO, NUNCA PELO NOME. Medido nesta sessão, duas vezes:
--      · o extrato TRUNCA o nome e tira acento — «APIA» contra «APIÁ»;
--      · «ACADEMIA GAVIOES» e «ACADEMIA GAVIOES FRANQUEA» começam igual e são
--        coisas diferentes: uma é empresa do grupo, a outra é a franqueadora,
--        que cobra royalties. Eu classifiquei a franqueadora como empresa do
--        grupo por causa do prefixo, e errei R$ 25.666,39 de despesa.
--    CNPJ é único e não trunca. Nome é pista; documento é chave.
--
-- ⚠️ O QUE ESTA TABELA NÃO RESOLVE: PIX **enviado** traz nome e não traz
--    documento — só PIX recebido, TED e boleto trazem. Então a chave por
--    documento alcança o dinheiro que ENTRA e parte do que sai. Para o resto,
--    continua valendo nome, com todas as fragilidades acima.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.banco_contrapartes (
  id          uuid primary key default gen_random_uuid(),

  -- Só dígitos: 11 = CPF, 14 = CNPJ. É como o extrato do Santander entrega.
  documento   text not null,
  -- Razão social como a Receita registra (brasilapi/CNPJ é público e sem chave).
  nome        text not null,
  -- Como as pessoas daqui chamam. É o que a tela mostra.
  apelido     text,

  -- O que esta contraparte É. Governa como a linha do extrato é lida.
  tipo        text not null,

  -- A linha do DRE que este dinheiro alimenta (`row_id` de `schema.ts`).
  -- ⚠️ NULL é legítimo e quer dizer «sabemos quem é, não sabemos onde lança» —
  --    que é diferente de não saber quem é (aí não há linha nenhuma aqui).
  row_id      text,

  -- 🔴 Quantos meses o dinheiro está ATRASADO em relação ao que ele paga.
  --    −1 nos agregadores: o repasse que chega em junho é a competência de maio.
  --    Medido, não suposto — é o que faz maio/2026 fechar ao centavo.
  competencia_offset_meses int not null default 0,

  notas       text,
  criada_em   timestamptz not null default now(),
  criada_por  uuid,

  constraint banco_contrapartes_documento_unico unique (documento),
  constraint banco_contrapartes_documento_digitos check (documento ~ '^[0-9]{11}$' or documento ~ '^[0-9]{14}$'),
  constraint banco_contrapartes_tipo_conhecido check (
    tipo in ('agregador','grupo','franqueadora','fornecedor','orgao','aluno','outro')),
  -- ⚠️ Offset positivo seria «o dinheiro chega ANTES do mês que paga», que
  --    existe (adiantamento) mas nunca foi medido aqui. Fica fora até aparecer.
  constraint banco_contrapartes_offset_medido check (competencia_offset_meses between -3 and 0)
);

create index if not exists banco_contrapartes_documento_idx
  on public.banco_contrapartes (documento);

-- ── §4.2: RLS nasce desligado ─────────────────────────────────────────────
alter table public.banco_contrapartes enable row level security;

drop policy if exists banco_contrapartes_admin_le on public.banco_contrapartes;
create policy banco_contrapartes_admin_le on public.banco_contrapartes
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists banco_contrapartes_admin_escreve on public.banco_contrapartes;
create policy banco_contrapartes_admin_escreve on public.banco_contrapartes
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role))
  with check (public.has_role(auth.uid(), 'admin'::app_role));

-- ⚠️ Aqui a escrita PELA TELA existe de propósito, ao contrário de `banco_saldos`:
--    nomear contraparte é ato de gente, e é para isso que a tabela serve.

-- ── §4.1: as duas metades ─────────────────────────────────────────────────
revoke all on public.banco_contrapartes from public, anon;
grant select, insert, update, delete on public.banco_contrapartes to authenticated;

-- ── a semente: só o que foi MEDIDO nesta sessão ───────────────────────────
--
-- ⚠️ Os dois agregadores foram nomeados pelo registro público da Receita
--    (brasilapi.com.br/api/cnpj/v1/{cnpj}) em 09/09/2026 — CNPJ é dado público,
--    a consulta não usa chave nenhuma e não guarda dado pessoal.
insert into public.banco_contrapartes (documento, nome, apelido, tipo, row_id, competencia_offset_meses, notas)
values
  ('15664649000184', 'GPBR PARTICIPACOES LTDA.', 'Wellhub', 'agregador', 'gympass', -1,
   'Chega por TED RECEBIDA, dia 13 a 17. Medido: 12 repasses, R$ 1.580.378,40 em 12 meses, só em Rio das Pedras.'),
  ('27059627000174', 'TOTAL PASS PARTICIPACOES LTDA', 'TotalPass', 'agregador', 'totalpass', -1,
   'Chega por PIX RECEBIDO, dia 19 a 24. Medido: 33 repasses nas tres unidades, R$ 1.681.178,08.'),
  ('44669367000178', 'ACADEMIA ARICANDUVA LTDA', 'Aricanduva', 'grupo', null, 0,
   'Empresa do grupo. ATENCAO: parte do dinheiro que sai para ela e parcela de financiamento, nao transferencia.'),
  ('46279600000131', 'INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO LTDA', 'Padaria Rosas de Ouro', 'grupo', null, 0,
   'Empresa do grupo, titular dos financiamentos FGI 2 Milhoes e FGI 600K.'),
  ('31652586000100', 'LEPADA', 'LEPADA', 'grupo', null, 0,
   'Empresa do grupo, industria ligada a padaria.'),
  ('10573521000191', 'MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA', 'Mercado Pago', 'fornecedor', null, 0, null),
  ('07567921000180', 'RODRIGO DEL RIO BARJA ENGENHARIA', 'Del Rio Engenharia', 'fornecedor', null, 0, null),
  ('63545468000181', 'DUTRA COMERCIO DE ARTIGOS PLASTICOS LTDA', 'Dutra Embalagens', 'fornecedor', null, 0, null),
  ('26509427000103', '26.509.427 VINICIUS DA SILVA', 'Vinicius da Silva', 'fornecedor', null, 0,
   'CNAE: organizacao de feiras e eventos.')
on conflict (documento) do nothing;

comment on table public.banco_contrapartes is
  'Quem esta do outro lado de cada linha do extrato, pela chave que nao trunca: o documento. '
  'Nome do extrato e pista; CNPJ e chave.';
