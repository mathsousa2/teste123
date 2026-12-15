-- 0281 · T2 · Tabelas da folha com vigência (D-50). Só cria e carrega; nada existente é alterado.
-- Todo número oficial é DADO: cada linha diz desde quando vale (vigente_desde), até quando (vigente_ate, opcional),
-- o ato legal (fonte_ato) e o link lido (fonte_url). Ninguém digita número: entram por migração, com a fonte.
-- «Conferida» é ato de PESSOA (o Gustavo ou o contador): só o botão da tela grava conferido_por/conferido_em, pela
-- função m4_conferir_tabela_oficial, que o servidor chama DEPOIS de conferir que quem apertou administra a plataforma.
-- Se os dados de uma linha mudarem, a conferência cai (gatilho): número novo precisa de conferência nova.
-- Plataforma: comum a todos os clientes; leitura para conta aprovada; escrita só pelo servidor.
--
-- Fontes lidas em 14/12/2026 (ver observacao de cada linha):
--  · IRRF: Lei 11.482/2007, art. 1º, XI e XII (Planalto) — texto literal.
--  · Redução 2026: Lei 15.270/2025, que inclui o art. 3º-A na Lei 9.250/1995 (Planalto) — texto literal.
--  · Dependente e desconto simplificado: Lei 9.250/1995, art. 4º, III, «i», e § 2º (Planalto) — texto literal.
--  · Salário mínimo: Decretos 12.342/2024 e 12.797/2025 (Planalto) — texto literal.
--  · FGTS: Lei 8.036/1990, art. 15 · Vale-transporte: Decreto 10.854/2021, art. 114 (Planalto) — texto literal.
--  · INSS e salário-família: notícias oficiais do Ministério da Previdência (gov.br) que reproduzem a tabela das
--    Portarias Interministeriais MPS/MF nº 6/2025 e nº 13/2026. O texto do DOU (in.gov.br) não abriu em 14/12:
--    a conferência deve olhar o DOU (link na observacao).

create table if not exists public.m4_tabelas_oficiais (
  id             uuid        primary key default gen_random_uuid(),
  tabela         text        not null check (tabela in (
                   'inss_empregado', 'irrf_mensal', 'irrf_reducao_mensal', 'irrf_dependente',
                   'irrf_desconto_simplificado', 'salario_minimo', 'salario_familia', 'fgts', 'vale_transporte')),
  vigente_desde  date        not null,
  vigente_ate    date,
  dados          jsonb       not null check (jsonb_typeof(dados) = 'object'),
  fonte_ato      text        not null check (length(btrim(fonte_ato)) > 0),
  fonte_url      text        not null check (fonte_url ~ '^https://'),
  observacao     text,
  conferido_por  uuid        references auth.users (id),
  conferido_em   timestamptz,
  criado_em      timestamptz not null default now(),
  unique (tabela, vigente_desde),
  check (vigente_ate is null or vigente_ate >= vigente_desde),
  check ((conferido_por is null) = (conferido_em is null))
);
comment on table public.m4_tabelas_oficiais is 'Tabelas oficiais da folha (INSS, IRRF, salário mínimo, salário-família, FGTS, vale-transporte) com vigência e fonte. Plataforma. Conferência = ato de pessoa.';

-- Duas vigências da mesma tabela não podem se sobrepor (gatilho, para não precisar de extensão nova).
create or replace function public.m4_tabelas_oficiais_sem_sobrepor()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.m4_tabelas_oficiais t
              where t.tabela = new.tabela and t.id <> new.id
                and t.vigente_desde <> new.vigente_desde  -- a mesma vigência repetida fica com o unique (on conflict)
                and daterange(t.vigente_desde, coalesce(t.vigente_ate, 'infinity'::date), '[]')
                 && daterange(new.vigente_desde, coalesce(new.vigente_ate, 'infinity'::date), '[]')) then
    raise exception 'a tabela % já tem uma vigência que cobre esse período', new.tabela;
  end if;
  return new;
end $$;
revoke execute on function public.m4_tabelas_oficiais_sem_sobrepor() from public, anon, authenticated;
drop trigger if exists m4_tabelas_oficiais_sem_sobrepor on public.m4_tabelas_oficiais;
create trigger m4_tabelas_oficiais_sem_sobrepor before insert or update on public.m4_tabelas_oficiais
  for each row execute function public.m4_tabelas_oficiais_sem_sobrepor();

-- Número mudou → a conferência cai.
create or replace function public.m4_tabelas_oficiais_conferencia_cai()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.dados, new.vigente_desde, new.vigente_ate, new.fonte_ato, new.fonte_url)
     is distinct from (old.dados, old.vigente_desde, old.vigente_ate, old.fonte_ato, old.fonte_url) then
    new.conferido_por := null;
    new.conferido_em := null;
  end if;
  return new;
