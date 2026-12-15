-- 0173 · Quem recebe o «Hora de sair» de um compromisso (07/12/2026).
--
-- Compromisso com lugar e gente do M4: o Matheus IV pergunta «Quem vai até lá?»
-- (Todos vamos / Só eu vou / Já estamos lá). `rota_telefones` guarda quem recebe
-- o «Hora de sair» (1h30 antes, botões do Maps e do Waze):
--   null  = só quem marcou (o de sempre, e todo compromisso de antes desta migration);
--   {}    = ninguém («Já estamos lá»);
--   {...} = estes telefones («Todos vamos»: quem marcou + quem do M4 usa o Matheus IV).
--
-- Reversível: coluna nova, nula por padrão — o código de antes a ignora.

alter table public.assessor_compromissos
  add column if not exists rota_telefones text[];
