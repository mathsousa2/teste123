-- 0202 · Marca: o «Contato» separado em sede da franqueadora, empresa matriz do grupo e contato
-- (Gustavo 10/12/2026: «contato da gavioes ok»). O campo antigo `contato` fica como estava
-- (só leitura, histórico) — nada se apaga.
alter table public.m4_marcas
  add column if not exists sede_cep text,
  add column if not exists sede_logradouro text,
  add column if not exists sede_numero text,
  add column if not exists sede_complemento text,
  add column if not exists sede_bairro text,
  add column if not exists sede_cidade text,
  add column if not exists sede_uf text,
  add column if not exists matriz_razao_social text,
  add column if not exists matriz_cnpj text,
  add column if not exists contato_nome text,
  add column if not exists contato_email text,
  add column if not exists contato_telefone text;

-- Gaviões: sede da franqueadora pela minuta do contrato de franquia (COF Rio das Pedras, pág. 58,
-- mesmo CNPJ 34.265.772/0001-77 do cadastro); matriz = o que já estava escrito no `contato`.
-- Telefone, e-mail e nome do contato ficam vazios: não há fonte.
update public.m4_marcas set
  sede_cep = '08070002', sede_logradouro = 'Avenida São Miguel', sede_numero = '6813',
  sede_bairro = 'Vila Norma', sede_cidade = 'São Paulo', sede_uf = 'SP',
  matriz_razao_social = 'ACADEMIA OS GAVIOES DO KARATE LTDA', matriz_cnpj = '53102695000189'
where empresa_id = 'gavioes' and sede_logradouro is null and matriz_cnpj is null;
