-- 0227 — Tipo de área «Armários» (Gustavo 11/12: «coloque armários em acrescentar área também, às vezes os armários
-- não ficam dentro do vestiário e pode deixar colocar mais de 1 por andar porque às vezes ficam em lugares separados»).
-- Repete (varias) e é numerado por unidade como sala e depósito: «Armários 1 · Corredor da recepção». Fora do padrão;
-- ordem 76, logo depois dos vestiários. Só catálogo: nenhuma área existente muda. Reversível: tipo sem uso.
-- (Os armários DENTRO do vestiário seguem como espaço do vestiário — mockup tela-teste-espacos, ainda não construído.)

insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel) values
  ('armarios', 'Armários', false, true, null, 76, 'Armários', null);
