-- 0171 · Quem vai até quem na reunião com alguém de fora (07/12/2026).
--
-- Antes, reunião presencial = o convidado sempre recebia «como chegar» 1h30
-- antes — inclusive quando a reunião era no escritório DELE. Agora o Matheus IV
-- pergunta «Quem vai até quem?» (Eu vou até ele / Ele vem até mim / Nos
-- encontramos lá) e a rota vai só para quem se desloca:
--   dono_vai      → o convidado recebe o lembrete SEM rota, 1 h antes; o dono, o
--                   «Hora de sair» com Maps e Waze, 1h30 antes;
--   convidado_vem → como sempre foi (rota ao convidado, 1h30 antes);
--   encontro      → os dois recebem a rota, 1h30 antes.
-- null = convite de antes desta migration, ou reunião online: segue como era.
--
-- aguarda_endereco: o dono disse «no escritório dele» sem o endereço e tocou em
-- «Pergunta a ele»: depois do «Confirmo», o Matheus IV pede a localização ao
-- convidado; quando ela chega, vira o local do evento e isto volta a false.
-- Nada fica guardado no contato (decisão do Gustavo, 07/12: por enquanto não).
--
-- Reversível: duas colunas novas, nulas/false por padrão — o código de antes as ignora.

alter table public.assessor_convites
  add column if not exists deslocamento text
    check (deslocamento is null or deslocamento in ('dono_vai', 'convidado_vem', 'encontro')),
  add column if not exists aguarda_endereco boolean not null default false;
