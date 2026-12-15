-- Réguas novas (dados, não código). Fontes: Censo 2022 + RAIS 2025 somados na Grande SP (39 municípios); GTFS SPTrans
-- (média de 3.000 endereços sorteados da capital); POF 2017-2018 (IBGE, tabela 6715, estado de SP, «2.1.8.4 Recreações
-- e esportes», R$ de jan/2018, por classe de salário mínimo do Censo); Vigitel 2023 (Ministério da Saúde, tabelas 23 e 24).
insert into public.regiao_referencia (chave, valor, descricao) values
  ('rmsp_densidade', 7082, 'Grande SP: moradores por km² na área urbana (Censo 2022)'),
  ('rmsp_renda_pc_2022', 2315, 'Grande SP: renda domiciliar per capita média, jul/2022'),
  ('rmsp_renda_dom_2022', 6303, 'Grande SP: renda domiciliar média, jul/2022'),
  ('rmsp_pct_apto', 34.7, 'Grande SP: % das moradias em apartamento'),
  ('rmsp_pct_b2', 36.3, 'Grande SP: % dos domicílios em B2 ou acima (estimativa)'),
  ('rmsp_pct_15_59', 66.9, 'Grande SP: % dos moradores com 15 a 59 anos'),
  ('rmsp_empregos_por_morador', 0.381, 'Grande SP: empregos formais localizados por morador'),
  ('rmsp_moradores_por_academia', 2092, 'Grande SP: moradores por academia/estúdio registrado (9.911 CNPJ ativos sem MEI, CNAE 9313-1)'),
  ('onibus_pico', 49, 'capital: ônibus/hora no pico da manhã a até 300 m de um endereço (média)'),
  ('onibus_noite', 40, 'capital: ônibus/hora entre 18h e 20h a até 300 m de um endereço (média)'),
  ('pof_fator', 1.563, 'IPCA jan/2018 → out/2026 (7706,59 / 4930,72)'),
  ('pof_e', 9.21, 'POF SP: recreação e esportes, R$/mês por família, até 2 SM (jan/2018)'),
  ('pof_d', 10.8, 'POF SP: idem, 2 a 4 SM (média das faixas da POF que cobrem a classe)'),
  ('pof_c', 27.2, 'POF SP: idem, 4 a 10 SM'),
  ('pof_b', 84.0, 'POF SP: idem, 10 a 20 SM'),
  ('pof_a', 151.9, 'POF SP: idem, mais de 20 SM'),
  ('vig_sp', 36.9, 'Vigitel 2023: % de adultos ativos no tempo livre (150 min/semana), capital de SP'),
  ('vig_sp_h', 38.4, 'Vigitel 2023: idem, homens, capital de SP'),
  ('vig_sp_m', 35.6, 'Vigitel 2023: idem, mulheres, capital de SP'),
  ('vig_capitais', 40.6, 'Vigitel 2023: idem, conjunto das capitais'),
  ('vig_18_24', 55.7, 'Vigitel 2023: idem, 18 a 24 anos (capitais)'),
  ('vig_25_34', 46.9, 'Vigitel 2023: idem, 25 a 34 anos (capitais)'),
  ('vig_35_44', 40.8, 'Vigitel 2023: idem, 35 a 44 anos (capitais)'),
  ('vig_45_54', 38.0, 'Vigitel 2023: idem, 45 a 54 anos (capitais)'),
  ('vig_55_64', 30.2, 'Vigitel 2023: idem, 55 a 64 anos (capitais)'),
  ('vig_65', 26.9, 'Vigitel 2023: idem, 65 anos ou mais (capitais)')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;
