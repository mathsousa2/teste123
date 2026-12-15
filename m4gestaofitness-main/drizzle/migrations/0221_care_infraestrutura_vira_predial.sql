-- 0221 — «Infraestrutura» vira «Predial» (Gustavo 10/12/2026): «infraestrutura não é meio generalizado, pega até
-- equipamentos?»; considerou "estrutura" (descartada: na obra é laje/pilar/viga e no catálogo é a estrutura da máquina)
-- e escolheu: «acho que prefiro predial». Raiz do inventário para o que é do prédio ou da segurança dele: espelho fixo,
-- iluminação, elétrica, hidráulica, portas e portões, piso, divisórias, bebedouro, extintor. Por peça.
-- Medido antes: 0 produtos e 0 filhos apontam para 'infraestrutura' → renomear o slug não quebra FK.
-- Reversível: update inverso.
update public.care_categorias set slug = 'predial', nome = 'Predial' where slug = 'infraestrutura';
