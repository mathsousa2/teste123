-- 0182 — M4: cargos de tecnologia — Desenvolvedor e Analista de suporte de TI. 09/12/2026.
-- Pedido do Gustavo (09/12): «Desenvolvedor e TI, como podemos chamar?» → aceitou «Analista de suporte
-- de TI»; confirmou que pode ser da M4 e atender UMA unidade específica (como o Auxiliar de manutenção).
--   · Desenvolvedor: constrói e mantém a plataforma; escopo empresa (na prática, atua só na M4). O acesso
--     técnico ao sistema é a chave de admin (m4_admins), dada e tirada à parte — não vem do cargo.
--   · Analista de suporte de TI: computadores, rede, catracas, câmeras nas unidades; escopo UNIDADE
--     (exige unidade marcada), abaixo do Diretor de operações.
-- Reversível: delete from m4_cargos where key in ('desenvolvedor','analista_suporte_ti');
set search_path = public, extensions;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem) values
  ('desenvolvedor',       'Desenvolvedor',              'empresa', false, 'diretor',           '{}', 106),
  ('analista_suporte_ti', 'Analista de suporte de TI',  'unidade', false, 'diretor_operacoes', '{}', 75);
