-- 0226 — Tipo de área «Administração / Gerência» (Gustavo 11/12: «temos também área de administração/gerência»).
-- Um por andar (não repete), fora do padrão; ordem logo depois da copa para funcionários (área de equipe).
-- Só dado de catálogo: nenhuma área existente muda. Reversível: tipo sem uso.

insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel) values
  ('administracao', 'Administração / Gerência', false, false, null, 57, null, null);
