-- 0097 — Logos com as cores oficiais (23/11/2026).
-- Pedido do Gustavo (23/11): «exibir nas cores originais da logo». Pesquisa nos
-- sites oficiais (23/11): Life Fitness é VERMELHA (#D11F2E, footer-lf.svg do
-- lifefitness.com); Movement é VERDE (#A7F860, cabeçalho do movement.com.br).
-- Escolha dele (proposta 1): no fundo claro, verde da Movement e bege da Buckler
-- escurecidos na mesma cor até contraste 3 (#458D06 e #907C5C); no escuro, a cor
-- oficial pura. Hammer ganha ajuste óptico 1,12 (letra fina parece menor).
-- Os ARQUIVOS mudam no mesmo commit (mesmos nomes em /marcas/); aqui só os números.
-- Só toca linha que ainda está na carga inicial da 0096 (url de /marcas/): logo que
-- alguém trocou pelo Care fica como está.
-- Reversível: os valores anteriores estão no comentário de cada update.

-- antes: claro 6.159, escuro 6.0
update public.marcas_logos set claro_aspecto = 6.0, escuro_aspecto = 6.0,
  fonte = 'lifefitness.com — footer-lf.svg (vermelho #D11F2E), 23/11/2026', updated_at = now()
where chave = 'lifefitness' and claro_url = '/marcas/life-fitness-claro.svg' and escuro_url = '/marcas/life-fitness-escuro.svg';

-- antes: claro 7.305 oficial (preto), escuro 7.305 gerado
update public.marcas_logos set claro_aspecto = 7.91, claro_gerado = true, escuro_aspecto = 7.91, escuro_gerado = false,
  fonte = 'movement.com.br — logo do cabeçalho (verde #A7F860); claro escurecido #458D06, 23/11/2026', updated_at = now()
where chave = 'movement' and claro_url = '/marcas/movement-claro.png' and escuro_url = '/marcas/movement-escuro.png';

-- antes: otico 1
update public.marcas_logos set otico = 1.12, updated_at = now()
where chave = 'hammerstrength' and otico = 1;
