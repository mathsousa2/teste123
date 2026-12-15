-- 0159 · Régua «moradores por academia» do estado de SP fora da Grande SP, medida depois da carga do CNPJ (04/12/2026):
-- 23.679.318 moradores (Censo 2022) / 11.459 CNPJ ativos sem MEI com CNAE 9313-1 nos 606 municípios = 2.066 (Grande SP: 2.092).
-- Reversível: delete from regiao_referencia where chave = 'interior_moradores_por_academia'.
insert into public.regiao_referencia (chave, valor, descricao) values
  ('interior_moradores_por_academia', 2066, 'Estado de SP fora da Grande SP: moradores por academia/estúdio registrado (11.459 CNPJ ativos sem MEI, CNAE 9313-1)')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;
