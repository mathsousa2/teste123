-- 0174 · «Hora de sair» também nos eventos com endereço criados direto no Google/iPhone (07/12/2026).
--
-- Por pessoa (decisão de 08/10: tudo no Matheus IV é por pessoa), DESLIGADO por padrão.
-- Ligado: evento da agenda que a pessoa vê inteira, com endereço, sem Meet e que o
-- Matheus IV não marcou → «Hora de sair» 1h30 antes, com os botões do Maps e do Waze.
--
-- Reversível: coluna nova com padrão false — o código de antes a ignora.

alter table public.assessor_preferencias
  add column if not exists hora_de_sair_agenda_toda boolean not null default false;
