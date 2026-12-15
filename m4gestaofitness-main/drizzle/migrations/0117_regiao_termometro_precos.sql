-- 0117 · ⚠️ SEM USO — aplicada no Supabase em 27/11/2026 ~04:55 UTC com o nome «0116_regiao_termometro_precos» (duas sessões
-- fizeram o mesmo trabalho em paralelo; a outra aplicou a 0116_regiao_termometro_start 14 min antes). Ficou a 0116_start, cuja coleta
-- é mais completa: esta leitura marcou 12 unidades como «sem planos» que publicam (Jaraguá, Paulista, Tremembé…) e errou 3 preços.
-- As colunas precos/precos_data ficam no banco SEM USO (não se apaga dado sem autorização); o código não as lê.
-- Texto original abaixo.
-- 0116 · Termômetro Gaviões: PREÇO DE TABELA dos planos (totem EVO de cada unidade, botão «Matricule-se» do site
-- academiagavioes.com.br/unidades), lido no Chrome em 27/11/2026 — semana de Black Friday: onde havia «de X por Y no 1º mês»
-- guardamos X (preço cheio) e Y em promo_1o_mes. Planos: START/PLUS recorrente mensal e anual (valor por mês), 1 acesso avulso.
-- online=false: a unidade não publica planos no totem. 75 das 77 unidades (Pimentas e Paulicéia sem totem no site).
-- Preço de tabela ≠ ticket médio. Correlação start_mensal × renda da região (n=63) r=0,61; × check-ins r=−0,08.
-- DADO INTERNO (mesma tabela, RLS, só service_role). Reversível: alter table … drop column precos, drop column precos_data.
set search_path = public, extensions;
alter table public.regiao_termometro add column if not exists precos jsonb;
alter table public.regiao_termometro add column if not exists precos_data date;
update public.regiao_termometro t set precos = v.p, precos_data = date '2026-11-27'
from (values
  ('PAULISTA', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('TREMEMBÉ', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('PERDIZES', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('VILA GALVÃO', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('SHOPPING TRIMAIS', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('LAJEADO', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 30.0, "promo_1o_mes": null}'::jsonb),
  ('SÃO MIGUEL', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA GUSTAVO', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PENHA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ALTO DE SANTANA', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('TAIPAS', '{"online": true, "start_mensal": 119.0, "start_anual_mes": 109.0, "plus_mensal": null, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ARICANDUVA', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('DIADEMA', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('MOOCA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('HORTO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": null, "plus_mensal": 179.0, "plus_anual_mes": null, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA MADALENA', '{"online": true, "start_mensal": 159.0, "start_anual_mes": null, "plus_mensal": 179.0, "plus_anual_mes": null, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ITAIM PAULISTA', '{"online": true, "start_mensal": null, "start_anual_mes": null, "plus_mensal": 179.0, "plus_anual_mes": null, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PIRITUBA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('LIMÃO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ITAIM PAULISTA 2', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('AEROPORTO', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PARAPUÃ', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('SAUDE', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('SAPOPEMBA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": null, "avulso": 40.0, "promo_1o_mes": 89.0}'::jsonb),
  ('CACHOEIRINHA', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('IPIRANGA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('TABOÃO DA SERRA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VARGEM GRANDE', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ALPHAVILLE', '{"online": true, "start_mensal": 209.0, "start_anual_mes": 199.0, "plus_mensal": 309.0, "plus_anual_mes": 289.0, "avulso": 60.0, "promo_1o_mes": null}'::jsonb),
  ('ITAQUAQUECETUBA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('SIQUEIRA BUENO', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('JARAGUÁ', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('ITAPEVI', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('POÁ', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('RIO DAS PEDRAS', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA MARIA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PINHEIROS', '{"online": true, "start_mensal": 259.0, "start_anual_mes": 249.0, "plus_mensal": 309.0, "plus_anual_mes": 289.0, "avulso": 60.0, "promo_1o_mes": null}'::jsonb),
  ('VILA LEOPOLDINA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('BARREIRA GRANDE', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PARAÍSO', '{"online": false, "start_mensal": null, "start_anual_mes": null, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('CARAPICUÍBA', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('SÃO MATEUS', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('AVENIDA NORDESTINA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 119.0, "plus_mensal": null, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PATTEO KLABIN', '{"online": true, "start_mensal": null, "start_anual_mes": null, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('FERRAZÓPOLIS', '{"online": true, "start_mensal": 129.0, "start_anual_mes": 119.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('SANTO ANDRÉ', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('MARGINAL TIETÊ', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('CONSOLAÇÃO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('PONTE ESTAIADA', '{"online": true, "start_mensal": 249.0, "start_anual_mes": 249.0, "plus_mensal": 309.0, "plus_anual_mes": 289.0, "avulso": 60.0, "promo_1o_mes": null}'::jsonb),
  ('TABOÃO DA SERRA 2', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('CAJAMAR', '{"online": true, "start_mensal": 169.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('CANGAÍBA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('METRO SAPOPEMBA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('ARUJÁ', '{"online": true, "start_mensal": 169.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('RIO BRANCO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('JABAQUARA', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('CARRÃO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA MATILDE', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('CELSO GARCIA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": 89.0}'::jsonb),
  ('SÃO CAETANO', '{"online": true, "start_mensal": 159.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('VARGINHA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('CUMBICA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 119.0, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('EMBU DAS ARTES', '{"online": true, "start_mensal": 169.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA OLÍMPIA', '{"online": true, "start_mensal": 299.0, "start_anual_mes": 279.0, "plus_mensal": 309.0, "plus_anual_mes": 289.0, "avulso": 60.0, "promo_1o_mes": 249.0}'::jsonb),
  ('ITAPEVI 2 CARDOSO', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('JARDIM HELENA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 119.0, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": 99.0}'::jsonb),
  ('VILA AUGUSTA', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('SUZANO', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('VILA DOS REMÉDIOS', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('VILA RÉ', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": null}'::jsonb),
  ('BOM CLIMA', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": 109.0}'::jsonb),
  ('JACU PÊSSEGO', '{"online": true, "start_mensal": 139.0, "start_anual_mes": 129.0, "plus_mensal": null, "plus_anual_mes": null, "avulso": null, "promo_1o_mes": null}'::jsonb),
  ('BRAZ LEME', '{"online": true, "start_mensal": 299.0, "start_anual_mes": 269.0, "plus_mensal": 309.0, "plus_anual_mes": 289.0, "avulso": 60.0, "promo_1o_mes": null}'::jsonb),
  ('BUTANTÃ', '{"online": true, "start_mensal": 149.0, "start_anual_mes": 139.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": 119.0}'::jsonb),
  ('LARGO DO SOCORRO', '{"online": true, "start_mensal": 169.0, "start_anual_mes": 149.0, "plus_mensal": 179.0, "plus_anual_mes": 159.0, "avulso": 40.0, "promo_1o_mes": 99.0}'::jsonb)
) v(unidade, p) where t.unidade = v.unidade;
