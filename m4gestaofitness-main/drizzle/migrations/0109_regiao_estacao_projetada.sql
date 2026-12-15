-- 0109 · Estudo de ponto: estação PROJETADA não tem passageiros. A 0108 casou pelo nome e deu as entradas da Vila Prudente
-- (em operação) também ao ponto projetado de mesmo nome. Dado; reversível (só tira a chave entradas_du dos projetados).
set search_path = public, extensions;
update public.regiao_ponto set detalhe = detalhe - 'entradas_du' where categoria = 'transporte_projetado' and detalhe ? 'entradas_du';
