-- 0206 · Ficha da M4 preenchida pelos documentos oficiais (Gustavo 10/12: «todos os documentos da m4
-- estão em M4 Doc's em downloads»):
--   · Comprovante de Inscrição no CNPJ (Receita, emitido 26/10/2026): razão social, nome fantasia,
--     CNPJ 69.806.065/0001-25 (dígitos conferidos), endereço da matriz;
--   · FDC/CCM da Prefeitura de São Paulo (27/10/2026): inscrição municipal (CCM) 0.563.964-6.
-- Ficam VAZIOS por falta de fonte: regime tributário, inscrição estadual (CNAE só de serviço), certificado A1.
-- Só preenche o que ainda está vazio (não sobrescreve o que alguém já digitou).
update public.m4_empresas set
  razao_social = coalesce(razao_social, 'M4 GESTAO FITNESS LTDA'),
  nome_fantasia = coalesce(nome_fantasia, 'M4 GESTAO FITNESS'),
  cnpj = coalesce(cnpj, '69806065000125'),
  inscricao_municipal = coalesce(inscricao_municipal, '0.563.964-6'),
  cep = coalesce(cep, '03081900'),
  logradouro = coalesce(logradouro, 'Rua Tuiuti'),
  numero = coalesce(numero, '589'),
  complemento = coalesce(complemento, 'Apto 113, Bloco 2'),
  bairro = coalesce(bairro, 'Tatuapé'),
  cidade = coalesce(cidade, 'São Paulo'),
  uf = coalesce(uf, 'SP'),
  atualizado_em = now()
where id = 'm4';
