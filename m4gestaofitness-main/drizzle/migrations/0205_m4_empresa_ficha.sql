-- 0205 · Ficha da EMPRESA M4 (Gustavo 10/12/2026): «a M4 é empresa e não unidade de academia».
-- Os dados da M4 (razão social, CNPJ, inscrições, regime, endereço do escritório, certificado)
-- passam a morar em `m4_empresas`, e não numa linha de `m4_unidades`. Nada preenchido aqui: sem
-- fonte, fica vazio para ele preencher. A linha «Sede» de `m4_unidades` (vazia, sem nada ligado,
-- medido 10/12) fica guardada — não se apaga — e sai da tela de Unidades.
alter table public.m4_empresas
  add column if not exists razao_social text,
  add column if not exists nome_fantasia text,
  add column if not exists cnpj text check (cnpj is null or cnpj ~ '^\d{14}$'),
  add column if not exists inscricao_estadual text,
  add column if not exists inscricao_municipal text,
  add column if not exists regime_tributario text,
  add column if not exists cep text check (cep is null or cep ~ '^\d{8}$'),
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  add column if not exists certificado_validade date,
  add column if not exists atualizado_em timestamptz;
