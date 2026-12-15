-- 0189 · Unidade ligada à empresa (CNPJ) que o M4 Contas já tem; dados da franqueadora Gaviões.
--
-- Gustavo (09/12/2026): «cnpj das unidades temos dentro do contas» → a ficha LÊ de
-- `entidades_juridicas` (e o certificado A1 de `banco_conexoes`), em vez de pedir de novo.
-- Uma fonte só: m4_unidades.cnpj/razao_social ficam para unidade SEM entidade no Contas.
-- Ligação por evidência: apelido da entidade + `banco_conexoes.cert_env` (ARI, TAI); Taipas
-- é «ACADEMIA X 4 LTDA» (apelido X4, cert_env TAI).
--
-- Franqueadora: site da rede (academiagavioes.com.br/seja-franqueado) — «Gerenciamento:
-- ACADEMIA GAVIOES FRANQUEADORA LTDA - CNPJ 34.265.772/0001-77», Av. São Miguel, 6813, São Paulo.
-- O site cita também a matriz «ACADEMIA OS GAVIOES DO KARATE LTDA» (53.102.695/0001-89): qual
-- assina o contrato de franquia diz a COF — fica anotado no contato para conferir.

alter table public.m4_unidades add column if not exists entidade_id uuid references public.entidades_juridicas(id);

update public.m4_unidades set entidade_id = 'a183abd7-daec-47f5-ba6a-45a044d43876' where id = '8f977e24-04e2-4de9-8eba-17919c6af660' and entidade_id is null; -- Rio das Pedras
update public.m4_unidades set entidade_id = '8f50d2fe-2b00-4826-8cf9-15e5cace17c7' where id = '6397529e-62bc-4073-99ab-46fd08665317' and entidade_id is null; -- Aricanduva
update public.m4_unidades set entidade_id = '5b001162-dd39-42c1-8cf7-8221543f36f0' where id = 'eed7d06e-9cf7-4f28-97d3-48a536fc9078' and entidade_id is null; -- Taipas (X4)

update public.m4_marcas
set razao_social = coalesce(razao_social, 'ACADEMIA GAVIOES FRANQUEADORA LTDA'),
    cnpj = coalesce(cnpj, '34265772000177'),
    site = coalesce(site, 'academiagavioes.com.br'),
    contato = coalesce(contato, 'Av. São Miguel, 6813 · São Paulo/SP · matriz: ACADEMIA OS GAVIOES DO KARATE LTDA (53.102.695/0001-89) — conferir na COF quem assina o contrato'),
    atualizado_em = now()
where empresa_id = 'gavioes';
