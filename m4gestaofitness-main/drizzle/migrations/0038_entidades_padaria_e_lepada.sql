-- As duas empresas do grupo que ASSINAM DÍVIDA e nunca foram cadastradas.
--
-- Medido em 09/09/2026: `entidades_juridicas` tinha três linhas — as três
-- academias. Mas os oito financiamentos do grupo têm QUATRO titulares, e o
-- quarto é a padaria. Sem entidade não há de onde puxar o CNPJ, e por isso os
-- dois FGI ficavam com `titular_cnpj` e `titular_entidade_id` nulos:
--
--   FGI 2 Milhões  saldo R$ 2.094.679,65
--   FGI 600K       saldo R$   528.460,25
--                  --------------------
--                  R$ 2.623.139,90  =  54% de toda a dívida do grupo
--
-- 🔴 A maior parte do que o grupo deve estava no titular que o sistema não
-- conhecia. Não era campo esquecido: era entidade ausente.
--
-- POR QUE O CRÉDITO ESTÁ NOUTROS CNPJs (dito pelo Gustavo em 09/09/2026):
-- eles usam a avaliação do GRUPO ECONÔMICO e os CNPJs das várias empresas para
-- tomar crédito no banco. O dinheiro é para a operação de Rio das Pedras, e é
-- Rio das Pedras quem paga. Por isso `financiamentos.unit_id` (de quem é a
-- operação) e `titular` (quem assinou) não coincidem — e está correto.
--
-- ⚠️ ENTIDADE SEM UNIDADE. As três atuais são entidade E unidade ao mesmo
-- tempo: cada uma tem academia, conta bancária e conexão do Santander. Estas
-- duas têm CNPJ e assinam dívida, mas NÃO têm DRE nem conta lida aqui. A
-- tabela suporta (não há `unit_id` nela); telas que assumam «toda entidade é
-- uma academia» precisam ser conferidas.
--
-- ⚠️ O `titular` do FGI estava truncado — «INDUSTRIA E COMERCIO DE PANIFICACAO
-- ROSA», sem o «DE OURO LTDA». Corrigido para a razão social do cartão CNPJ.
--
-- Fonte: comprovantes de inscrição da Receita Federal enviados pelo Gustavo.
--   · INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO LTDA — 46.279.600/0001-31
--     matriz, aberta em 20/11/1974, ATIVA, AV RIO DAS PEDRAS 387, JD ARICANDUVA
--   · LEPADA PRODUTOS ALIMENTICIOS LTDA — 31.652.586/0001-00
--     matriz, aberta em 01/10/2018, ATIVA, R DR MARIANO CURSINO DE MOURA 235
--
-- ⚠️ `entidades_juridicas.cnpj` é SÓ DÍGITOS (CHECK `^[0-9]{14}$`), enquanto
-- `financiamentos.titular_cnpj` é formatado com pontuação — as outras seis
-- linhas usam «44.669.367/0001-78». Cada tabela mantém a sua convenção.
--
-- Nada é apagado. As duas instruções são idempotentes: o `on conflict` protege
-- o insert, e o `titular_entidade_id is null` protege o update.

insert into public.entidades_juridicas (razao_social, cnpj, apelido) values
  ('INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO LTDA', '46279600000131', 'Padaria Rosas de Ouro'),
  ('LEPADA PRODUTOS ALIMENTICIOS LTDA',                     '31652586000100', 'Lepada')
on conflict (cnpj) do nothing;
--> statement-breakpoint

update public.financiamentos f
   set titular             = 'INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO LTDA',
       titular_cnpj        = '46.279.600/0001-31',
       titular_entidade_id = e.id
  from public.entidades_juridicas e
 where e.cnpj = '46279600000131'
   and f.titular_entidade_id is null
   and f.titular like 'INDUSTRIA E COMERCIO DE PANIFICACAO ROSA%';