end $$;
revoke execute on function public.m4_tabelas_oficiais_conferencia_cai() from public, anon, authenticated;
drop trigger if exists m4_tabelas_oficiais_conferencia_cai on public.m4_tabelas_oficiais;
create trigger m4_tabelas_oficiais_conferencia_cai before update on public.m4_tabelas_oficiais
  for each row execute function public.m4_tabelas_oficiais_conferencia_cai();

-- O botão «Marcar como conferida». O servidor só chama depois de conferir que _quem administra a plataforma.
create or replace function public.m4_conferir_tabela_oficial(_id uuid, _quem uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare _em timestamptz := now();
begin
  if _quem is null or not public.has_role(_quem, 'admin'::public.app_role) then
    raise exception 'só quem administra a plataforma confere tabela oficial';
  end if;
  update public.m4_tabelas_oficiais set conferido_por = _quem, conferido_em = _em where id = _id;
  if not found then raise exception 'tabela não encontrada'; end if;
  return _em;
end $$;
revoke execute on function public.m4_conferir_tabela_oficial(uuid, uuid) from public, anon, authenticated;
grant execute on function public.m4_conferir_tabela_oficial(uuid, uuid) to service_role;

alter table public.m4_tabelas_oficiais enable row level security;
revoke all on public.m4_tabelas_oficiais from public, anon, authenticated;
grant select on public.m4_tabelas_oficiais to authenticated;
grant all on public.m4_tabelas_oficiais to service_role;
drop policy if exists m4_tabelas_oficiais_ler on public.m4_tabelas_oficiais;
create policy m4_tabelas_oficiais_ler on public.m4_tabelas_oficiais for select to authenticated
  using (public.is_approved(auth.uid()));

-- ───────────────────────── Os dados (2025 e 2026), cada um com a fonte ─────────────────────────
insert into public.m4_tabelas_oficiais (tabela, vigente_desde, vigente_ate, dados, fonte_ato, fonte_url, observacao) values
-- Salário mínimo
('salario_minimo', '2025-01-01', '2025-12-31',
 '{"mensal": 1518.00, "diario": 50.60, "horario": 6.90}',
 'Decreto nº 12.342, de 30 de dezembro de 2024, art. 1º',
 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/decreto/d12342.htm',
 'Texto literal lido em 14/12/2026.'),
('salario_minimo', '2026-01-01', null,
 '{"mensal": 1621.00, "diario": 54.04, "horario": 7.37}',
 'Decreto nº 12.797, de 23 de dezembro de 2025, art. 1º',
 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm',
 'Texto literal lido em 14/12/2026.'),
-- INSS do empregado, doméstico e avulso (faixas progressivas; a última faixa termina no teto)
('inss_empregado', '2025-01-01', '2025-12-31',
 '{"faixas": [{"ate": 1518.00, "aliquota": 7.5}, {"ate": 2793.88, "aliquota": 9}, {"ate": 4190.83, "aliquota": 12}, {"ate": 8157.41, "aliquota": 14}], "teto": 8157.41}',
 'Portaria Interministerial MPS/MF nº 6, de 10 de janeiro de 2025',
 'https://www.gov.br/previdencia/pt-br/noticias/2025/janeiro/beneficios-com-valor-acima-do-salario-minimo-sao-reajustados-em-4-77',
 'Tabela lida na notícia oficial do Ministério da Previdência (gov.br), que a reproduz. Conferir no DOU: https://www.in.gov.br/en/web/dou/-/portaria-interministerial-mps/mf-n-6-de-10-de-janeiro-de-2025-606526848'),
('inss_empregado', '2026-01-01', null,
 '{"faixas": [{"ate": 1621.00, "aliquota": 7.5}, {"ate": 2902.84, "aliquota": 9}, {"ate": 4354.27, "aliquota": 12}, {"ate": 8475.55, "aliquota": 14}], "teto": 8475.55}',
 'Portaria Interministerial MPS/MF nº 13, de 9 de janeiro de 2026',
 'https://www.gov.br/previdencia/pt-br/noticias/2026/janeiro/beneficios-com-valor-acima-do-salario-minimo-sao-reajustados-em-3-9',
 'Tabela lida na notícia oficial do Ministério da Previdência (gov.br), que a reproduz. Conferir no DOU: https://www.in.gov.br/en/web/dou/-/portaria-interministerial-mps/mf-n-13-de-9-de-janeiro-de-2026-680382603'),
-- Salário-família
('salario_familia', '2025-01-01', '2025-12-31',
 '{"cota": 65.00, "limite_remuneracao": 1906.04}',
 'Portaria Interministerial MPS/MF nº 6, de 10 de janeiro de 2025',
 'https://www.gov.br/previdencia/pt-br/noticias/2025/janeiro/beneficios-com-valor-acima-do-salario-minimo-sao-reajustados-em-4-77',
 'Lido na notícia oficial do Ministério da Previdência. Conferir no DOU (link na linha do INSS 2025).'),
('salario_familia', '2026-01-01', null,
 '{"cota": 67.54, "limite_remuneracao": 1980.38}',
 'Portaria Interministerial MPS/MF nº 13, de 9 de janeiro de 2026',
 'https://www.gov.br/previdencia/pt-br/noticias/2026/janeiro/beneficios-com-valor-acima-do-salario-minimo-sao-reajustados-em-3-9',
 'Lido na notícia oficial do Ministério da Previdência. Conferir no DOU (link na linha do INSS 2026).'),
-- IRRF: tabela progressiva mensal («ate» nulo = acima da faixa anterior)
('irrf_mensal', '2024-02-01', '2025-04-30',
 '{"faixas": [{"ate": 2259.20, "aliquota": 0, "deduzir": 0}, {"ate": 2826.65, "aliquota": 7.5, "deduzir": 169.44}, {"ate": 3751.05, "aliquota": 15, "deduzir": 381.44}, {"ate": 4664.68, "aliquota": 22.5, "deduzir": 662.77}, {"ate": null, "aliquota": 27.5, "deduzir": 896.00}]}',
 'Lei nº 11.482/2007, art. 1º, XI (redação da Lei nº 15.191/2025)',
 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/lei/l11482.htm',
 'Texto literal lido em 14/12/2026: «a partir do mês de fevereiro do ano-calendário de 2024 até o mês de abril do ano-calendário de 2025».'),
('irrf_mensal', '2025-05-01', null,
 '{"faixas": [{"ate": 2428.80, "aliquota": 0, "deduzir": 0}, {"ate": 2826.65, "aliquota": 7.5, "deduzir": 182.16}, {"ate": 3751.05, "aliquota": 15, "deduzir": 394.16}, {"ate": 4664.68, "aliquota": 22.5, "deduzir": 675.49}, {"ate": null, "aliquota": 27.5, "deduzir": 908.73}]}',
 'Lei nº 11.482/2007, art. 1º, XII (redação da Lei nº 15.191/2025)',
 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/lei/l11482.htm',
 'Texto literal lido em 14/12/2026: «a partir do mês de maio do ano-calendário de 2025», sem data de fim. Em 2026 continua valendo; a Lei 15.270 não muda a tabela, cria a redução (linha irrf_reducao_mensal).'),
('irrf_reducao_mensal', '2026-01-01', null,
 '{"isento_ate": 5000.00, "reducao_maxima": 312.89, "faixa_ate": 7350.00, "constante": 978.62, "fator": 0.133145}',
 'Lei nº 15.270, de 26 de novembro de 2025, art. 2º (inclui o art. 3º-A na Lei nº 9.250/1995)',
 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm',
 'Texto literal: até R$ 5.000,00, redução de até R$ 312,89 (imposto zero); de R$ 5.000,01 a R$ 7.350,00, R$ 978,62 − (0,133145 × rendimentos tributáveis); limitada ao imposto da tabela; acima de R$ 7.350,00, sem redução. Vale também para o 13º.'),
('irrf_dependente', '2015-04-01', null,
 '{"valor": 189.59}',
 'Lei nº 9.250/1995, art. 4º, III, «i» (redação da Lei nº 13.149/2015)',
 'https://www.planalto.gov.br/ccivil_03/leis/l9250.htm',
 'Texto literal: «R$ 189,59 … a partir do mês de abril do ano-calendário de 2015».'),
('irrf_desconto_simplificado', '2025-01-01', null,
 '{"percentual_da_faixa_isenta": 25}',
 'Lei nº 9.250/1995, art. 4º, § 2º (redação da Lei nº 14.663/2023)',
 'https://www.planalto.gov.br/ccivil_03/leis/l9250.htm',
 'Texto literal: desconto simplificado mensal de 25% do valor máximo da faixa com alíquota zero, no lugar das deduções, se for mais benéfico. A regra é de 2023; a vigência aqui começa em 2025, o início do que o M4 carrega.'),
('fgts', '2025-01-01', null,
 '{"percentual": 8}',
 'Lei nº 8.036/1990, art. 15',
 'https://www.planalto.gov.br/ccivil_03/leis/l8036consol.htm',
 'Texto literal: depósito até o vigésimo dia de cada mês de 8% da remuneração paga ou devida no mês anterior. O percentual é da lei de 1990; a vigência aqui começa em 2025, o início do que o M4 carrega.'),
('vale_transporte', '2025-01-01', null,
 '{"percentual_maximo_desconto": 6}',
 'Decreto nº 10.854/2021, art. 114 (regulamenta a Lei nº 7.418/1985)',
 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm',
 'Texto literal: o beneficiário custeia 6% do salário básico (excluídos adicionais) e o empregador o que exceder; o empregador pode descontar essa parcela. Vigência registrada a partir de 2025, o início do que o M4 carrega.')
on conflict (tabela, vigente_desde) do nothing;
